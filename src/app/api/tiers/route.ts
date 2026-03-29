import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getTiers, createTier, type Tier } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const tiers = getTiers(activeBusinessId)
    return NextResponse.json({ tiers })
  } catch (error: any) {
    console.error("Failed to get tiers:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log("POST /api/tiers called")
    
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    console.log("User:", currentUser.id, "Business ID:", activeBusinessId)
    
    if (!activeBusinessId) {
      console.error("No active business")
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can create tiers
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      console.error("User role not allowed:", currentUser.role)
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    console.log("Request body:", body)
    
    const { 
      name, 
      discount_percentage, 
      description,
      is_default 
    } = body

    if (!name || !name.trim()) {
      console.error("Tier name is required")
      return NextResponse.json({ error: "Tier name is required" }, { status: 400 })
    }

    console.log("Creating tier with data:", {
      name: name.trim(),
      discount_percentage,
      description,
      is_default: is_default || false,
      sort_order: 0,
      business_id: activeBusinessId,
    })

    const tier = createTier({
      name: name.trim(),
      discount_percentage,
      description,
      is_default: is_default || false,
      sort_order: 0, // Will be updated later if needed
      business_id: activeBusinessId,
    })

    console.log("Tier created:", tier)

    logAuditEvent({
      userId: currentUser.id,
      action: "tier_created",
      details: `Created tier: ${tier.name}${tier.discount_percentage ? ` (${tier.discount_percentage}% discount)` : ""}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ tier }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to create tier:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
