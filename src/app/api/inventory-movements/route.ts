import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import {
  applyMovementReceive,
  applyMovementAdjust,
  applyMovementTransfer,
  getInventoryMovementHistory,
  requireInventoryPermission,
} from "@/lib/db"
import Database from "better-sqlite3"
import path from "node:path"

function getDb() {
  const dbPath = path.join(process.cwd(), "data", "minvoices.db")
  return new Database(dbPath)
}

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { searchParams } = new URL(request.url)
    const productId = searchParams.get("productId")
    const locationId = searchParams.get("locationId") || undefined
    const sourceType = searchParams.get("sourceType") || undefined
    const limit = parseInt(searchParams.get("limit") || "50")
    const offset = parseInt(searchParams.get("offset") || "0")
    const dateFrom = searchParams.get("dateFrom") || undefined
    const dateTo = searchParams.get("dateTo") || undefined
    const createdBy = searchParams.get("createdBy") || undefined

    // If productId given, use the typed function
    if (productId) {
      const result = getInventoryMovementHistory(productId, { locationId, limit, offset, sourceType })
      return NextResponse.json(result)
    }

    // Otherwise, get all movements for the business with filters
    const includeArchived = searchParams.get("includeArchived") === "true"
    const db = getDb()
    try {
      const conditions = ["im.business_id = ?"]
      const params: (string | number)[] = [businessId]

      if (!includeArchived) {
        conditions.push("im.archived_at IS NULL")
      }

      if (locationId) {
        conditions.push("(im.location_id_from = ? OR im.location_id_to = ?)")
        params.push(locationId, locationId)
      }
      if (sourceType) {
        conditions.push("im.source_type = ?")
        params.push(sourceType)
      }
      if (dateFrom) {
        conditions.push("im.created_at >= ?")
        params.push(dateFrom)
      }
      if (dateTo) {
        conditions.push("im.created_at <= ?")
        params.push(dateTo + "T23:59:59")
      }
      if (createdBy) {
        conditions.push("im.created_by = ?")
        params.push(createdBy)
      }

      const where = conditions.join(" AND ")

      const movements = db.prepare(`
        SELECT im.*, p.name as product_name, p.sku as product_sku,
               sl_from.name as location_from_name, sl_to.name as location_to_name,
               u.name as created_by_name,
               u.email as created_by_email,
               u.profile_image as created_by_image,
               inv.invoice_number as invoice_number,
               ir.receipt_number as receipt_number
        FROM inventory_movements im
        LEFT JOIN products p ON p.id = im.product_id
        LEFT JOIN storage_locations sl_from ON sl_from.id = im.location_id_from
        LEFT JOIN storage_locations sl_to ON sl_to.id = im.location_id_to
        LEFT JOIN users u ON u.id = im.created_by
        LEFT JOIN invoices inv ON inv.id = im.invoice_id
        LEFT JOIN inventory_receipts ir ON ir.id = im.source_id AND im.source_type = 'receipt'
        WHERE ${where}
        ORDER BY datetime(im.created_at) DESC
        LIMIT ? OFFSET ?
      `).all(...params, limit, offset)

      const totalRow = db.prepare(
        `SELECT COUNT(*) as count FROM inventory_movements im WHERE ${where}`
      ).get(...params) as { count: number }

      return NextResponse.json({ movements, total: totalRow.count })
    } finally {
      db.close()
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const body = await request.json()
    const { action, productId, locationId, fromLocationId, toLocationId, quantity, reason, notes } = body

    if (!action) return NextResponse.json({ error: "Action is required" }, { status: 400 })
    if (!productId) return NextResponse.json({ error: "Product is required" }, { status: 400 })
    if (!quantity || quantity <= 0) return NextResponse.json({ error: "Quantity must be positive" }, { status: 400 })

    // Permission check
    const inventoryAction = action === 'receive' ? 'receive' : action === 'adjust' ? 'adjust' : action === 'transfer' ? 'transfer' : null
    if (!inventoryAction) return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    requireInventoryPermission(user.role, inventoryAction)

    const opts = { reason, notes, userId: user.id, sourceType: action }

    let movement: any

    switch (action) {
      case "receive":
        if (!locationId) return NextResponse.json({ error: "Location is required" }, { status: 400 })
        movement = applyMovementReceive(businessId, productId, locationId, quantity, opts)
        break

      case "adjust": {
        if (!locationId) return NextResponse.json({ error: "Location is required" }, { status: 400 })
        // For adjustments, the quantity from the client is the signed value (+ or -)
        const adjustQty = body.adjustDirection === "decrease" ? -Math.abs(quantity) : Math.abs(quantity)
        movement = applyMovementAdjust(businessId, productId, locationId, adjustQty, opts)
        break
      }

      case "transfer":
        if (!fromLocationId) return NextResponse.json({ error: "Source location is required" }, { status: 400 })
        if (!toLocationId) return NextResponse.json({ error: "Destination location is required" }, { status: 400 })
        movement = applyMovementTransfer(businessId, productId, fromLocationId, toLocationId, quantity, opts)
        break

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    return NextResponse.json({ success: true, movement }, { status: 201 })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 400 })
  }
}
