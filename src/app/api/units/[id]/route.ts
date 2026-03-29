import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getUnitById, updateUnit, toggleUnit, deleteUnit, getProductCountByUnit } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const unit = getUnitById(id)
    
    if (!unit) {
      return NextResponse.json({ error: "Unit not found" }, { status: 404 })
    }

    if (unit.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json({ unit })
  } catch (error: any) {
    console.error("Failed to get unit:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { id } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can update units
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingUnit = getUnitById(id)
    if (!existingUnit) {
      return NextResponse.json({ error: "Unit not found" }, { status: 404 })
    }

    if (existingUnit.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { name, abbreviation } = body

    const unit = updateUnit(id, {
      name: name?.trim(),
      abbreviation: abbreviation?.trim(),
    })

    logAuditEvent({
      userId: currentUser.id,
      action: "unit_updated",
      details: `Updated unit: ${unit?.name} (${unit?.abbreviation})`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ unit })
  } catch (error: any) {
    console.error("Failed to update unit:", error)
    if (error.message?.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A unit with this abbreviation already exists" }, { status: 400 })
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { id } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can toggle units
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingUnit = getUnitById(id)
    if (!existingUnit) {
      return NextResponse.json({ error: "Unit not found" }, { status: 404 })
    }

    if (existingUnit.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const unit = toggleUnit(id)

    logAuditEvent({
      userId: currentUser.id,
      action: unit?.is_active ? "unit_activated" : "unit_deactivated",
      details: `${unit?.is_active ? "Activated" : "Deactivated"} unit: ${unit?.name}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ unit })
  } catch (error: any) {
    console.error("Failed to toggle unit:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { id } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can delete units
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingUnit = getUnitById(id)
    if (!existingUnit) {
      return NextResponse.json({ error: "Unit not found" }, { status: 404 })
    }

    if (existingUnit.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if unit is used by any products
    const productCount = getProductCountByUnit(id)
    if (productCount > 0) {
      return NextResponse.json({ 
        error: `Cannot delete unit. It is used by ${productCount} product(s).` 
      }, { status: 400 })
    }

    deleteUnit(id)

    logAuditEvent({
      userId: currentUser.id,
      action: "unit_deleted",
      details: `Deleted unit: ${existingUnit.name} (${existingUnit.abbreviation})`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Failed to delete unit:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
