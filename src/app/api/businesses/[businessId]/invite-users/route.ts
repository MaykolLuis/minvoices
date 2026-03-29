import { NextRequest, NextResponse } from "next/server"
import { requireUser, getUsersForBusinessInvite, inviteUserToBusiness, type RoleValue } from "@/lib/auth"
import { getRequestMetadata } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const resolvedParams = await params
    const businessId = resolvedParams.businessId

    if (!businessId) {
      return NextResponse.json({ error: "Business ID is required" }, { status: 400 })
    }

    // Only owners and admins can get available users for business
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const users = getUsersForBusinessInvite(businessId)
    return NextResponse.json(users)
  } catch (error: any) {
    console.error("Failed to get users for business invite:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const resolvedParams = await params
    const businessId = resolvedParams.businessId

    if (!businessId) {
      return NextResponse.json({ error: "Business ID is required" }, { status: 400 })
    }

    // Only owners and admins can invite users to business
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { userId, role } = body

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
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
