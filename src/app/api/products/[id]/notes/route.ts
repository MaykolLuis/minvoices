import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById, getProductNotes, createProductNote } from "@/lib/db"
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

    const product = getProductById(id)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const notes = getProductNotes(id)
    return NextResponse.json({ notes })
  } catch (error: any) {
    console.error("Failed to get product notes:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(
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

    // Only owners and admins can add notes
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const product = getProductById(id)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { note } = body

    if (!note || typeof note !== "string" || !note.trim()) {
      return NextResponse.json({ error: "Note content is required" }, { status: 400 })
    }

    const newNote = createProductNote({
      productId: id,
      businessId: activeBusinessId,
      note: note.trim(),
      createdBy: currentUser.id
    })

    logAuditEvent({
      userId: currentUser.id,
      action: "product_note_created",
      details: `Added note to product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ note: newNote }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to create product note:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
