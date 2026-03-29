import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById, updateProduct } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { writeFile, unlink, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import sharp from "sharp"

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "products")
const THUMBNAIL_SIZE = 200

export async function POST(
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

    // Only owners and admins can upload product images
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if product exists and belongs to the active business
    const product = getProductById(productId)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }
    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const formData = await request.formData()
    const file = formData.get("image") as File | null

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed: PNG, JPG, JPEG, WebP" },
        { status: 400 }
      )
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 5MB" },
        { status: 400 }
      )
    }

    // Delete old image if exists
    if (product.image_path) {
      const oldFilePath = path.join(process.cwd(), "public", product.image_path)
      if (existsSync(oldFilePath)) {
        await unlink(oldFilePath)
      }
      // Also delete thumbnail
      const oldThumbPath = oldFilePath.replace(/(\.[^.]+)$/, "-thumb$1")
      if (existsSync(oldThumbPath)) {
        await unlink(oldThumbPath)
      }
    }

    // Ensure upload directory exists
    if (!existsSync(UPLOAD_DIR)) {
      await mkdir(UPLOAD_DIR, { recursive: true })
    }

    // Generate unique filename
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
    const timestamp = Date.now()
    const filename = `${productId}-${timestamp}.${ext}`
    const thumbFilename = `${productId}-${timestamp}-thumb.${ext}`
    const filePath = path.join(UPLOAD_DIR, filename)
    const thumbPath = path.join(UPLOAD_DIR, thumbFilename)
    const publicPath = `/uploads/products/${filename}`

    // Write original file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // Create thumbnail using sharp
    try {
      await sharp(buffer)
        .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, {
          fit: "cover",
          position: "center"
        })
        .toFile(thumbPath)
    } catch (sharpError) {
      console.error("Thumbnail creation error:", sharpError)
      // Continue without thumbnail if sharp fails
    }

    // Update database
    const updatedProduct = updateProduct(productId, { image_path: publicPath })

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "product_image_updated",
      details: `Updated image for product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      image_path: publicPath,
      product: updatedProduct 
    })
  } catch (error) {
    console.error("Product image upload error:", error)
    return NextResponse.json({ error: "Failed to upload image" }, { status: 500 })
  }
}

export async function DELETE(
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

    // Only owners and admins can delete product images
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if product exists and belongs to the active business
    const product = getProductById(productId)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }
    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (product.image_path) {
      // Delete file from disk
      const filePath = path.join(process.cwd(), "public", product.image_path)
      if (existsSync(filePath)) {
        await unlink(filePath)
      }
      // Also delete thumbnail
      const thumbPath = filePath.replace(/(\.[^.]+)$/, "-thumb$1")
      if (existsSync(thumbPath)) {
        await unlink(thumbPath)
      }

      // Update database
      updateProduct(productId, { image_path: null })

      // Log audit event
      logAuditEvent({
        userId: currentUser.id,
        action: "product_image_deleted",
        details: `Removed image for product "${product.name}"`,
        businessId: activeBusinessId,
        ipAddress,
        userAgent,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Product image delete error:", error)
    return NextResponse.json({ error: "Failed to delete image" }, { status: 500 })
  }
}
