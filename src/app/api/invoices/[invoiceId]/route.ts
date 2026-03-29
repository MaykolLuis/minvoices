import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInvoiceById, getInvoiceItems, updateInvoice, deleteInvoice, changeInvoiceStatus, getInventoryMovements, getInvoiceStockState } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const { invoiceId } = await params

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const invoice = getInvoiceById(invoiceId)
    if (!invoice || invoice.business_id !== businessId) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
    }

    const items = getInvoiceItems(invoiceId)
    const movements = getInventoryMovements(invoiceId)
    const stockState = getInvoiceStockState(invoiceId)

    return NextResponse.json({ invoice, items, movements, stockDecreased: stockState.isCurrentlyDecreased })
  } catch (error: any) {
    console.error("Error fetching invoice:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const { invoiceId } = await params
    const { ipAddress, userAgent } = await getRequestMetadata()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const existing = getInvoiceById(invoiceId)
    if (!existing || existing.business_id !== businessId) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
    }

    const body = await request.json()

    // Detect status-only change: if body only has status_id (and optionally restock/stockSelections), no items or other fields
    const statusChangeKeys = ["status_id", "restock", "stockSelections"]
    const isStatusOnlyChange = body.status_id && !body.items &&
      Object.keys(body).every(k => statusChangeKeys.includes(k))

    if (isStatusOnlyChange && body.status_id !== existing.status_id) {
      // Use changeInvoiceStatus for proper stock movement handling
      const oldStatusName = existing.status_name || "Unknown"
      const { invoice, stockChanges } = changeInvoiceStatus(invoiceId, body.status_id, user.id, {
        restock: !!body.restock,
        stockSelections: body.stockSelections || undefined,
      })
      const items = getInvoiceItems(invoiceId)
      const newStatusName = invoice.status_name || "Unknown"

      // Audit: status change
      logAuditEvent({
        userId: user.id,
        action: "invoice_status_changed",
        details: `Invoice ${invoice.invoice_number}: ${oldStatusName} → ${newStatusName}`,
        businessId,
        ipAddress,
        userAgent,
      })

      // Audit: each stock movement
      for (const sc of stockChanges) {
        logAuditEvent({
          userId: user.id,
          action: sc.direction === "decreased" ? "inventory_decreased" : "inventory_increased",
          details: `Stock ${sc.direction === "decreased" ? "-" : "+"}${sc.quantity} ${sc.product_name} (invoice ${invoice.invoice_number})`,
          businessId,
          ipAddress,
          userAgent,
        })
      }

      return NextResponse.json({ invoice, items, stockChanges })
    }

    // Regular update (items, details, etc.)
    // updateInvoice will throw if items are edited while stock is currently decreased
    const updateData = { ...body, business_id: businessId }
    let itemsLocked = false

    const hasItems = !!updateData.items
    const invoice = updateInvoice(invoiceId, updateData)
    const items = getInvoiceItems(invoiceId)

    // Audit: invoice update — build human-readable summary of what changed
    const fieldLabels: Record<string, string> = {
      invoice_number: "invoice number",
      client_name: "client name",
      client_email: "client email",
      client_address: "client address",
      total_amount: "total amount",
      currency_code: "currency",
      status_id: "status",
      due_date: "due date",
      notes: "notes",
      payment_method_id: "payment method",
      tax_rate_id: "tax rate",
      tax_rate: "tax rate",
      discount: "discount",
      client_id: "client",
    }
    const changedKeys = Object.keys(body).filter(k => k !== "business_id" && k !== "items" && k !== "restock")
    const changedDescriptions: string[] = []
    for (const key of changedKeys) {
      const label = fieldLabels[key] || key.replace(/_/g, " ")
      const oldVal = (existing as any)[key]
      const newVal = body[key]
      if (key === "due_date" && newVal) {
        changedDescriptions.push(`${label} → ${newVal}`)
      } else if (key === "total_amount" && newVal !== undefined) {
        changedDescriptions.push(`${label} → ${Number(newVal).toFixed(2)}`)
      } else if (oldVal !== newVal && newVal !== undefined) {
        changedDescriptions.push(`${label} updated`)
      }
    }
    const summary = changedDescriptions.length > 0
      ? changedDescriptions.join(", ")
      : "details updated"
    logAuditEvent({
      userId: user.id,
      action: hasItems ? "invoice_items_updated" : "invoice_updated",
      details: `Invoice ${invoice?.invoice_number || existing.invoice_number}: ${summary}${itemsLocked ? " (line items locked — stock movements exist)" : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ invoice, items, stockChanges: [], itemsLocked })
  } catch (error: any) {
    console.error("Error updating invoice:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ invoiceId: string }> }
) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const { invoiceId } = await params
    const { ipAddress, userAgent } = await getRequestMetadata()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const existing = getInvoiceById(invoiceId)
    if (!existing || existing.business_id !== businessId) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
    }

    deleteInvoice(invoiceId, user.id)

    // Audit: invoice deleted
    logAuditEvent({
      userId: user.id,
      action: "invoice_deleted",
      details: `Deleted invoice ${existing.invoice_number}`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error deleting invoice:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
