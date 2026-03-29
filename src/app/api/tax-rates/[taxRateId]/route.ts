import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getTaxRateById, updateTaxRate, toggleTaxRate, setDefaultTaxRate, deleteTaxRate } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

type RouteContext = {
  params: Promise<{ taxRateId: string }>
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { taxRateId } = await context.params
    
    // Only owners and admins can update tax rates
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name, rate, country, description } = body
    
    if (!name?.trim() || rate === undefined || rate === null) {
      return NextResponse.json({ error: "Name and rate are required" }, { status: 400 })
    }
    
    if (typeof rate !== "number" || rate < 0 || rate > 100) {
      return NextResponse.json({ error: "Rate must be a number between 0 and 100" }, { status: 400 })
    }
    
    const existingTaxRate = getTaxRateById(taxRateId)
    if (!existingTaxRate) {
      return NextResponse.json({ error: "Tax rate not found" }, { status: 404 })
    }
    
    const updatedTaxRate = updateTaxRate(taxRateId, name.trim(), rate, country?.trim() || "CZ", description?.trim() || null)
    
    if (!updatedTaxRate) {
      return NextResponse.json({ error: "Failed to update tax rate" }, { status: 500 })
    }
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "tax_rate_updated",
      details: `Updated tax rate "${name.trim()}" to ${rate}%${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(updatedTaxRate)
  } catch (error) {
    console.error("Error updating tax rate:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { taxRateId } = await context.params
    
    // Only owners and admins can manage tax rates
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const existingTaxRate = getTaxRateById(taxRateId)
    if (!existingTaxRate) {
      return NextResponse.json({ error: "Tax rate not found" }, { status: 404 })
    }
    
    const body = await request.json()
    const { action } = body
    
    let updatedTaxRate
    
    if (action === "setDefault") {
      // Set as default with business isolation
      const businessId = await getActiveBusinessId()
      updatedTaxRate = setDefaultTaxRate(taxRateId, businessId || undefined)
      
      if (!updatedTaxRate) {
        return NextResponse.json({ error: "Failed to set default tax rate" }, { status: 500 })
      }
      
      // Log the audit event
      logAuditEvent({
        userId: user.id,
        action: "tax_rate_set_default",
        details: `Set "${existingTaxRate.name}" as default tax rate`,
        businessId,
        ipAddress,
        userAgent,
      })
    } else {
      // Toggle active/inactive
      updatedTaxRate = toggleTaxRate(taxRateId)
      
      if (!updatedTaxRate) {
        return NextResponse.json({ error: "Failed to toggle tax rate" }, { status: 500 })
      }
      
      // Log the audit event
      const businessId = await getActiveBusinessId()
      logAuditEvent({
        userId: user.id,
        action: "tax_rate_toggled",
        details: `${updatedTaxRate.is_active ? "Activated" : "Deactivated"} tax rate "${updatedTaxRate.name}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    }
    
    return NextResponse.json(updatedTaxRate)
  } catch (error) {
    console.error("Error updating tax rate:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { taxRateId } = await context.params
    
    // Only owners and admins can delete tax rates
    if (user.role === "employee") {
      return NextResponse.json({ error: "Only owners and admins can delete tax rates" }, { status: 403 })
    }
    
    const existingTaxRate = getTaxRateById(taxRateId)
    if (!existingTaxRate) {
      return NextResponse.json({ error: "Tax rate not found" }, { status: 404 })
    }
    
    // Prevent deletion of default tax rate
    if (existingTaxRate.is_default) {
      return NextResponse.json({ error: "Cannot delete the default tax rate. Please set another tax rate as default first." }, { status: 400 })
    }
    
    deleteTaxRate(taxRateId)
    
    // Log audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "tax_rate_deleted",
      details: `Deleted tax rate "${existingTaxRate.name}"`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting tax rate:", error)
    if (error instanceof Error && error.message === "Cannot delete the default tax rate") {
      return NextResponse.json({ error: "Cannot delete the default tax rate" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
