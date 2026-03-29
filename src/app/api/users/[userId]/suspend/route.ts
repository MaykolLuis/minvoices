import { NextRequest, NextResponse } from "next/server"
import { requireUser, suspendWorkspaceUser, unsuspendWorkspaceUser, type RoleValue } from "@/lib/auth"
import { db } from "@/lib/db"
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

    // Get target user to check current status
    const targetUser = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const actor = {
      id: currentUser.id,
      email: currentUser.email,
      role: currentUser.role as RoleValue,
    }

    let updated
    if (targetUser.suspended_at) {
      // Unsuspend
      updated = unsuspendWorkspaceUser({
        actor,
        targetUserId: userId,
        ipAddress,
        userAgent,
      })
    } else {
      // Suspend
      updated = suspendWorkspaceUser({
        actor,
        targetUserId: userId,
        ipAddress,
        userAgent,
      })
    }

    return NextResponse.json({ success: true, user: updated })
  } catch (error: any) {
    console.error("Failed to toggle suspend:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 400 })
  }
}
