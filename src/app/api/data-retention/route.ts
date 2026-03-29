import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getDataRetentionSettings, updateDataRetentionSettings } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const settings = getDataRetentionSettings(businessId)
    return NextResponse.json(settings)
  } catch (error) {
    console.error("Error fetching data retention settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const body = await request.json()
    const settings = updateDataRetentionSettings(businessId, {
      log_retention_months: body.log_retention_months,
      movement_retention_months: body.movement_retention_months,
    })

    return NextResponse.json(settings)
  } catch (error) {
    console.error("Error updating data retention settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
