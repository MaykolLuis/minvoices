import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getUserPreferences, upsertUserPreference, resetUserPreferences, deleteUserPreferenceByPageKey } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()

    const preferences = getUserPreferences(user.id, businessId)

    // Parse column_visibility JSON for each preference
    const parsed = preferences.map(p => ({
      ...p,
      column_visibility: JSON.parse(p.column_visibility || "{}"),
    }))

    return NextResponse.json(parsed)
  } catch (error) {
    console.error("Error fetching user preferences:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const body = await request.json()

    const { pageKey, viewMode, pageSize, columnVisibility } = body

    if (!pageKey) {
      return NextResponse.json({ error: "pageKey is required" }, { status: 400 })
    }

    const pref = upsertUserPreference({
      userId: user.id,
      businessId,
      pageKey,
      viewMode,
      pageSize,
      columnVisibility,
    })

    return NextResponse.json({
      ...pref,
      column_visibility: JSON.parse(pref.column_visibility || "{}"),
    })
  } catch (error) {
    console.error("Error updating user preference:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()

    const { searchParams } = new URL(request.url)
    const pageKey = searchParams.get("pageKey")

    if (pageKey) {
      deleteUserPreferenceByPageKey(user.id, businessId, pageKey)
    } else {
      resetUserPreferences(user.id, businessId)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error resetting user preferences:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
