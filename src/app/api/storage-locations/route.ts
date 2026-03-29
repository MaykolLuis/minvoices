import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getStorageLocations, createStorageLocation, getLocationInventoryCounts } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"

    const locations = getStorageLocations(businessId, includeInactive)
    const inventoryCounts = getLocationInventoryCounts(businessId)
    return NextResponse.json({ locations, inventoryCounts })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    if (user.role !== "owner" && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { name, code, parent_id } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Location name is required" }, { status: 400 })
    }

    const location = createStorageLocation({
      business_id: businessId,
      name: name.trim(),
      code: code?.trim() || null,
      parent_id: parent_id || null,
    })

    return NextResponse.json({ location }, { status: 201 })
  } catch (error: any) {
    if (error.message?.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A location with this name already exists" }, { status: 400 })
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
