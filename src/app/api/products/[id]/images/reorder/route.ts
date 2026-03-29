import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById, getProductImages, reorderProductImages } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

// PUT - Reorder images
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await params
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const activeBusinessId = await getActiveBusinessId()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const product = getProductById(productId)
    if (!product || product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const body = await request.json()
    const { imageIds } = body

    if (!Array.isArray(imageIds) || imageIds.length === 0) {
      return NextResponse.json({ error: "imageIds array is required" }, { status: 400 })
    }

    // Validate all image IDs belong to this product
    const existingImages = getProductImages(productId)
    const existingIds = new Set(existingImages.map(img => img.id))
    
    for (const id of imageIds) {
      if (!existingIds.has(id)) {
        return NextResponse.json({ error: `Image ${id} not found for this product` }, { status: 400 })
      }
    }

    reorderProductImages(productId, imageIds)

    logAuditEvent({
      userId: currentUser.id,
      action: "product_images_reordered",
      details: `Reordered images for product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    const updatedImages = getProductImages(productId)
    return NextResponse.json({ images: updatedImages })
  } catch (error) {
    console.error("Reorder product images error:", error)
    return NextResponse.json({ error: "Failed to reorder images" }, { status: 500 })
  }
}
