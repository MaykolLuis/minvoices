import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getPaymentMethodById, updatePaymentMethod, togglePaymentMethod, deletePaymentMethod } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

type RouteContext = {
  params: Promise<{ paymentMethodId: string }>
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { paymentMethodId } = await context.params
    
    // Only owners and admins can update payment methods
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name, description } = body
    
    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    
    const existingMethod = getPaymentMethodById(paymentMethodId)
    if (!existingMethod) {
      return NextResponse.json({ error: "Payment method not found" }, { status: 404 })
    }
    
    // Check if another payment method with this name already exists
    const allMethods = await import("@/lib/db").then(db => db.getPaymentMethods(true))
    if (allMethods.some(method => method.name.toLowerCase() === name.trim().toLowerCase() && method.id !== paymentMethodId)) {
      return NextResponse.json({ error: "Payment method with this name already exists" }, { status: 409 })
    }
    
    const updatedMethod = updatePaymentMethod(paymentMethodId, name.trim(), description?.trim() || null)
    
    if (!updatedMethod) {
      return NextResponse.json({ error: "Failed to update payment method" }, { status: 500 })
    }
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "payment_method_updated",
      details: `Updated payment method "${name.trim()}"${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(updatedMethod)
  } catch (error) {
    console.error("Error updating payment method:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { paymentMethodId } = await context.params
    
    // Only owners and admins can toggle payment methods
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const existingMethod = getPaymentMethodById(paymentMethodId)
    if (!existingMethod) {
      return NextResponse.json({ error: "Payment method not found" }, { status: 404 })
    }
    
    const updatedMethod = togglePaymentMethod(paymentMethodId)
    
    if (!updatedMethod) {
      return NextResponse.json({ error: "Failed to toggle payment method" }, { status: 500 })
    }
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "payment_method_toggled",
      details: `${updatedMethod.is_active ? "Activated" : "Deactivated"} payment method "${updatedMethod.name}"`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(updatedMethod)
  } catch (error) {
    console.error("Error toggling payment method:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { paymentMethodId } = await context.params
    
    // Only owners and admins can delete payment methods
    if (user.role === "employee") {
      return NextResponse.json({ error: "Only owners and admins can delete payment methods" }, { status: 403 })
    }
    
    const existingMethod = getPaymentMethodById(paymentMethodId)
    if (!existingMethod) {
      return NextResponse.json({ error: "Payment method not found" }, { status: 404 })
    }
    
    deletePaymentMethod(paymentMethodId)
    
    // Log the audit event
    const businessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "payment_method_deleted",
      details: `Deleted payment method "${existingMethod.name}"`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting payment method:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
