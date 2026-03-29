import { NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getStorageLocations, ensureDefaultLocation, getDefaultLocation } from "@/lib/db"

export async function GET() {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    // Ensure at least one location exists
    ensureDefaultLocation(businessId)

    const locations = getStorageLocations(businessId)
    const defaultLocation = getDefaultLocation(businessId)

    return NextResponse.json({
      locations: locations.map((l) => ({
        id: l.id,
        name: l.name,
        code: l.code,
        is_active: l.is_active,
      })),
      defaultLocationId: defaultLocation?.id || null,
    })
  } catch (error: any) {
    console.error("Failed to get receive meta:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
