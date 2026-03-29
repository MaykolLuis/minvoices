import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInvoiceStatuses, createInvoiceStatus } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"

const defaultInvoiceStatuses = [
  { name: "Draft", description: "Invoice is being prepared", color: "#6b7280" },
  { name: "Sent", description: "Invoice has been sent to client", color: "#3b82f6" },
  { name: "Viewed", description: "Client has viewed the invoice", color: "#8b5cf6" },
  { name: "Partial", description: "Partial payment received", color: "#f59e0b" },
  { name: "Paid", description: "Invoice fully paid", color: "#10b981" },
  { name: "Cancelled", description: "Invoice was cancelled", color: "#6b7280" },
  { name: "Refunded", description: "Invoice was refunded", color: "#06b6d4" },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed invoice statuses
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if invoice statuses already exist
    const existingStatuses = getInvoiceStatuses(false, activeBusinessId)
    if (existingStatuses.length > 0) {
      return NextResponse.json({ 
        message: "Invoice statuses already exist for this business",
        invoiceStatuses: existingStatuses 
      })
    }

    // Create default invoice statuses
    const createdStatuses = []
    for (const status of defaultInvoiceStatuses) {
      try {
        const created = createInvoiceStatus(
          randomUUID(),
          status.name,
          status.description,
          status.color,
          activeBusinessId
        )
        createdStatuses.push(created)
      } catch (error) {
        console.error(`Failed to create invoice status ${status.name}:`, error)
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "invoice_statuses_seeded",
      details: `Seeded ${createdStatuses.length} default invoice statuses`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdStatuses.length} default invoice statuses`,
      invoiceStatuses: createdStatuses 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed invoice statuses:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
