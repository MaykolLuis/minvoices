import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import {
  getClientTagById,
  updateClientTag,
  deleteClientTag,
  archiveClientTag,
  restoreClientTag,
} from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

type RouteContext = {
  params: Promise<{ tagId: string }>
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { tagId } = await context.params

    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const tag = getClientTagById(tagId)
    if (!tag) {
      return NextResponse.json({ error: "Client tag not found" }, { status: 404 })
    }

    const businessId = await getActiveBusinessId()
    if (tag.business_id && tag.business_id !== businessId) {
      return NextResponse.json({ error: "Client tag not found" }, { status: 404 })
    }

    return NextResponse.json(tag)
  } catch (error) {
    console.error("Error fetching client tag:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { tagId } = await context.params

    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingTag = getClientTagById(tagId)
    if (!existingTag) {
      return NextResponse.json({ error: "Client tag not found" }, { status: 404 })
    }

    const businessId = await getActiveBusinessId()
    if (existingTag.business_id && existingTag.business_id !== businessId) {
      return NextResponse.json({ error: "Client tag not found" }, { status: 404 })
    }

    const body = await request.json()
    const { name, description, color } = body

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    const tag = updateClientTag(tagId, name.trim(), description?.trim(), color)

    logAuditEvent({
      userId: user.id,
      action: "client_tag_updated",
      details: `Updated client tag "${name.trim()}"${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json(tag)
  } catch (error: unknown) {
    console.error("Error updating client tag:", error)
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A client tag with this name already exists" }, { status: 409 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { tagId } = await context.params

    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingTag = getClientTagById(tagId)
    if (!existingTag) {
      return NextResponse.json({ error: "Client tag not found" }, { status: 404 })
    }

    const businessId = await getActiveBusinessId()
    if (existingTag.business_id && existingTag.business_id !== businessId) {
      return NextResponse.json({ error: "Client tag not found" }, { status: 404 })
    }

    const url = new URL(request.url)
    const hardDelete = url.searchParams.get("hard") === "true"

    if (hardDelete) {
      if (user.role !== "owner") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
      deleteClientTag(tagId)
      logAuditEvent({
        userId: user.id,
        action: "client_tag_deleted",
        details: `Deleted client tag "${existingTag.name}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    } else if (existingTag.archived_at) {
      restoreClientTag(tagId)
      logAuditEvent({
        userId: user.id,
        action: "client_tag_restored",
        details: `Restored client tag "${existingTag.name}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    } else {
      archiveClientTag(tagId)
      logAuditEvent({
        userId: user.id,
        action: "client_tag_archived",
        details: `Archived client tag "${existingTag.name}"`,
        businessId,
        ipAddress,
        userAgent,
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error archiving/restoring client tag:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
