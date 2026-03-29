import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getTiers } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const tiers = getTiers(activeBusinessId)
    
    return NextResponse.json({ tiers })
  } catch (error: any) {
    console.error("Failed to get client tiers:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
