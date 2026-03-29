import { NextResponse } from "next/server"
import fs from "node:fs"
import path from "node:path"

import { db } from "@/lib/db"

export async function GET() {
  const dataDir = path.join(process.cwd(), "data")
  const dbPath = path.join(dataDir, "minvoices.db")

  if (!fs.existsSync(dbPath)) {
    return NextResponse.json(
      { error: "Database file not found. Launch Minvoices once to create it." },
      { status: 404 },
    )
  }

  const tempPath = path.join(dataDir, `backup-temp-${Date.now()}.db`)

  try {
    await db.backup(tempPath)
    const fileBuffer = fs.readFileSync(tempPath)
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
    return new Response(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": fileBuffer.length.toString(),
        "Content-Disposition": `attachment; filename="minvoices-backup-${timestamp}.db"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Failed to create backup", error)
    return NextResponse.json(
      { error: "Unable to create backup. Check server logs." },
      { status: 500 },
    )
  } finally {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath)
    }
  }
}
