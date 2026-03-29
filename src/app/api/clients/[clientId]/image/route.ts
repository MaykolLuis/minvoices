import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getClientById, updateClient } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { writeFile, unlink, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import sharp from "sharp"

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "clients")
const THUMBNAIL_DIR = path.join(UPLOAD_DIR, "thumbnails")
const THUMBNAIL_SIZE = 80

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const { clientId } = await params
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const activeBusinessId = await getActiveBusinessId()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can upload client images
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if client exists and belongs to the active business
    const client = getClientById(clientId)
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }
    if (client.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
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
    if (client.image_path) {
      const oldFilePath = path.join(process.cwd(), "public", client.image_path)
      if (existsSync(oldFilePath)) {
        await unlink(oldFilePath)
      }
    }
    if (client.thumbnail_path) {
      const oldThumbPath = path.join(process.cwd(), "public", client.thumbnail_path)
      if (existsSync(oldThumbPath)) {
        await unlink(oldThumbPath)
      }
    }

    // Ensure upload directories exist
    if (!existsSync(UPLOAD_DIR)) {
      await mkdir(UPLOAD_DIR, { recursive: true })
    }
    if (!existsSync(THUMBNAIL_DIR)) {
      await mkdir(THUMBNAIL_DIR, { recursive: true })
    }

    // Generate unique filename
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
    const timestamp = Date.now()
    const filename = `${clientId}-${timestamp}.${ext}`
    const thumbFilename = `${clientId}-${timestamp}-thumb.${ext}`
    const filePath = path.join(UPLOAD_DIR, filename)
    const thumbPath = path.join(THUMBNAIL_DIR, thumbFilename)
    const publicPath = `/uploads/clients/${filename}`
    const publicThumbPath = `/uploads/clients/thumbnails/${thumbFilename}`

    // Write original file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // Create thumbnail using sharp
    let thumbnailCreated = false
    try {
      await sharp(buffer)
        .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, {
          fit: "cover",
          position: "center"
        })
        .toFile(thumbPath)
      thumbnailCreated = true
    } catch (sharpError) {
      console.error("Thumbnail creation error:", sharpError)
      // Continue without thumbnail if sharp fails
    }

    // Update database
    const updatedClient = updateClient(clientId, { 
      image_path: publicPath,
      thumbnail_path: thumbnailCreated ? publicThumbPath : null
    })

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "client_image_updated",
      details: `Updated profile image for client "${client.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      image_path: publicPath,
      thumbnail_path: thumbnailCreated ? publicThumbPath : null,
      client: updatedClient 
    })
  } catch (error) {
    console.error("Client image upload error:", error)
    return NextResponse.json({ error: "Failed to upload image" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const { clientId } = await params
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const activeBusinessId = await getActiveBusinessId()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can delete client images
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if client exists and belongs to the active business
    const client = getClientById(clientId)
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }
    if (client.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    // Delete image file
    if (client.image_path) {
      const filePath = path.join(process.cwd(), "public", client.image_path)
      if (existsSync(filePath)) {
        await unlink(filePath)
      }
    }

    // Delete thumbnail file
    if (client.thumbnail_path) {
      const thumbPath = path.join(process.cwd(), "public", client.thumbnail_path)
      if (existsSync(thumbPath)) {
        await unlink(thumbPath)
      }
    }

    // Update database
    updateClient(clientId, { image_path: null, thumbnail_path: null })

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "client_image_deleted",
      details: `Removed profile image for client "${client.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Client image delete error:", error)
    return NextResponse.json({ error: "Failed to delete image" }, { status: 500 })
  }
}
