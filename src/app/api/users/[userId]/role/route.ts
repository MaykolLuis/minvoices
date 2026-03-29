import { NextRequest, NextResponse } from "next/server"
import { requireUser, updateWorkspaceUserRole, getActiveBusinessId, type RoleValue } from "@/lib/auth"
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

    const activeBusinessId = await getActiveBusinessId()
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business selected" }, { status: 400 })
    }

    const body = await request.json()
    const { role } = body

    if (!role || !["owner", "admin", "employee"].includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 })
    }

    const updated = updateWorkspaceUserRole({
      actor: {
        id: currentUser.id,
        email: currentUser.email,
        role: currentUser.role as RoleValue,
      },
      targetUserId: userId,
      nextRole: role as RoleValue,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true, user: updated })
  } catch (error: any) {
    console.error("Failed to update role:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 400 })
  }
}
