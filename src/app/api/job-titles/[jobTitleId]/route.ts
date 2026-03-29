import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getJobTitleById, updateJobTitle, deleteJobTitle, archiveJobTitle, restoreJobTitle } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

type RouteContext = {
  params: Promise<{ jobTitleId: string }>
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { jobTitleId } = await context.params
    
    // Only owners and admins can view job titles
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const jobTitle = getJobTitleById(jobTitleId)
    if (!jobTitle) {
      return NextResponse.json({ error: "Job title not found" }, { status: 404 })
    }
    
    // Check if user can access this job title (either global or belongs to their business)
    const businessId = await getActiveBusinessId()
    if (jobTitle.business_id && jobTitle.business_id !== businessId) {
      return NextResponse.json({ error: "Job title not found" }, { status: 404 })
    }
    
    return NextResponse.json(jobTitle)
  } catch (error) {
    console.error("Error fetching job title:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { jobTitleId } = await context.params
    
    // Only owners and admins can update job titles
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const existingJobTitle = getJobTitleById(jobTitleId)
    if (!existingJobTitle) {
      return NextResponse.json({ error: "Job title not found" }, { status: 404 })
    }
    
    // Check if user can access this job title (either global or belongs to their business)
    const businessId = await getActiveBusinessId()
    if (existingJobTitle.business_id && existingJobTitle.business_id !== businessId) {
      return NextResponse.json({ error: "Job title not found" }, { status: 404 })
    }
    
    const body = await request.json()
    const { name, description } = body
    
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }
    
    const jobTitle = updateJobTitle(jobTitleId, name.trim(), description?.trim())
    
    // Log audit event
    const activeBusinessId = await getActiveBusinessId()
    logAuditEvent({
      userId: user.id,
      action: "profession_updated",
      details: `Updated profession "${name.trim()}"${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(jobTitle)
  } catch (error: unknown) {
    console.error("Error updating job title:", error)
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A job title with this name already exists" }, { status: 409 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { jobTitleId } = await context.params
    
    // Only owners and admins can archive/restore job titles
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const existingJobTitle = getJobTitleById(jobTitleId)
    if (!existingJobTitle) {
      return NextResponse.json({ error: "Job title not found" }, { status: 404 })
    }
    
    // Check if user can access this job title (either global or belongs to their business)
    const businessId = await getActiveBusinessId()
    if (existingJobTitle.business_id && existingJobTitle.business_id !== businessId) {
      return NextResponse.json({ error: "Job title not found" }, { status: 404 })
    }
    
    // Check if this is a soft delete (archive), restore, or hard delete
    const url = new URL(request.url)
    const hardDelete = url.searchParams.get("hard") === "true"
    
    if (hardDelete) {
      // Only owners can hard delete
      if (user.role !== "owner") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
      deleteJobTitle(jobTitleId)
      
      // Log audit event
      logAuditEvent({
        userId: user.id,
        action: "profession_deleted",
        details: `Deleted profession "${existingJobTitle.name}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    } else if (existingJobTitle.archived_at) {
      // If already archived, restore it
      restoreJobTitle(jobTitleId)
      
      // Log audit event
      logAuditEvent({
        userId: user.id,
        action: "profession_restored",
        details: `Restored profession "${existingJobTitle.name}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    } else {
      // If not archived, archive it
      archiveJobTitle(jobTitleId)
      
      // Log audit event
      logAuditEvent({
        userId: user.id,
        action: "profession_archived",
        details: `Archived profession "${existingJobTitle.name}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    }
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error archiving/restoring job title:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
