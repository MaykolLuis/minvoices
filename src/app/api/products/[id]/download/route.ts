import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { readFile } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

export async function GET(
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

    // Check if product exists and belongs to the active business
    const product = getProductById(productId)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }
    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    // Check if product has a file
    if (!product.file_path) {
      return NextResponse.json({ error: "No file available for this product" }, { status: 404 })
    }

    // Get the file path
    const filePath = path.join(process.cwd(), "public", product.file_path)
    
    if (!existsSync(filePath)) {
      return NextResponse.json({ error: "File not found on server" }, { status: 404 })
    }

    // Read the file
    const fileBuffer = await readFile(filePath)
    
    // Extract original filename from the stored path
    const storedFilename = path.basename(product.file_path)
    // The filename format is: productId-timestamp-uniqueId-originalName
    const parts = storedFilename.split("-")
    const originalName = parts.length > 3 ? parts.slice(3).join("-") : storedFilename

    // Determine content type based on file extension
    const ext = path.extname(filePath).toLowerCase()
    const contentTypes: Record<string, string> = {
      ".pdf": "application/pdf",
      ".zip": "application/zip",
      ".rar": "application/x-rar-compressed",
      ".7z": "application/x-7z-compressed",
      ".epub": "application/epub+zip",
      ".xls": "application/vnd.ms-excel",
      ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ".doc": "application/msword",
      ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ".ppt": "application/vnd.ms-powerpoint",
      ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ".mp3": "audio/mpeg",
      ".wav": "audio/wav",
      ".ogg": "audio/ogg",
      ".m4a": "audio/mp4",
      ".mp4": "video/mp4",
      ".webm": "video/webm",
      ".mov": "video/quicktime",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".gif": "image/gif",
      ".webp": "image/webp",
      ".txt": "text/plain",
      ".csv": "text/csv",
      ".json": "application/json",
    }
    const contentType = contentTypes[ext] || "application/octet-stream"

    // Log the download
    logAuditEvent({
      userId: currentUser.id,
      action: "product_file_downloaded",
      details: `Downloaded digital file for product "${product.name}"`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    // Return the file with appropriate headers
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${originalName}"`,
        "Content-Length": fileBuffer.length.toString(),
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
      },
    })
  } catch (error) {
    console.error("Product file download error:", error)
    return NextResponse.json({ error: "Failed to download file" }, { status: 500 })
  }
}
