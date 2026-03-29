import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { archiveOldRecords } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const result = archiveOldRecords(businessId)
    return NextResponse.json(result)
  } catch (error) {
    console.error("Error archiving old records:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
