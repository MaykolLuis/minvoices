import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { createStockTake, getStockTakes, db } from "@/lib/db"
import { logAuditEvent } from "@/lib/audit"

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    // Owner/Admin can create
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { location_id, reference, notes } = body

    if (!location_id) {
      return NextResponse.json({ error: "location_id is required" }, { status: 400 })
    }

    // Validate location belongs to business
    const loc = db.prepare(
      "SELECT id, name FROM storage_locations WHERE id = ? AND business_id = ? AND is_active = 1"
    ).get(location_id, businessId) as { id: string; name: string } | undefined

    if (!loc) {
      return NextResponse.json({ error: "Location not found or inactive" }, { status: 404 })
    }

    // Check no other in_progress stock take for this location
    const existing = db.prepare(
      "SELECT id FROM stock_takes WHERE location_id = ? AND business_id = ? AND status = 'in_progress'"
    ).get(location_id, businessId) as { id: string } | undefined

    if (existing) {
      return NextResponse.json({
        error: "An active stock take already exists for this location",
        existing_id: existing.id,
      }, { status: 409 })
    }

    const stockTake = createStockTake(businessId, location_id, currentUser.id, { reference, notes })

    logAuditEvent({
      userId: currentUser.id,
      action: "stock_take_created",
      details: `Stock take started at ${loc.name}${reference ? ` (${reference})` : ""}`,
      businessId,
    })

    return NextResponse.json(stockTake, { status: 201 })
  } catch (error: any) {
    console.error("Error creating stock take:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { searchParams } = new URL(request.url)
    const locationId = searchParams.get("location_id") || undefined
    const status = searchParams.get("status") || undefined
    const search = searchParams.get("q")?.trim() || undefined
    const page = parseInt(searchParams.get("page") || "1", 10)
    const limit = parseInt(searchParams.get("limit") || "25", 10)

    const result = getStockTakes(businessId, { locationId, status, search, page, limit })

    return NextResponse.json({
      rows: result.rows,
      pagination: { page, limit, total: result.total },
    })
  } catch (error: any) {
    console.error("Error fetching stock takes:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
