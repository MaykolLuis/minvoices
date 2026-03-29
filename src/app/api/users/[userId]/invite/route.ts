import { NextRequest, NextResponse } from "next/server"
import { requireUser, inviteUserToBusiness, getBusinessesForInvite, type RoleValue } from "@/lib/auth"
import { getRequestMetadata } from "@/lib/audit"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const resolvedParams = await params
    const userId = resolvedParams.userId

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // Only owners and admins can invite users
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { businessId, role } = body

    if (!businessId) {
      return NextResponse.json({ error: "Business ID is required" }, { status: 400 })
    }

    if (!role || !["owner", "admin", "employee"].includes(role)) {
      return NextResponse.json({ error: "Valid role is required" }, { status: 400 })
    }

    const result = inviteUserToBusiness({
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      actorRole: currentUser.role as RoleValue,
      targetUserId: userId,
      businessId,
      role: role as RoleValue,
      ipAddress,
      userAgent,
    })

    return NextResponse.json(result)
  } catch (error: any) {
    console.error("Failed to invite user to business:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 400 })
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const resolvedParams = await params
    const userId = resolvedParams.userId

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // Only owners and admins can get available businesses
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const businesses = getBusinessesForInvite(userId)
    return NextResponse.json(businesses)
  } catch (error: any) {
    console.error("Failed to get businesses for invite:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
