import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getClientTags, createClientTag, db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()

    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const includeArchived = searchParams.get("includeArchived") === "true"

    const businessId = await getActiveBusinessId()
    const tags = getClientTags(includeArchived, businessId)
    const tagsWithCounts = tags.map((tag) => {
      const clientCount = db.prepare(
        "SELECT COUNT(*) as count FROM client_tag_links WHERE tag_id = ?"
      ).get(tag.id) as { count: number }
      return { ...tag, clientCount: clientCount.count }
    })

    return NextResponse.json({ tags: tagsWithCounts })
  } catch (error) {
    console.error("Error fetching client tags:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()

    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { name, description, color } = body

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 })
    }

    const id = randomUUID()
    const businessId = await getActiveBusinessId()
    const tag = createClientTag(id, name.trim(), description?.trim(), color || '#6b7280', businessId)

    logAuditEvent({
      userId: user.id,
      action: "client_tag_created",
      details: `Created client tag "${name.trim()}"${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json(tag, { status: 201 })
  } catch (error: unknown) {
    console.error("Error creating client tag:", error)
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A client tag with this name already exists" }, { status: 409 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
