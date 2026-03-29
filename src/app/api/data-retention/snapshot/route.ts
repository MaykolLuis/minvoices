import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getLastArchiveSnapshot } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const snapshot = getLastArchiveSnapshot(businessId)
    return NextResponse.json({ snapshot })
  } catch (error) {
    console.error("Error fetching archive snapshot:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
