import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getClientById, updateClient, archiveClient, restoreClient, deleteClient, getTierById, setClientTags, getClientTagsForClient } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { unlink } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const resolvedParams = await params
    const clientId = resolvedParams.clientId

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const client = getClientById(clientId)
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    // Ensure client belongs to active business
    if (client.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tags = getClientTagsForClient(clientId)
    return NextResponse.json({ client, tags })
  } catch (error: any) {
    console.error("Failed to get client:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  return PUT(request, { params })
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const resolvedParams = await params
    const clientId = resolvedParams.clientId

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can update clients
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingClient = getClientById(clientId)
    if (!existingClient) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    // Ensure client belongs to active business
    if (existingClient.business_id !== activeBusinessId) {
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
      status,
      tier_id,
      tag_ids
    } = body

    if (name !== undefined && (!name || !name.trim())) {
      return NextResponse.json({ error: "Client name is required" }, { status: 400 })
    }

    const client = updateClient(clientId, {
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
      status,
      tier_id,
    })

    if (Array.isArray(tag_ids)) {
      setClientTags(clientId, tag_ids)
    }

    const statusChanged = status !== undefined && status !== existingClient.status
    const tierChanged = tier_id !== undefined && tier_id !== existingClient.tier_id
    const favoriteChanged = is_favorite !== undefined && is_favorite !== existingClient.is_favorite

    let action = "client_updated"
    let details = `Updated client: ${client?.name}${client?.company_name ? ` (${client.company_name})` : ""}`

    if (statusChanged) {
      action =
        status === "blocked"
          ? "client_blocked"
          : status === "inactive"
          ? "client_inactivated"
          : status === "active"
          ? "client_activated"
          : "client_status_changed"
      details = `Client ${client?.name} status changed from ${existingClient.status} to ${status}`
    } else if (tierChanged) {
      const previousTier = existingClient.tier_id ? getTierById(existingClient.tier_id) : null
      const nextTier = tier_id ? getTierById(tier_id) : null
      action = "client_tier_changed"
      details = `Client ${client?.name} tier changed from ${previousTier?.name || "No tier"} to ${nextTier?.name || "No tier"}`
    } else if (favoriteChanged) {
      action = is_favorite ? "client_favorited" : "client_unfavorited"
      details = is_favorite
        ? `Client ${client?.name} marked as favorite`
        : `Client ${client?.name} removed from favorites`
    }

    logAuditEvent({
      userId: currentUser.id,
      action,
      details,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ client })
  } catch (error: any) {
    console.error("Failed to update client:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const resolvedParams = await params
    const clientId = resolvedParams.clientId

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can delete clients
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingClient = getClientById(clientId)
    if (!existingClient) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    // Ensure client belongs to active business
    if (existingClient.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const action = searchParams.get("action")

    if (action === "archive") {
      const client = archiveClient(clientId)
      logAuditEvent({
        userId: currentUser.id,
        action: "client_archived",
        details: `Archived client: ${existingClient.name}`,
        businessId: activeBusinessId,
        ipAddress,
        userAgent,
      })
      return NextResponse.json({ client })
    } else if (action === "restore") {
      const client = restoreClient(clientId)
      logAuditEvent({
        userId: currentUser.id,
        action: "client_restored",
        details: `Restored client: ${existingClient.name}`,
        businessId: activeBusinessId,
        ipAddress,
        userAgent,
      })
      return NextResponse.json({ client })
    } else {
      // Delete associated image files before deleting client
      if (existingClient.image_path) {
        const imagePath = path.join(process.cwd(), "public", existingClient.image_path)
        if (existsSync(imagePath)) {
          await unlink(imagePath)
        }
      }
      if (existingClient.thumbnail_path) {
        const thumbPath = path.join(process.cwd(), "public", existingClient.thumbnail_path)
        if (existsSync(thumbPath)) {
          await unlink(thumbPath)
        }
      }

      deleteClient(clientId)
      logAuditEvent({
        userId: currentUser.id,
        action: "client_deleted",
        details: `Deleted client: ${existingClient.name}`,
        businessId: activeBusinessId,
        ipAddress,
        userAgent,
      })
      return NextResponse.json({ success: true })
    }
  } catch (error: any) {
    console.error("Failed to delete client:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
