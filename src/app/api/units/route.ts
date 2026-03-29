import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getUnits, createUnit } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"

    const units = getUnits(activeBusinessId, includeInactive)
    return NextResponse.json({ units })
  } catch (error: any) {
    console.error("Failed to get units:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can create units
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { name, abbreviation } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Unit name is required" }, { status: 400 })
    }

    if (!abbreviation || !abbreviation.trim()) {
      return NextResponse.json({ error: "Unit abbreviation is required" }, { status: 400 })
    }

    const unit = createUnit({
      name: name.trim(),
      abbreviation: abbreviation.trim(),
      business_id: activeBusinessId,
    })

    logAuditEvent({
      userId: currentUser.id,
      action: "unit_created",
      details: `Created unit: ${unit.name} (${unit.abbreviation})`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ unit }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to create unit:", error)
    if (error.message?.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A unit with this abbreviation already exists" }, { status: 400 })
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
