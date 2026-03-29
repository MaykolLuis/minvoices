import { NextRequest, NextResponse } from "next/server"
import { requireUser, resetUserPassword, type RoleValue } from "@/lib/auth"
import { getRequestMetadata } from "@/lib/audit"

export async function PATCH(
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

    // Only owners and admins can reset passwords
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { newPassword } = body

    if (!newPassword) {
      return NextResponse.json({ error: "New password is required" }, { status: 400 })
    }

    resetUserPassword({
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      actorRole: currentUser.role as RoleValue,
      targetUserId: userId,
      newPassword,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Failed to reset password:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 400 })
  }
}
