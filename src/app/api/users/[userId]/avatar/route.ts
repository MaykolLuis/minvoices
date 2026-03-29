import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { writeFile, unlink, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import sharp from "sharp"

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "users")
const THUMBNAIL_DIR = path.join(UPLOAD_DIR, "thumbnails")
const THUMBNAIL_SIZE = 80

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const activeBusinessId = await getActiveBusinessId()
    const businessId = activeBusinessId || (currentUser.businesses.length > 0 ? currentUser.businesses[0].id : null)

    // Permission: owner can change anyone, admin can change employees, users can change themselves
    const targetUser = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const isSelf = currentUser.id === userId
    const canEdit =
      isSelf ||
      currentUser.role === "owner" ||
      (currentUser.role === "admin" && targetUser.role === "employee")

    if (!canEdit) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const formData = await request.formData()
    const file = formData.get("image") as File | null

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed: PNG, JPG, JPEG, WebP" },
        { status: 400 }
      )
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 5MB" },
        { status: 400 }
      )
    }

    // Delete old images if they exist
    if (targetUser.profile_image) {
      const oldFilePath = path.join(process.cwd(), "public", targetUser.profile_image)
      if (existsSync(oldFilePath)) {
        await unlink(oldFilePath)
      }
    }
    if (targetUser.thumbnail_path) {
      const oldThumbPath = path.join(process.cwd(), "public", targetUser.thumbnail_path)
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
    const filename = `${userId}-${timestamp}.${ext}`
    const thumbFilename = `${userId}-${timestamp}-thumb.${ext}`
    const filePath = path.join(UPLOAD_DIR, filename)
    const thumbPath = path.join(THUMBNAIL_DIR, thumbFilename)
    const publicPath = `/uploads/users/${filename}`
    const publicThumbPath = `/uploads/users/thumbnails/${thumbFilename}`

    // Write original file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // Create thumbnail
    let thumbnailCreated = false
    try {
      await sharp(buffer)
        .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, {
          fit: "cover",
          position: "center",
        })
        .toFile(thumbPath)
      thumbnailCreated = true
    } catch (sharpError) {
      console.error("Thumbnail creation error:", sharpError)
    }

    // Update database
    db.prepare(
      "UPDATE users SET profile_image = ?, thumbnail_path = ? WHERE id = ?"
    ).run(publicPath, thumbnailCreated ? publicThumbPath : null, userId)

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "user_updated",
      details: `Updated profile avatar for "${targetUser.name}"`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({
      profile_image: publicPath,
      thumbnail_path: thumbnailCreated ? publicThumbPath : null,
    })
  } catch (error) {
    console.error("User avatar upload error:", error)
    return NextResponse.json({ error: "Failed to upload avatar" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const activeBusinessId = await getActiveBusinessId()
    const businessId = activeBusinessId || (currentUser.businesses.length > 0 ? currentUser.businesses[0].id : null)

    const targetUser = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const isSelf = currentUser.id === userId
    const canEdit =
      isSelf ||
      currentUser.role === "owner" ||
      (currentUser.role === "admin" && targetUser.role === "employee")

    if (!canEdit) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Delete image files
    if (targetUser.profile_image) {
      const filePath = path.join(process.cwd(), "public", targetUser.profile_image)
      if (existsSync(filePath)) {
        await unlink(filePath)
      }
    }
    if (targetUser.thumbnail_path) {
      const thumbPath = path.join(process.cwd(), "public", targetUser.thumbnail_path)
      if (existsSync(thumbPath)) {
        await unlink(thumbPath)
      }
    }

    // Update database
    db.prepare(
      "UPDATE users SET profile_image = NULL, thumbnail_path = NULL WHERE id = ?"
    ).run(userId)

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "user_updated",
      details: `Removed profile avatar for "${targetUser.name}"`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("User avatar delete error:", error)
    return NextResponse.json({ error: "Failed to delete avatar" }, { status: 500 })
  }
}
