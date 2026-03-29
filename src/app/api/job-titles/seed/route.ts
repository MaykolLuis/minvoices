import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getJobTitles, createJobTitle } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"

const defaultJobTitles = [
  { name: "App Owner", description: "Primary owner and administrator of the application" },
  { name: "Accountant", description: "Handles accounting tasks and invoice processing" },
  { name: "Administrative Assistant", description: "Provides administrative support and office management" },
  { name: "Finance Manager", description: "Manages financial operations and reporting" },
  { name: "Invoice Clerk", description: "Processes and manages invoice documentation" },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed job titles
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if job titles already exist
    const existingJobTitles = getJobTitles(false, activeBusinessId)
    if (existingJobTitles.length > 0) {
      return NextResponse.json({ 
        message: "Job titles already exist for this business",
        jobTitles: existingJobTitles 
      })
    }

    // Create default job titles
    const createdJobTitles = []
    for (const jobTitle of defaultJobTitles) {
      try {
        const created = createJobTitle(
          randomUUID(),
          jobTitle.name,
          jobTitle.description,
          activeBusinessId
        )
        createdJobTitles.push(created)
      } catch (error) {
        console.error(`Failed to create job title ${jobTitle.name}:`, error)
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "job_titles_seeded",
      details: `Seeded ${createdJobTitles.length} default job titles`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdJobTitles.length} default job titles`,
      jobTitles: createdJobTitles 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed job titles:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
