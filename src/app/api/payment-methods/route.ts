import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getPaymentMethods, createPaymentMethod } from "@/lib/db"
import { randomUUID } from "node:crypto"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    
    // Only owners and admins can view payment methods
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"
    
    const businessId = await getActiveBusinessId()
    const paymentMethods = getPaymentMethods(includeInactive, businessId)
    
    return NextResponse.json(paymentMethods)
  } catch (error) {
    console.error("Error fetching payment methods:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    // Only owners and admins can create payment methods
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name, description } = body
    
    if (!name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    
    const businessId = await getActiveBusinessId()
    
    // Check if payment method with this name already exists for this business
    const existingMethods = getPaymentMethods(true, businessId)
    if (existingMethods.some(method => method.name.toLowerCase() === name.trim().toLowerCase())) {
      return NextResponse.json({ error: "Payment method with this name already exists" }, { status: 409 })
    }
    
    const id = randomUUID()
    const paymentMethod = createPaymentMethod(id, name.trim(), description?.trim() || null, businessId)
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: "payment_method_created",
      details: `Created payment method "${name.trim()}"${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(paymentMethod, { status: 201 })
  } catch (error) {
    console.error("Error creating payment method:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
