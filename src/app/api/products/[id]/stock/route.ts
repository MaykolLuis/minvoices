import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById, updateProductStock } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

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

    // Only owners and admins can update stock
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingProduct = getProductById(id)
    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (existingProduct.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (!existingProduct.track_inventory) {
      return NextResponse.json({ error: "This product does not track inventory" }, { status: 400 })
    }

    const body = await request.json()
    const { stock_on_hand } = body

    if (typeof stock_on_hand !== 'number' || stock_on_hand < 0) {
      return NextResponse.json({ error: "Valid stock quantity is required" }, { status: 400 })
    }

    const previousStock = existingProduct.stock_on_hand
    const product = updateProductStock(id, stock_on_hand)

    logAuditEvent({
      userId: currentUser.id,
      action: "product_stock_updated",
      details: `Updated stock for ${product?.name}: ${previousStock} → ${stock_on_hand}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ product })
  } catch (error: any) {
    console.error("Failed to update product stock:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
