import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { writeFile, unlink, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml"]
const MAX_FILE_SIZE = 512 * 1024 // 512KB
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "logos")

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const { businessId } = await params
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const activeBusinessId = await getActiveBusinessId()

    // Check if user has permission (must be owner of the business)
    const membership = db
      .prepare("SELECT role FROM user_businesses WHERE user_id = ? AND business_id = ?")
      .get(currentUser.id, businessId) as { role: string } | undefined

    if (!membership || membership.role !== "owner") {
      return NextResponse.json(
        { error: "You don't have permission to update this business logo" },
        { status: 403 }
      )
    }

    const formData = await request.formData()
    const file = formData.get("logo") as File | null

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed: PNG, JPG, JPEG, WebP, SVG" },
        { status: 400 }
      )
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 512KB" },
        { status: 400 }
      )
    }

    // Get current logo path to delete old file
    const currentBusiness = db
      .prepare("SELECT logo_path FROM businesses WHERE id = ?")
      .get(businessId) as { logo_path: string | null } | undefined

    // Delete old logo if exists
    if (currentBusiness?.logo_path) {
      const oldFilePath = path.join(process.cwd(), "public", currentBusiness.logo_path)
      if (existsSync(oldFilePath)) {
        await unlink(oldFilePath)
      }
    }

    // Ensure upload directory exists
    if (!existsSync(UPLOAD_DIR)) {
      await mkdir(UPLOAD_DIR, { recursive: true })
    }

    // Generate unique filename
    const ext = file.name.split(".").pop() || "png"
    const filename = `${businessId}-${Date.now()}.${ext}`
    const filePath = path.join(UPLOAD_DIR, filename)
    const publicPath = `/uploads/logos/${filename}`

    // Write file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // Update database
    db.prepare("UPDATE businesses SET logo_path = ? WHERE id = ?").run(publicPath, businessId)

    // Get business name for audit log
    const business = db.prepare("SELECT name, logo_path FROM businesses WHERE id = ?").get(businessId) as { name: string; logo_path: string | null } | undefined

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "business_logo_updated",
      details: business ? `Updated business logo for "${business.name}"` : "Updated business logo",
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ logo_path: publicPath })
  } catch (error) {
    console.error("Logo upload error:", error)
    return NextResponse.json({ error: "Failed to upload logo" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const { businessId } = await params
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()

    // Check if user has permission (must be owner of the business)
    const membership = db
      .prepare("SELECT role FROM user_businesses WHERE user_id = ? AND business_id = ?")
      .get(currentUser.id, businessId) as { role: string } | undefined

    if (!membership || membership.role !== "owner") {
      return NextResponse.json(
        { error: "You don't have permission to delete this business logo" },
        { status: 403 }
      )
    }

    // Get current logo path and business name
    const business = db
      .prepare("SELECT logo_path, name FROM businesses WHERE id = ?")
      .get(businessId) as { logo_path: string | null; name: string } | undefined

    if (business?.logo_path) {
      // Delete file from disk
      const filePath = path.join(process.cwd(), "public", business.logo_path)
      if (existsSync(filePath)) {
        await unlink(filePath)
      }

      // Update database
      db.prepare("UPDATE businesses SET logo_path = NULL WHERE id = ?").run(businessId)

      // Log audit event
      logAuditEvent({
        userId: currentUser.id,
        action: "business_logo_deleted",
        details: `Removed business logo for "${business.name}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Logo delete error:", error)
    return NextResponse.json({ error: "Failed to delete logo" }, { status: 500 })
  }
}
