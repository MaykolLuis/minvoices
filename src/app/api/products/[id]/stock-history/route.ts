import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db, getProductById } from "@/lib/db"

interface RawMovement {
  id: string
  created_at: string
  movement_type: "decrease" | "increase"
  quantity: number
  reason: string
  notes: string | null
  source_type: string | null
  source_id: string | null
  location_id_from: string | null
  location_id_to: string | null
  created_by: string | null
  actor_name: string | null
  actor_email: string | null
  actor_image: string | null
  actor_thumbnail: string | null
  location_from_name: string | null
  location_to_name: string | null
  transfer_to_location_id: string | null
  transfer_to_location_name: string | null
  invoice_number: string | null
}

const REASON_LABELS: Record<string, string> = {
  invoice_sent: "Sold",
  invoice_cancelled: "Cancelled Restock",
  invoice_refunded: "Refunded Restock",
  invoice_deleted: "Deleted Restock",
  receive: "Received",
  adjustment: "Adjustment",
  transfer: "Transfer",
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id: productId } = await params

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const product = getProductById(productId)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }
    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const url = new URL(request.url)
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "50", 10), 200)
    const page = Math.max(parseInt(url.searchParams.get("page") || "1", 10), 1)
    const typeFilter = url.searchParams.get("type") // all | sales | received | transfers | adjustments
    const dateFrom = url.searchParams.get("dateFrom") // ISO date string e.g. 2026-01-01
    const dateTo = url.searchParams.get("dateTo") // ISO date string e.g. 2026-12-31
    const actorId = url.searchParams.get("actorId") // user id filter
    const offset = (page - 1) * limit

    // Build WHERE conditions
    const conditions: string[] = [
      "m.product_id = ?",
      "m.business_id = ?",
      // Exclude the 'increase' side of transfers to avoid duplicates
      "NOT (m.source_type = 'transfer' AND m.movement_type = 'increase')",
    ]
    const queryParams: any[] = [productId, activeBusinessId]

    if (typeFilter && typeFilter !== "all") {
      switch (typeFilter) {
        case "sales":
          conditions.push("(m.reason LIKE 'invoice_sent%' OR m.reason LIKE 'invoice_cancelled%' OR m.reason LIKE 'invoice_refunded%' OR m.reason LIKE 'invoice_deleted%')")
          break
        case "received":
          conditions.push("m.reason LIKE 'receive%'")
          break
        case "transfers":
          conditions.push("m.reason LIKE 'transfer%'")
          break
        case "adjustments":
          conditions.push("m.reason LIKE 'adjustment%'")
          break
      }
    }

    if (dateFrom) {
      conditions.push("m.created_at >= ?")
      queryParams.push(dateFrom)
    }
    if (dateTo) {
      // Add one day to include the entire end date
      conditions.push("m.created_at < ?")
      queryParams.push(dateTo + "T23:59:59.999Z")
    }
    if (actorId) {
      conditions.push("m.created_by = ?")
      queryParams.push(actorId)
    }

    const whereClause = conditions.join(" AND ")

    // Count total for pagination
    const countResult = db.prepare(`
      SELECT COUNT(*) as total
      FROM inventory_movements m
      WHERE ${whereClause}
    `).get(...queryParams) as { total: number }

    // Main query with joins
    const movements = db.prepare(`
      SELECT
        m.id,
        m.created_at,
        m.movement_type,
        m.quantity,
        m.reason,
        m.notes,
        m.source_type,
        m.source_id,
        m.location_id_from,
        m.location_id_to,
        m.created_by,
        u.name as actor_name,
        u.email as actor_email,
        u.profile_image as actor_image,
        u.thumbnail_path as actor_thumbnail,
        lf.name as location_from_name,
        lt.name as location_to_name,
        -- For transfers: get the paired increase row's destination location
        (SELECT m2.location_id_to FROM inventory_movements m2
         WHERE m2.source_type = 'transfer' AND m2.source_id = m.source_id
         AND m2.movement_type = 'increase' AND m2.product_id = m.product_id
         LIMIT 1) as transfer_to_location_id,
        (SELECT sl.name FROM inventory_movements m2
         JOIN storage_locations sl ON m2.location_id_to = sl.id
         WHERE m2.source_type = 'transfer' AND m2.source_id = m.source_id
         AND m2.movement_type = 'increase' AND m2.product_id = m.product_id
         LIMIT 1) as transfer_to_location_name,
        -- Invoice number for invoice-related movements
        inv.invoice_number as invoice_number
      FROM inventory_movements m
      LEFT JOIN users u ON m.created_by = u.id
      LEFT JOIN storage_locations lf ON m.location_id_from = lf.id
      LEFT JOIN storage_locations lt ON m.location_id_to = lt.id
      LEFT JOIN invoices inv ON m.source_type = 'invoice' AND m.source_id = inv.id
      WHERE ${whereClause}
      ORDER BY m.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...queryParams, limit, offset) as RawMovement[]

    // Normalize into response shape
    const isEmployee = currentUser.role === "employee"

    const events = movements.map((m) => {
      const isDecrease = m.movement_type === "decrease"
      const quantityDelta = isDecrease ? -m.quantity : m.quantity

      // Parse base reason from compound strings like "invoice_sent:1770827563752"
      const baseReason = m.reason.includes(":") ? m.reason.split(":")[0] : m.reason

      // For transfers, use the paired destination info
      const isTransfer = baseReason === "transfer"
      const locationFrom = m.location_id_from
        ? { id: m.location_id_from, name: m.location_from_name || "Unknown" }
        : null
      const locationTo = isTransfer && m.transfer_to_location_id
        ? { id: m.transfer_to_location_id, name: m.transfer_to_location_name || "Unknown" }
        : m.location_id_to
          ? { id: m.location_id_to, name: m.location_to_name || "Unknown" }
          : null

      // Build source info
      let source: { type: string; id: string | null; label: string } | null = null
      if (m.source_type === "invoice" && m.source_id) {
        source = {
          type: "invoice",
          id: m.source_id,
          label: m.invoice_number || `Invoice ${m.source_id.slice(0, 8)}`,
        }
      } else if (m.source_type === "receipt" && m.source_id) {
        // Look up receipt number
        const receipt = db.prepare("SELECT receipt_number FROM inventory_receipts WHERE id = ?").get(m.source_id) as { receipt_number: string | null } | undefined
        source = {
          type: "receipt",
          id: m.source_id,
          label: receipt?.receipt_number || `Receipt ${m.source_id.slice(0, 8)}`,
        }
      } else if (m.source_type === "transfer") {
        source = { type: "transfer", id: m.source_id, label: "Transfer" }
      } else if (m.source_type === "manual" || m.source_type === "receive") {
        source = { type: m.source_type, id: m.source_id, label: "Manual" }
      }

      return {
        id: m.id,
        occurred_at: m.created_at,
        reason: baseReason,
        label: REASON_LABELS[baseReason] || baseReason,
        movement_type: m.movement_type,
        quantity_delta: quantityDelta,
        location_from: locationFrom,
        location_to: locationTo,
        actor: m.created_by
          ? {
              id: m.created_by,
              name: m.actor_name || "Unknown",
              email: isEmployee ? undefined : m.actor_email,
              image: m.actor_thumbnail || m.actor_image || undefined,
            }
          : null,
        source,
        notes: m.notes,
      }
    })

    // Fetch unique actors for this product's movements (for filter dropdown)
    const actors = db.prepare(`
      SELECT DISTINCT m.created_by as id, u.name, u.email
      FROM inventory_movements m
      LEFT JOIN users u ON m.created_by = u.id
      WHERE m.product_id = ? AND m.business_id = ? AND m.created_by IS NOT NULL
      ORDER BY u.name
    `).all(productId, activeBusinessId) as { id: string; name: string | null; email: string | null }[]

    return NextResponse.json({
      events,
      total: countResult.total,
      page,
      limit,
      totalPages: Math.ceil(countResult.total / limit),
      actors: actors.map(a => ({
        id: a.id,
        name: a.name || "Unknown",
        email: isEmployee ? undefined : a.email,
      })),
    })
  } catch (error: any) {
    console.error("Failed to fetch stock history:", error)
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    )
  }
}
