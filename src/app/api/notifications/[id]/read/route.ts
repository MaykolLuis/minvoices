import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"
import { markNotificationRead } from "@/lib/db"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser()
    const { id } = await params

    if (!id) {
      return NextResponse.json({ error: "Notification ID is required" }, { status: 400 })
    }

    markNotificationRead(id, user.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to mark notification as read:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
