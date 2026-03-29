import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getClientTags, createClientTag } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"

const defaultClientTags = [
  { name: "Pays on time", description: "Client consistently pays within agreed terms.", color: "#16A34A" },
  { name: "Late payer", description: "Payments frequently arrive after the due date.", color: "#DC2626" },
  { name: "Needs reminders", description: "Usually pays only after follow-ups or reminders.", color: "#F59E0B" },
  { name: "Local", description: "Client is based in your primary operating country/region.", color: "#2563EB" },
  { name: "International", description: "Client is outside your primary country; may involve currency/VAT differences.", color: "#7C3AED" },
  { name: "Tax exempt", description: "Client qualifies for tax exemption or special tax handling.", color: "#64748B" },
  { name: "Monthly billing", description: "Invoices are issued on a monthly recurring schedule.", color: "#0D9488" },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed client tags
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if client tags already exist
    const existingTags = getClientTags(false, activeBusinessId)
    if (existingTags.length > 0) {
      return NextResponse.json({ 
        message: "Client tags already exist for this business",
        clientTags: existingTags 
      })
    }

    // Create default client tags
    const createdTags = []
    for (const tag of defaultClientTags) {
      try {
        const created = createClientTag(
          randomUUID(),
          tag.name,
          tag.description,
          tag.color,
          activeBusinessId
        )
        createdTags.push(created)
      } catch (error) {
        console.error(`Failed to create client tag ${tag.name}:`, error)
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "client_tags_seeded",
      details: `Seeded ${createdTags.length} default client tags`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdTags.length} default client tags`,
      clientTags: createdTags 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed client tags:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
