import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET() {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const biz = db.prepare(
      "SELECT reorder_suggestions_enabled FROM businesses WHERE id = ?"
    ).get(businessId) as { reorder_suggestions_enabled: number } | undefined

    if (!biz) return NextResponse.json({ error: "Business not found" }, { status: 404 })

    return NextResponse.json({
      reorder_suggestions_enabled: !!biz.reorder_suggestions_enabled,
    })
  } catch (error: any) {
    console.error("Failed to fetch business settings:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    // Owner/Admin only
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()

    if (body.reorder_suggestions_enabled !== undefined) {
      const val = body.reorder_suggestions_enabled ? 1 : 0
      db.prepare(
        "UPDATE businesses SET reorder_suggestions_enabled = ? WHERE id = ?"
      ).run(val, businessId)
    }

    const biz = db.prepare(
      "SELECT reorder_suggestions_enabled FROM businesses WHERE id = ?"
    ).get(businessId) as { reorder_suggestions_enabled: number }

    return NextResponse.json({
      reorder_suggestions_enabled: !!biz.reorder_suggestions_enabled,
    })
  } catch (error: any) {
    console.error("Failed to update business settings:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
