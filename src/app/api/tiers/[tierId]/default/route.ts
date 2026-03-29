import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { setDefaultTier, getTierById } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ tierId: string }> }
) {
  try {
    const { tierId } = await params
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can set default tier
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tier = getTierById(tierId)
    if (!tier) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    if (tier.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Tier not found" }, { status: 404 })
    }

    setDefaultTier(tierId, activeBusinessId)

    logAuditEvent({
      userId: currentUser.id,
      action: "tier_set_default",
      details: `Set tier "${tier.name}" as default`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    const updatedTier = getTierById(tierId)
    return NextResponse.json({ tier: updatedTier })
  } catch (error: any) {
    console.error("Failed to set default tier:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
