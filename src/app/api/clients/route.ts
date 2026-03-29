import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getClients, createClient, type Client, db, setClientTags } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const includeArchived = searchParams.get("includeArchived") === "true"
    const businessIdParam = searchParams.get("businessId")
    const statusFilter = searchParams.get("status") as "active" | "inactive" | "blocked" | "archived" | null
    const vipFilter = searchParams.get("vip") === "true"

    let targetBusinessId = activeBusinessId
    if (businessIdParam) {
      const hasAccess = db.prepare(
        "SELECT 1 FROM user_businesses WHERE user_id = ? AND business_id = ? LIMIT 1"
      ).get(currentUser.id, businessIdParam)
      if (!hasAccess) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
      targetBusinessId = businessIdParam
    }

    const clients = getClients(includeArchived, targetBusinessId)
    
    // Filter clients by status if specified
    let filteredClients = statusFilter 
      ? clients.filter(client => client.status === statusFilter)
      : clients
    
    // Filter by VIP (favorite) status if specified
    if (vipFilter) {
      filteredClients = filteredClients.filter(client => client.is_favorite === 1)
    }
    
    if (!filteredClients.length) {
      return NextResponse.json({ clients: filteredClients })
    }

    const clientIds = filteredClients.map((client) => client.id)
    const placeholders = clientIds.map(() => "?").join(",")
    const tagRows = db
      .prepare(
        `SELECT ctl.client_id as clientId, ct.id as tagId, ct.name as tagName, ct.color as tagColor
         FROM client_tag_links ctl
         INNER JOIN client_tags ct ON ct.id = ctl.tag_id
         WHERE ct.business_id = ? AND ctl.client_id IN (${placeholders})`
      )
      .all(targetBusinessId, ...clientIds) as { clientId: string; tagId: string; tagName: string; tagColor: string }[]

    const tagMap = tagRows.reduce((acc, row) => {
      if (!acc[row.clientId]) {
        acc[row.clientId] = []
      }
      acc[row.clientId].push({ id: row.tagId, name: row.tagName, color: row.tagColor })
      return acc
    }, {} as Record<string, Array<{ id: string; name: string; color: string }>>)

    const clientsWithTags = filteredClients.map((client) => ({
      ...client,
      tags: tagMap[client.id] ?? [],
    }))

    return NextResponse.json({ clients: clientsWithTags })
  } catch (error: any) {
    console.error("Failed to get clients:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can create clients
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { 
      name, 
      company_name, 
      email, 
      phone, 
      address_line, 
      city, 
      state, 
      postal_code, 
      country, 
      identification_number, 
      vat_number, 
      notes,
      is_favorite,
      tier_id,
      tag_ids,
    } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Client name is required" }, { status: 400 })
    }

    const id = randomUUID()
    const client = createClient({
      id,
      name: name.trim(),
      company_name,
      email,
      phone,
      address_line,
      city,
      state,
      postal_code,
      country,
      identification_number,
      vat_number,
      notes,
      is_favorite: is_favorite || false,
      business_id: activeBusinessId,
      tier_id: tier_id || null,
    })

    if (Array.isArray(tag_ids)) {
      setClientTags(client.id, tag_ids)
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "client_created",
      details: `Created client: ${client.name}${client.company_name ? ` (${client.company_name})` : ""}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ client }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to create client:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
