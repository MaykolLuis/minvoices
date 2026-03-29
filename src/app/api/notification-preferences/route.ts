import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getNotificationPreferences, upsertNotificationPreferences } from "@/lib/db"

export async function GET() {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const prefs = getNotificationPreferences(user.id, businessId)
    return NextResponse.json(prefs)
  } catch (error) {
    console.error("Failed to fetch notification preferences:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const body = await request.json()

    const prefs = upsertNotificationPreferences(user.id, businessId ?? null, body)
    return NextResponse.json(prefs)
  } catch (error) {
    console.error("Failed to update notification preferences:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
