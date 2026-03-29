import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getPaymentMethods, createPaymentMethod } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"

const defaultPaymentMethods = [
  { name: "Cash", description: "Physical cash payment" },
  { name: "Credit Card", description: "Credit card payment processing" },
  { name: "Debit Card", description: "Debit card payment processing" },
  { name: "Bank Transfer", description: "Direct bank wire transfer" },
  { name: "Apple Pay", description: "Apple Pay mobile payment" },
  { name: "Google Pay", description: "Google Pay mobile payment" },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed payment methods
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if payment methods already exist
    const existingPaymentMethods = getPaymentMethods(false, activeBusinessId)
    if (existingPaymentMethods.length > 0) {
      return NextResponse.json({ 
        message: "Payment methods already exist for this business",
        paymentMethods: existingPaymentMethods 
      })
    }

    // Create default payment methods
    const createdPaymentMethods = []
    for (const paymentMethod of defaultPaymentMethods) {
      try {
        const created = createPaymentMethod(
          randomUUID(),
          paymentMethod.name,
          paymentMethod.description,
          activeBusinessId
        )
        createdPaymentMethods.push(created)
      } catch (error) {
        console.error(`Failed to create payment method ${paymentMethod.name}:`, error)
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "payment_methods_seeded",
      details: `Seeded ${createdPaymentMethods.length} default payment methods`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdPaymentMethods.length} default payment methods`,
      paymentMethods: createdPaymentMethods 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed payment methods:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
