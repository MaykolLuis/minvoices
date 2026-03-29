import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getStorageLocationById, updateStorageLocation, deleteStorageLocation } from "@/lib/db"

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser()
    const { id } = await params
    const location = getStorageLocationById(id)
    if (!location) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ location })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    await getActiveBusinessId()

    if (user.role !== "owner" && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()

    const location = updateStorageLocation(id, {
      name: body.name,
      code: body.code,
      parent_id: body.parent_id,
      is_active: body.is_active,
    })

    if (!location) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ location })
  } catch (error: any) {
    if (error.message?.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A location with this name already exists" }, { status: 400 })
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser()
    await getActiveBusinessId()

    if (user.role !== "owner" && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const deleted = deleteStorageLocation(id)
    if (!deleted) {
      return NextResponse.json({ error: "Cannot delete location that still holds stock" }, { status: 400 })
    }
    return NextResponse.json({ success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
