import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getNotifications, markAllNotificationsRead, markNotificationsBatchRead, deleteNotification } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const { searchParams } = new URL(request.url)

    const limit = parseInt(searchParams.get("limit") || "20")
    const offset = parseInt(searchParams.get("offset") || "0")
    const unreadOnly = searchParams.get("unreadOnly") === "true"
    const search = searchParams.get("search") || undefined
    const type = searchParams.get("type") || undefined

    const result = getNotifications(user.id, businessId, { limit, offset, unreadOnly, search, type })
    return NextResponse.json(result)
  } catch (error) {
    console.error("Failed to fetch notifications:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser()
    const { searchParams } = new URL(request.url)
    const ids = searchParams.get("ids")

    if (!ids) {
      return NextResponse.json({ error: "No notification IDs provided" }, { status: 400 })
    }

    const idList = ids.split(",")
    let deleted = 0
    for (const id of idList) {
      deleteNotification(id.trim(), user.id)
      deleted++
    }

    return NextResponse.json({ success: true, deleted })
  } catch (error) {
    console.error("Failed to delete notifications:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const body = await request.json()

    if (body.action === "mark-all-read") {
      markAllNotificationsRead(user.id, businessId)
      return NextResponse.json({ success: true })
    }

    if (body.action === "mark-batch-read" && Array.isArray(body.ids)) {
      markNotificationsBatchRead(body.ids, user.id)
      return NextResponse.json({ success: true, marked: body.ids.length })
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 })
  } catch (error) {
    console.error("Failed to process notification action:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
