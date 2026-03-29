import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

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

    const businessId = await getActiveBusinessId()

    // Get all clients with this tag in the current business
    const clients = db
      .prepare(
        `SELECT c.id, c.name, c.email, c.company_name
         FROM clients c
         INNER JOIN client_tag_links ctl ON c.id = ctl.client_id
         INNER JOIN client_tags ct ON ctl.tag_id = ct.id
         WHERE ctl.tag_id = ? 
           AND c.business_id = ?
           AND c.archived_at IS NULL
         ORDER BY c.name`
      )
      .all(tagId, businessId) as {
      id: string
      name: string
      email: string | null
      company_name: string | null
    }[]

    return NextResponse.json(clients)
  } catch (error) {
    console.error("Error fetching clients for tag:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
