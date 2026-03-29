import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getCurrencyByCode, updateCurrency, toggleCurrency, setDefaultCurrency, deleteCurrency } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

type RouteContext = {
  params: Promise<{ currencyCode: string }>
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { currencyCode } = await context.params
    
    // Only owners and admins can update currencies
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name, symbol, decimalPlaces, code } = body
    
    if (!name?.trim() || !symbol?.trim()) {
      return NextResponse.json({ error: "Name and symbol are required" }, { status: 400 })
    }
    
    const existingCurrency = getCurrencyByCode(currencyCode)
    if (!existingCurrency) {
      return NextResponse.json({ error: "Currency not found" }, { status: 404 })
    }
    
    // Check if currency code is being changed
    const newCode = code?.trim().toUpperCase() || currencyCode
    if (newCode !== currencyCode) {
      // Check if new currency code already exists
      const existingNewCode = getCurrencyByCode(newCode)
      if (existingNewCode) {
        return NextResponse.json({ error: "Currency with this code already exists" }, { status: 409 })
      }
      
      // For now, don't allow changing currency codes as it's the primary key
      // In a real application, you'd need to delete and recreate the currency
      return NextResponse.json({ error: "Currency code cannot be changed" }, { status: 400 })
    }
    
    const updatedCurrency = updateCurrency(currencyCode, name.trim(), symbol.trim(), decimalPlaces || 2)
    
    if (!updatedCurrency) {
      return NextResponse.json({ error: "Failed to update currency" }, { status: 500 })
    }
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "currency_updated",
      details: `Updated currency "${currencyCode}" (${name.trim()}) with symbol "${symbol.trim()}"`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(updatedCurrency)
  } catch (error) {
    console.error("Error updating currency:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { currencyCode } = await context.params
    
    // Only owners and admins can manage currencies
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const existingCurrency = getCurrencyByCode(currencyCode)
    if (!existingCurrency) {
      return NextResponse.json({ error: "Currency not found" }, { status: 404 })
    }
    
    const body = await request.json()
    const { action } = body
    
    let updatedCurrency
    
    if (action === "setDefault") {
      // Set as default with business isolation
      const businessId = await getActiveBusinessId()
      updatedCurrency = setDefaultCurrency(currencyCode, businessId || undefined)
      
      if (!updatedCurrency) {
        return NextResponse.json({ error: "Failed to set default currency" }, { status: 500 })
      }
      
      // Log the audit event
      logAuditEvent({
        userId: user.id,
        action: "currency_set_default",
        details: `Set "${currencyCode}" as default currency`,
        businessId,
        ipAddress,
        userAgent,
      })
    } else {
      // Toggle active/inactive
      updatedCurrency = toggleCurrency(currencyCode)
      
      if (!updatedCurrency) {
        return NextResponse.json({ error: "Failed to toggle currency" }, { status: 500 })
      }
      
      // Log the audit event
      const businessId = await getActiveBusinessId()
      logAuditEvent({
        userId: user.id,
        action: "currency_toggled",
        details: `${updatedCurrency.is_active ? "Activated" : "Deactivated"} currency "${currencyCode}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    }
    
    return NextResponse.json(updatedCurrency)
  } catch (error) {
    console.error("Error updating currency:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { currencyCode } = await context.params
    
    // Only owners and admins can delete currencies
    if (user.role === "employee") {
      return NextResponse.json({ error: "Only owners and admins can delete currencies" }, { status: 403 })
    }
    
    const existingCurrency = getCurrencyByCode(currencyCode)
    if (!existingCurrency) {
      return NextResponse.json({ error: "Currency not found" }, { status: 404 })
    }
    
    // Prevent deletion of default currency
    if (existingCurrency.is_default) {
      return NextResponse.json({ error: "Cannot delete the default currency. Please set another currency as default first." }, { status: 400 })
    }
    
    deleteCurrency(currencyCode)
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "currency_deleted",
      details: `Deleted currency "${currencyCode}"`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting currency:", error)
    if (error instanceof Error && error.message === "Cannot delete the default currency") {
      return NextResponse.json({ error: "Cannot delete the default currency" }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
