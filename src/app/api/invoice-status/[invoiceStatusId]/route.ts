import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInvoiceStatusById, updateInvoiceStatus, toggleInvoiceStatus, deleteInvoiceStatus } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

type RouteContext = {
  params: Promise<{ invoiceStatusId: string }>
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { invoiceStatusId } = await context.params
    
    // Only owners and admins can update invoice statuses
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name, description, color } = body
    
    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    
    const existingStatus = getInvoiceStatusById(invoiceStatusId)
    if (!existingStatus) {
      return NextResponse.json({ error: "Invoice status not found" }, { status: 404 })
    }
    
    // Check if another invoice status with this name already exists
    const allStatuses = await import("@/lib/db").then(db => db.getInvoiceStatuses(true))
    if (allStatuses.some(status => status.name.toLowerCase() === name.trim().toLowerCase() && status.id !== invoiceStatusId)) {
      return NextResponse.json({ error: "Invoice status with this name already exists" }, { status: 409 })
    }
    
    const updatedStatus = updateInvoiceStatus(invoiceStatusId, name.trim(), description?.trim() || null, color || '#6B7280')
    
    if (!updatedStatus) {
      return NextResponse.json({ error: "Failed to update invoice status" }, { status: 500 })
    }
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "invoice_status_updated",
      details: `Updated invoice status "${name.trim()}" with color ${color || '#6B7280'}${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(updatedStatus)
  } catch (error) {
    console.error("Error updating invoice status:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { invoiceStatusId } = await context.params
    
    // Only owners and admins can toggle invoice statuses
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const existingStatus = getInvoiceStatusById(invoiceStatusId)
    if (!existingStatus) {
      return NextResponse.json({ error: "Invoice status not found" }, { status: 404 })
    }
    
    const updatedStatus = toggleInvoiceStatus(invoiceStatusId)
    
    if (!updatedStatus) {
      return NextResponse.json({ error: "Failed to toggle invoice status" }, { status: 500 })
    }
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "invoice_status_toggled",
      details: `${updatedStatus.is_active ? "Activated" : "Deactivated"} invoice status "${updatedStatus.name}"`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(updatedStatus)
  } catch (error) {
    console.error("Error toggling invoice status:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { invoiceStatusId } = await context.params
    
    // Only owners and admins can delete invoice statuses
    if (user.role === "employee") {
      return NextResponse.json({ error: "Only owners and admins can delete invoice statuses" }, { status: 403 })
    }
    
    const existingStatus = getInvoiceStatusById(invoiceStatusId)
    if (!existingStatus) {
      return NextResponse.json({ error: "Invoice status not found" }, { status: 404 })
    }
    
    deleteInvoiceStatus(invoiceStatusId)
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "invoice_status_deleted",
      details: `Deleted invoice status "${existingStatus.name}"`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting invoice status:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
