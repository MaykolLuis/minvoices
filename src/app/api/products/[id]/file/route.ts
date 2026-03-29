import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById, updateProduct } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { writeFile, unlink, mkdir, readFile } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import { randomUUID } from "crypto"

const ALLOWED_TYPES = [
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
  "application/x-rar-compressed",
  "application/x-7z-compressed",
  "application/epub+zip",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/json",
]

const MAX_FILE_SIZE = 100 * 1024 * 1024 // 100MB
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "digital")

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

    // Only owners and admins can upload digital files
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

    // Only digital products can have files
    if (product.type !== "digital") {
      return NextResponse.json(
        { error: "Only digital products can have downloadable files" },
        { status: 400 }
      )
    }

    const formData = await request.formData()
    const file = formData.get("file") as File | null

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed: PDF, ZIP, RAR, 7Z, EPUB, Office documents, audio, video, images, text files" },
        { status: 400 }
      )
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 100MB" },
        { status: 400 }
      )
    }

    // Delete old file if exists
    if (product.file_path) {
      const oldFilePath = path.join(process.cwd(), "public", product.file_path)
      if (existsSync(oldFilePath)) {
        await unlink(oldFilePath)
      }
    }

    // Ensure upload directory exists
    if (!existsSync(UPLOAD_DIR)) {
      await mkdir(UPLOAD_DIR, { recursive: true })
    }

    // Generate unique filename with original extension
    const originalName = file.name
    const ext = originalName.split(".").pop()?.toLowerCase() || "bin"
    const uniqueId = randomUUID().slice(0, 8)
    const timestamp = Date.now()
    // Sanitize original filename for storage
    const sanitizedName = originalName.replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 50)
    const filename = `${productId}-${timestamp}-${uniqueId}-${sanitizedName}`
    const filePath = path.join(UPLOAD_DIR, filename)
    const publicPath = `/uploads/digital/${filename}`

    // Write file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // Update database
    const updatedProduct = updateProduct(productId, { file_path: publicPath })

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "product_file_uploaded",
      details: `Uploaded digital file "${originalName}" for product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      file_path: publicPath,
      original_name: originalName,
      product: updatedProduct 
    })
  } catch (error) {
    console.error("Product file upload error:", error)
    return NextResponse.json({ error: "Failed to upload file" }, { status: 500 })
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

    // Only owners and admins can delete digital files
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

    if (product.file_path) {
      // Delete file from disk
      const filePath = path.join(process.cwd(), "public", product.file_path)
      if (existsSync(filePath)) {
        await unlink(filePath)
      }

      // Update database
      updateProduct(productId, { file_path: null })

      // Log audit event
      logAuditEvent({
        userId: currentUser.id,
        action: "product_file_deleted",
        details: `Removed digital file for product "${product.name}"`,
        businessId: activeBusinessId,
        ipAddress,
        userAgent,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Product file delete error:", error)
    return NextResponse.json({ error: "Failed to delete file" }, { status: 500 })
  }
}
