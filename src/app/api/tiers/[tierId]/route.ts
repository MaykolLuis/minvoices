import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getTierById, updateTier, deleteTier, toggleTierActive } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tierId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { tierId } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const tier = getTierById(tierId)
    if (!tier) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    // Check if tier belongs to the active business
    if (tier.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    return NextResponse.json({ tier })
  } catch (error: any) {
    console.error("Failed to get tier:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ tierId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { tierId } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can update tiers
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tier = getTierById(tierId)
    if (!tier) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    // Check if tier belongs to the active business
    if (tier.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    const body = await request.json()
    const { 
      name, 
      discount_percentage, 
      description,
      is_default 
    } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Tier name is required" }, { status: 400 })
    }

    const updatedTier = updateTier(tierId, {
      name: name.trim(),
      discount_percentage,
      description,
      is_default,
    })

    if (!updatedTier) {
      return NextResponse.json({ error: "Failed to update tier" }, { status: 500 })
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "tier_updated",
      details: `Updated tier: ${updatedTier.name}${updatedTier.discount_percentage ? ` (${updatedTier.discount_percentage}% discount)` : ""}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ tier: updatedTier })
  } catch (error: any) {
    console.error("Failed to update tier:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ tierId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { tierId } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can delete tiers
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tier = getTierById(tierId)
    if (!tier) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    // Check if tier belongs to the active business
    if (tier.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    deleteTier(tierId)

    logAuditEvent({
      userId: currentUser.id,
      action: "tier_deleted",
      details: `Deleted tier: ${tier.name}${tier.discount_percentage ? ` (${tier.discount_percentage}% discount)` : ""}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Failed to delete tier:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ tierId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { tierId } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can toggle tier status
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tier = getTierById(tierId)
    if (!tier) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    // Check if tier belongs to the active business
    if (tier.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    const updatedTier = toggleTierActive(tierId)

    if (!updatedTier) {
      return NextResponse.json({ error: "Failed to toggle tier status" }, { status: 500 })
    }

    const action = updatedTier.is_active ? "activated" : "deactivated"
    logAuditEvent({
      userId: currentUser.id,
      action: `tier_${action}`,
      details: `${action.charAt(0).toUpperCase() + action.slice(1)} tier: ${updatedTier.name}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ tier: updatedTier })
  } catch (error: any) {
    console.error("Failed to toggle tier status:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
