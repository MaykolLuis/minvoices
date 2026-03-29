import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getJobTitles, createJobTitle } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    
    // Only owners and admins can view job titles
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const { searchParams } = new URL(request.url)
    const includeArchived = searchParams.get("includeArchived") === "true"
    
    const businessId = await getActiveBusinessId()
    const jobTitles = getJobTitles(includeArchived, businessId)
    
    // Add user counts to each job title
    const jobTitlesWithCounts = jobTitles.map(jobTitle => {
      const userCount = db.prepare(
        "SELECT COUNT(*) as count FROM users WHERE job_title_id = ? AND suspended_at IS NULL"
      ).get(jobTitle.id) as { count: number }
      
      return {
        ...jobTitle,
        userCount: userCount.count
      }
    })
    
    return NextResponse.json(jobTitlesWithCounts)
  } catch (error) {
    console.error("Error fetching job titles:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    // Only owners and admins can create job titles
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name, description } = body
    
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    
    const id = randomUUID()
    const businessId = await getActiveBusinessId()
    const jobTitle = createJobTitle(id, name.trim(), description?.trim(), businessId)
    
    // Log audit event
    logAuditEvent({
      userId: user.id,
      action: "profession_created",
      details: `Created profession "${name.trim()}"${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(jobTitle, { status: 201 })
  } catch (error: unknown) {
    console.error("Error creating job title:", error)
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A job title with this name already exists" }, { status: 409 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
