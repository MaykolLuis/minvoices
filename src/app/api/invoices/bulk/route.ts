import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInvoiceById, deleteInvoice, changeInvoiceStatus, getInvoiceItems } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const body = await request.json()
    const { action, invoiceIds, statusId, restock } = body as {
      action: "delete" | "change_status" | "export"
      invoiceIds: string[]
      statusId?: string
      restock?: boolean
    }

    if (!action || !Array.isArray(invoiceIds) || invoiceIds.length === 0) {
      return NextResponse.json({ error: "action and invoiceIds[] are required" }, { status: 400 })
    }

    // Validate all invoices belong to this business
    const validInvoices = invoiceIds
      .map(id => getInvoiceById(id))
      .filter(inv => inv && inv.business_id === businessId)

    if (validInvoices.length === 0) {
      return NextResponse.json({ error: "No valid invoices found" }, { status: 404 })
    }

    // --- BULK DELETE ---
    if (action === "delete") {
      // Only owner and admin can bulk delete
      if (user.role === "employee") {
        return NextResponse.json({ error: "You do not have permission to delete invoices" }, { status: 403 })
      }

      let deleted = 0
      const errors: string[] = []

      for (const inv of validInvoices) {
        try {
          deleteInvoice(inv!.id, user.id)
          deleted++
        } catch (err: any) {
          errors.push(`${inv!.invoice_number}: ${err.message}`)
        }
      }

      logAuditEvent({
        userId: user.id,
        action: "invoices_bulk_deleted",
        details: `Bulk deleted ${deleted} invoice(s)${errors.length ? `, ${errors.length} failed` : ""}`,
        businessId,
        ipAddress,
        userAgent,
      })

      return NextResponse.json({ deleted, errors })
    }

    // --- BULK CHANGE STATUS ---
    if (action === "change_status") {
      if (!statusId) {
        return NextResponse.json({ error: "statusId is required for change_status" }, { status: 400 })
      }

      let changed = 0
      const errors: string[] = []
      const allStockChanges: any[] = []

      for (const inv of validInvoices) {
        try {
          const { stockChanges } = changeInvoiceStatus(inv!.id, statusId, user.id, { restock: !!restock })
          changed++
          allStockChanges.push(...stockChanges)
        } catch (err: any) {
          errors.push(`${inv!.invoice_number}: ${err.message}`)
        }
      }

      logAuditEvent({
        userId: user.id,
        action: "invoices_bulk_status_changed",
        details: `Bulk status change on ${changed} invoice(s)${errors.length ? `, ${errors.length} failed` : ""}`,
        businessId,
        ipAddress,
        userAgent,
      })

      // Log stock movements
      for (const sc of allStockChanges) {
        logAuditEvent({
          userId: user.id,
          action: sc.direction === "decreased" ? "inventory_decreased" : "inventory_increased",
          details: `Stock ${sc.direction === "decreased" ? "-" : "+"}${sc.quantity} ${sc.product_name} (bulk status change)`,
          businessId,
          ipAddress,
          userAgent,
        })
      }

      return NextResponse.json({ changed, errors, stockChanges: allStockChanges })
    }

    // --- BULK EXPORT ---
    if (action === "export") {
      const exportData = validInvoices.map(inv => {
        const items = getInvoiceItems(inv!.id)
        return {
          invoice_number: inv!.invoice_number,
          client_name: inv!.client_name,
          client_email: inv!.client_email,
          total_amount: inv!.total_amount,
          currency_code: inv!.currency_code,
          status: inv!.status_name || inv!.status,
          due_date: inv!.due_date,
          created_at: inv!.created_at,
          notes: inv!.notes,
          items: items.map(item => ({
            description: item.description,
            item_name: item.item_name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            total: item.total,
            unit_label: item.unit_label,
          })),
        }
      })

      logAuditEvent({
        userId: user.id,
        action: "invoices_bulk_exported",
        details: `Exported ${exportData.length} invoice(s)`,
        businessId,
        ipAddress,
        userAgent,
      })

      return NextResponse.json({ invoices: exportData })
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 })
  } catch (error: any) {
    console.error("Error in bulk invoice action:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
