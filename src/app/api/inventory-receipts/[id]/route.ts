import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import {
  getInventoryReceiptById,
  getInventoryReceiptItems,
  deleteInventoryReceipt,
  archiveInventoryReceipt,
  unarchiveInventoryReceipt,
  canPerformInventoryAction,
} from "@/lib/db"
import { logAuditEvent } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { id } = await params
    const receipt = getInventoryReceiptById(id)

    if (!receipt || receipt.business_id !== businessId) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 })
    }

    const items = getInventoryReceiptItems(id)

    return NextResponse.json({ receipt, items })
  } catch (error: any) {
    console.error("Failed to get receipt detail:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    if (!canPerformInventoryAction(user.role, "receive")) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
    }

    const { id } = await params
    const receipt = getInventoryReceiptById(id)

    if (!receipt || receipt.business_id !== businessId) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 })
    }

    deleteInventoryReceipt(id, businessId)

    logAuditEvent({
      userId: user.id,
      action: "inventory_receipt_deleted",
      details: `Deleted shipment ${receipt.receipt_number} at ${receipt.location_name} — ${receipt.total_items} product${receipt.total_items !== 1 ? "s" : ""}, ${receipt.total_quantity} units reversed`,
      businessId,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Failed to delete receipt:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    if (!canPerformInventoryAction(user.role, "receive")) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()
    const { action } = body as { action: string }

    const receipt = getInventoryReceiptById(id)
    if (!receipt || receipt.business_id !== businessId) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 })
    }

    if (action === "archive") {
      archiveInventoryReceipt(id, businessId)
      logAuditEvent({
        userId: user.id,
        action: "inventory_receipt_archived",
        details: `Archived shipment ${receipt.receipt_number}`,
        businessId,
      })
      return NextResponse.json({ success: true, status: "archived" })
    }

    if (action === "unarchive") {
      unarchiveInventoryReceipt(id, businessId)
      logAuditEvent({
        userId: user.id,
        action: "inventory_receipt_unarchived",
        details: `Unarchived shipment ${receipt.receipt_number}`,
        businessId,
      })
      return NextResponse.json({ success: true, status: "completed" })
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 })
  } catch (error: any) {
    console.error("Failed to update receipt:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
