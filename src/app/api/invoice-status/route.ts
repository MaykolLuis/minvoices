import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInvoiceStatuses, createInvoiceStatus, getInvoiceStatusesWithCount, getSmartFilterCounts } from "@/lib/db"
import { randomUUID } from "node:crypto"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    
    // Only owners and admins can view invoice statuses
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"
    const includeCount = searchParams.get("includeCount") === "true"
    const includeSmartFilters = searchParams.get("includeSmartFilters") === "true"
    
    const businessId = await getActiveBusinessId()
    
    const invoiceStatuses = includeCount
      ? getInvoiceStatusesWithCount(includeInactive, businessId)
      : getInvoiceStatuses(includeInactive, businessId)
    
    if (includeSmartFilters && businessId) {
      const smartFilters = getSmartFilterCounts(businessId)
      return NextResponse.json({ statuses: invoiceStatuses, smartFilters })
    }
    
    return NextResponse.json(includeCount ? { statuses: invoiceStatuses } : invoiceStatuses)
  } catch (error) {
    console.error("Error fetching invoice statuses:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    // Only owners and admins can create invoice statuses
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name, description, color } = body
    
    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    
    const businessId = await getActiveBusinessId()
    
    // Check if invoice status with this name already exists for this business
    const existingStatuses = getInvoiceStatuses(true, businessId)
    if (existingStatuses.some(status => status.name.toLowerCase() === name.trim().toLowerCase())) {
      return NextResponse.json({ error: "Invoice status with this name already exists" }, { status: 409 })
    }
    
    const id = randomUUID()
    const invoiceStatus = createInvoiceStatus(id, name.trim(), description?.trim() || null, color || '#6B7280', businessId)
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: "invoice_status_created",
      details: `Created invoice status "${name.trim()}" with color ${color || '#6B7280'}${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(invoiceStatus, { status: 201 })
  } catch (error) {
    console.error("Error creating invoice status:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
