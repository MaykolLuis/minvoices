import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { 
  getProductById, 
  getProductImages, 
  createProductImage,
  deleteAllProductImages,
  type ProductImage
} from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { writeFile, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import sharp from "sharp"

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const THUMBNAIL_SIZE = 200

function getUploadDir(businessId: string, productId: string): string {
  return path.join(process.cwd(), "public", "uploads", "products", businessId, productId)
}

function getThumbDir(businessId: string, productId: string): string {
  return path.join(process.cwd(), "public", "uploads", "products", businessId, productId, "thumbs")
}

// GET - List all images for a product
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await params
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const product = getProductById(productId)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }
    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const images = getProductImages(productId)
    return NextResponse.json({ images })
  } catch (error) {
    console.error("Get product images error:", error)
    return NextResponse.json({ error: "Failed to get images" }, { status: 500 })
  }
}

// POST - Upload one or multiple images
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

    const product = getProductById(productId)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }
    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const formData = await request.formData()
    const files = formData.getAll("images") as File[]
    const setAsCover = formData.get("setAsCover") === "true"

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 })
    }

    // Validate all files first
    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: `Invalid file type for ${file.name}. Allowed: PNG, JPG, JPEG, WebP` },
          { status: 400 }
        )
      }
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File ${file.name} too large. Maximum size is 5MB` },
          { status: 400 }
        )
      }
    }

    // Use product's business_id for consistent folder structure
    const businessId = product.business_id
    
    // Ensure upload directories exist
    const uploadDir = getUploadDir(businessId, productId)
    const thumbDir = getThumbDir(businessId, productId)
    
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }
    if (!existsSync(thumbDir)) {
      await mkdir(thumbDir, { recursive: true })
    }

    const uploadedImages: ProductImage[] = []
    const existingImages = getProductImages(productId)
    const isFirstImage = existingImages.length === 0

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
      const timestamp = Date.now()
      const uniqueId = Math.random().toString(36).substring(2, 8)
      const filename = `${timestamp}-${uniqueId}.${ext}`
      const thumbFilename = `${timestamp}-${uniqueId}.${ext}`
      
      const filePath = path.join(uploadDir, filename)
      const thumbPath = path.join(thumbDir, thumbFilename)
      const publicPath = `/uploads/products/${businessId}/${productId}/${filename}`
      const publicThumbPath = `/uploads/products/${businessId}/${productId}/thumbs/${thumbFilename}`

      // Write original file
      const bytes = await file.arrayBuffer()
      const buffer = Buffer.from(bytes)
      await writeFile(filePath, buffer)

      // Create thumbnail
      try {
        await sharp(buffer)
          .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, {
            fit: "cover",
            position: "center"
          })
          .toFile(thumbPath)
      } catch (sharpError) {
        console.error("Thumbnail creation error:", sharpError)
        // Continue without thumbnail - use original as fallback
      }

      // Determine if this should be cover
      const shouldBeCover = (isFirstImage && i === 0) || (setAsCover && i === 0)

      // Create database record
      const image = createProductImage({
        productId,
        businessId,
        imagePath: publicPath,
        thumbnailPath: existsSync(thumbPath) ? publicThumbPath : publicPath,
        isCover: shouldBeCover
      })

      uploadedImages.push(image)
    }

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "product_images_uploaded",
      details: `Uploaded ${uploadedImages.length} image(s) for product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      images: uploadedImages,
      count: uploadedImages.length
    })
  } catch (error) {
    console.error("Product images upload error:", error)
    return NextResponse.json({ error: "Failed to upload images" }, { status: 500 })
  }
}
