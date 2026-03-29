import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { updateTierSortOrder, getTierById } from "@/lib/db"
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

    // Only owners and admins can update sort order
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

    const body = await request.json()
    const { sort_order } = body

    if (typeof sort_order !== "number" || sort_order < 0) {
      return NextResponse.json({ error: "Invalid sort order" }, { status: 400 })
    }

    const updatedTier = updateTierSortOrder(tierId, sort_order)

    logAuditEvent({
      userId: currentUser.id,
      action: "tier_sort_order_updated",
      details: `Updated sort order for tier "${tier.name}" to ${sort_order}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ tier: updatedTier })
  } catch (error: any) {
    console.error("Failed to update tier sort order:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
