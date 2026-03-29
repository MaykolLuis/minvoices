import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getUnits, createUnit } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

const defaultUnits = [
  { name: "Day", abbreviation: "day" },
  { name: "Hour", abbreviation: "hr" },
  { name: "Kilogram", abbreviation: "kg" },
  { name: "Liter", abbreviation: "L" },
  { name: "Meter", abbreviation: "m" },
  { name: "Package", abbreviation: "pkg" },
  { name: "Pieces", abbreviation: "pcs" },
  { name: "Service", abbreviation: "svc" },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed units
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if units already exist
    const existingUnits = getUnits(activeBusinessId, true)
    if (existingUnits.length > 0) {
      return NextResponse.json({ 
        message: "Units already exist for this business",
        units: existingUnits 
      })
    }

    // Create default units
    const createdUnits = []
    for (const unit of defaultUnits) {
      try {
        const created = createUnit({
          name: unit.name,
          abbreviation: unit.abbreviation,
          business_id: activeBusinessId,
        })
        createdUnits.push(created)
      } catch (error) {
        console.error(`Failed to create unit ${unit.name}:`, error)
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "units_seeded",
      details: `Seeded ${createdUnits.length} default units`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdUnits.length} default units`,
      units: createdUnits 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed units:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
