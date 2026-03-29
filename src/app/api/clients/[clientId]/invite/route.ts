import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getClientById, getClients } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { db } from "@/lib/db"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const resolvedParams = await params
    const clientId = resolvedParams.clientId
    const { business_id } = await request.json()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    if (!business_id) {
      return NextResponse.json({ error: "Business ID is required" }, { status: 400 })
    }

    if (business_id === activeBusinessId) {
      return NextResponse.json({ error: "Cannot invite client to the same business" }, { status: 400 })
    }

    const client = getClientById(clientId)
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    // Ensure client belongs to active business
    if (client.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if client already exists in the target business
    const targetBusinessClients = getClients(false, business_id)
    const existingClient = targetBusinessClients.find(c => 
      c.name.toLowerCase().trim() === client.name.toLowerCase().trim()
    )

    if (existingClient) {
      return NextResponse.json({ 
        error: "A client with this name already exists in the target business" 
      }, { status: 409 })
    }

    // Check if client already exists in ALL businesses
    const allBusinesses = db.prepare("SELECT id, name FROM businesses WHERE id != ?").all(activeBusinessId) as { id: string; name: string }[]
    const businessesWithClient = []
    
    for (const business of allBusinesses) {
      const businessClients = getClients(false, business.id)
      const clientExists = businessClients.find(c => 
        c.name.toLowerCase().trim() === client.name.toLowerCase().trim()
      )
      if (clientExists) {
        businessesWithClient.push(business.name)
      }
    }

    if (businessesWithClient.length === allBusinesses.length) {
      return NextResponse.json({ 
        error: `This client already exists in all available businesses: ${businessesWithClient.join(", ")}` 
      }, { status: 409 })
    }

    // Lookup business names for readable audit details
    const fromBusiness = db.prepare("SELECT name FROM businesses WHERE id = ?").get(activeBusinessId) as
      | { name: string }
      | undefined
    const toBusiness = db.prepare("SELECT name FROM businesses WHERE id = ?").get(business_id) as
      | { name: string }
      | undefined

    // COPY client to the new business (create a new record, keep original)
    const newClientId = crypto.randomUUID()
    const now = new Date().toISOString()
    
    const insertResult = db.prepare(`
      INSERT INTO clients (
        id, business_id, name, company_name, email, phone, 
        address_line, city, state, postal_code, country,
        identification_number, vat_number, notes, is_favorite, 
        status, tier_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newClientId,
      business_id,
      client.name,
      client.company_name,
      client.email,
      client.phone,
      client.address_line,
      client.city,
      client.state,
      client.postal_code,
      client.country,
      client.identification_number,
      client.vat_number,
      client.notes,
      0, // is_favorite - reset for new business
      "active", // status - start as active in new business
      null, // tier_id - reset for new business (they may have different tiers)
      now,
      now
    )

    if (insertResult.changes === 0) {
      return NextResponse.json({ error: "Failed to copy client to business" }, { status: 500 })
    }

    // Get the new client
    const newClient = getClientById(newClientId)

    // Log the audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "client.copied_to_business",
      details: `Copied client ${client.name} to business ${toBusiness?.name || business_id} (from ${fromBusiness?.name || activeBusinessId})`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: "Client copied to business successfully",
      client: newClient
    })
  } catch (error: any) {
    console.error("Failed to invite client:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
