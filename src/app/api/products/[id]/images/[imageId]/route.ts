import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { 
  getProductById, 
  getProductImageById,
  setProductImageAsCover,
  updateProductImage,
  deleteProductImage as deleteProductImageFromDb
} from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { unlink, readdir, rmdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

// GET - Get single image details
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  try {
    const { id: productId, imageId } = await params
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const product = getProductById(productId)
    if (!product || product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const image = getProductImageById(imageId)
    if (!image || image.product_id !== productId) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 })
    }

    return NextResponse.json({ image })
  } catch (error) {
    console.error("Get product image error:", error)
    return NextResponse.json({ error: "Failed to get image" }, { status: 500 })
  }
}

// PUT - Update image (set as cover, update alt text)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  try {
    const { id: productId, imageId } = await params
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

    const image = getProductImageById(imageId)
    if (!image || image.product_id !== productId) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 })
    }

    const body = await request.json()
    const { setAsCover, altText, sortOrder } = body

    let updatedImage = image

    // Set as cover if requested
    if (setAsCover === true) {
      updatedImage = setProductImageAsCover(imageId)!
      
      logAuditEvent({
        userId: currentUser.id,
        action: "product_image_set_cover",
        details: `Set image as cover for product "${product.name}"`,
        businessId: activeBusinessId,
        ipAddress,
        userAgent,
      })
    }

    // Update other fields
    if (altText !== undefined || sortOrder !== undefined) {
      updatedImage = updateProductImage(imageId, { altText, sortOrder })!
    }

    return NextResponse.json({ image: updatedImage })
  } catch (error) {
    console.error("Update product image error:", error)
    return NextResponse.json({ error: "Failed to update image" }, { status: 500 })
  }
}

// DELETE - Delete image and files
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  try {
    const { id: productId, imageId } = await params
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

    const image = getProductImageById(imageId)
    if (!image || image.product_id !== productId) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 })
    }

    // Delete files from disk
    try {
      const imagePath = path.join(process.cwd(), "public", image.image_path)
      if (existsSync(imagePath)) {
        await unlink(imagePath)
      }
      
      const thumbPath = path.join(process.cwd(), "public", image.thumbnail_path)
      if (existsSync(thumbPath) && thumbPath !== imagePath) {
        await unlink(thumbPath)
      }
    } catch (fileError) {
      console.error("Failed to delete image files:", fileError)
      // Continue with DB deletion even if file deletion fails
    }

    // Delete from database (will auto-promote next image to cover if needed)
    const result = deleteProductImageFromDb(imageId)

    // Clean up empty folders after deletion (use product's business_id for consistency)
    try {
      const productImageDir = path.join(process.cwd(), "public", "uploads", "products", product.business_id, productId)
      const thumbsDir = path.join(productImageDir, "thumbs")
      
      // Check if thumbs folder is empty and delete it
      if (existsSync(thumbsDir)) {
        const thumbFiles = await readdir(thumbsDir)
        if (thumbFiles.length === 0) {
          await rmdir(thumbsDir)
        }
      }
      
      // Check if product folder is empty and delete it
      if (existsSync(productImageDir)) {
        const productFiles = await readdir(productImageDir)
        if (productFiles.length === 0) {
          await rmdir(productImageDir)
        }
      }
    } catch (cleanupError) {
      // Ignore cleanup errors - not critical
      console.error("Folder cleanup error:", cleanupError)
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "product_image_deleted",
      details: `Deleted image from product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      success: true,
      newCoverPromoted: result?.wascover || false
    })
  } catch (error) {
    console.error("Delete product image error:", error)
    return NextResponse.json({ error: "Failed to delete image" }, { status: 500 })
  }
}
