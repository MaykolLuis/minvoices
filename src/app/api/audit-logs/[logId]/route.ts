import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ logId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const resolvedParams = await params
    const logId = resolvedParams.logId

    if (!logId) {
      return NextResponse.json({ error: "Log ID is required" }, { status: 400 })
    }

    // Only owners can delete audit logs
    if (currentUser.role !== "owner") {
      return NextResponse.json({ error: "Only owners can delete audit logs" }, { status: 403 })
    }

    // Check if log exists
    const log = db.prepare("SELECT * FROM audit_logs WHERE id = ?").get(logId) as any
    if (!log) {
      return NextResponse.json({ error: "Log not found" }, { status: 404 })
    }

    // Delete the log
    db.prepare("DELETE FROM audit_logs WHERE id = ?").run(logId)

    // Log the deletion
    logAuditEvent({
      userId: currentUser.id,
      action: "audit_log_deleted",
      details: `Deleted audit log entry`,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to delete audit log:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
