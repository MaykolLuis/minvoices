import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"
import { writeFile, unlink, mkdir } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml"]
const MAX_FILE_SIZE = 512 * 1024 // 512KB
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "signatures")

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const formData = await request.formData()
    const file = formData.get("signature") as File | null

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed: PNG, JPG, JPEG, WebP, SVG" },
        { status: 400 }
      )
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 512KB" },
        { status: 400 }
      )
    }

    // Get current signature path to delete old file
    const currentSettings = db
      .prepare("SELECT signature_path FROM invoice_settings WHERE business_id = ?")
      .get(businessId) as { signature_path: string | null } | undefined

    if (currentSettings?.signature_path) {
      const oldFilePath = path.join(process.cwd(), "public", currentSettings.signature_path)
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
    const publicPath = `/uploads/signatures/${filename}`

    // Write file
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // Update database
    db.prepare("UPDATE invoice_settings SET signature_path = ?, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?").run(publicPath, businessId)

    return NextResponse.json({ signature_path: publicPath })
  } catch (error) {
    console.error("Signature upload error:", error)
    return NextResponse.json({ error: "Failed to upload signature" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const currentSettings = db
      .prepare("SELECT signature_path FROM invoice_settings WHERE business_id = ?")
      .get(businessId) as { signature_path: string | null } | undefined

    if (currentSettings?.signature_path) {
      const filePath = path.join(process.cwd(), "public", currentSettings.signature_path)
      if (existsSync(filePath)) {
        await unlink(filePath)
      }

      db.prepare("UPDATE invoice_settings SET signature_path = NULL, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?").run(businessId)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Signature delete error:", error)
    return NextResponse.json({ error: "Failed to delete signature" }, { status: 500 })
  }
}
