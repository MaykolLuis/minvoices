import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById, getProductNoteById, updateProductNote, deleteProductNote } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; noteId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id, noteId } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const product = getProductById(id)
    if (!product || product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const note = getProductNoteById(noteId)
    if (!note || note.product_id !== id) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 })
    }

    return NextResponse.json({ note })
  } catch (error: any) {
    console.error("Failed to get product note:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; noteId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { id, noteId } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can update notes
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const product = getProductById(id)
    if (!product || product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const existingNote = getProductNoteById(noteId)
    if (!existingNote || existingNote.product_id !== id) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 })
    }

    const body = await request.json()
    const { note } = body

    if (!note || typeof note !== "string" || !note.trim()) {
      return NextResponse.json({ error: "Note content is required" }, { status: 400 })
    }

    const updatedNote = updateProductNote(noteId, note.trim())

    logAuditEvent({
      userId: currentUser.id,
      action: "product_note_updated",
      details: `Updated note on product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ note: updatedNote })
  } catch (error: any) {
    console.error("Failed to update product note:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; noteId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { id, noteId } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can delete notes
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const product = getProductById(id)
    if (!product || product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const existingNote = getProductNoteById(noteId)
    if (!existingNote || existingNote.product_id !== id) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 })
    }

    deleteProductNote(noteId)

    logAuditEvent({
      userId: currentUser.id,
      action: "product_note_deleted",
      details: `Deleted note from product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Failed to delete product note:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
