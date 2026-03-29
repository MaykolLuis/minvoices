import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import {
  db,
  createBulkReceipt,
  getInventoryReceipts,
  getStorageLocations,
  ensureDefaultLocation,
  getProductById,
  canPerformInventoryAction,
} from "@/lib/db"
import { logAuditEvent } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { searchParams } = new URL(request.url)

    // Quick duplicate check for reference number
    const checkRef = searchParams.get("checkRef")
    if (checkRef) {
      const existing = db.prepare(
        `SELECT id, receipt_number, reference_number, received_at FROM inventory_receipts WHERE business_id = ? AND LOWER(TRIM(reference_number)) = LOWER(TRIM(?)) AND (archived_at IS NULL OR archived_at = '') LIMIT 1`
      ).get(businessId, checkRef) as { id: string; receipt_number: string; reference_number: string; received_at: string } | undefined
      return NextResponse.json({ exists: !!existing, receipt: existing || null })
    }

    const limit = Math.min(parseInt(searchParams.get("limit") || "50", 10), 200)
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1)
    const offset = (page - 1) * limit

    const { receipts, total } = getInventoryReceipts(businessId, limit, offset)

    return NextResponse.json({
      receipts,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    })
  } catch (error: any) {
    console.error("Failed to get inventory receipts:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    if (!canPerformInventoryAction(user.role, "receive")) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
    }

    const body = await request.json()
    const { location_id, supplier_name, reference_number, notes, received_at, items } = body

    if (!location_id) {
      return NextResponse.json({ error: "Location is required" }, { status: 400 })
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "At least one item is required" }, { status: 400 })
    }

    // Validate location belongs to business
    const locations = getStorageLocations(businessId)
    const location = locations.find((l) => l.id === location_id)
    if (!location) {
      return NextResponse.json({ error: "Invalid location" }, { status: 400 })
    }

    // Validate and filter items
    const validItems: { productId: string; quantity: number; unitLabel?: string }[] = []
    const errors: string[] = []

    for (const item of items) {
      if (!item.product_id || !item.quantity || item.quantity <= 0) {
        errors.push(`Invalid item: ${item.product_id || "unknown"} — quantity must be > 0`)
        continue
      }

      const product = getProductById(item.product_id)
      if (!product) {
        errors.push(`Product not found: ${item.product_id}`)
        continue
      }
      if (product.business_id !== businessId) {
        errors.push(`Product does not belong to this business: ${product.name}`)
        continue
      }
      if (!product.track_inventory) {
        errors.push(`Product "${product.name}" does not track inventory`)
        continue
      }

      validItems.push({
        productId: item.product_id,
        quantity: Number(item.quantity),
        unitLabel: item.unit_label || undefined,
      })
    }

    if (validItems.length === 0) {
      return NextResponse.json({
        error: "No valid items to receive",
        details: errors,
      }, { status: 400 })
    }

    const result = createBulkReceipt({
      businessId,
      locationId: location_id,
      userId: user.id,
      supplierName: supplier_name,
      referenceNumber: reference_number,
      notes,
      receivedAt: received_at,
      items: validItems,
    })

    // Audit log
    logAuditEvent({
      userId: user.id,
      action: "inventory_receipt_created",
      details: `Shipment ${result.receipt.receipt_number} received at ${location.name} — ${result.itemCount} product${result.itemCount !== 1 ? "s" : ""}, ${result.totalQuantity} units${supplier_name ? ` from ${supplier_name}` : ""}${reference_number ? ` (ref: ${reference_number})` : ""}`,
      businessId,
    })

    return NextResponse.json({
      receipt: result.receipt,
      itemCount: result.itemCount,
      totalQuantity: result.totalQuantity,
      errors: errors.length > 0 ? errors : undefined,
    })
  } catch (error: any) {
    console.error("Failed to create inventory receipt:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
