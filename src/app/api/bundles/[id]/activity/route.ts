import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getBundleById } from "@/lib/db"
import { getBundleAuditLogsPaginated } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id } = await params
    const { searchParams } = new URL(request.url)
    
    const page = parseInt(searchParams.get('page') || '1')
    const pageSize = parseInt(searchParams.get('pageSize') || '10')
    const search = searchParams.get('search') || ''
    const actionFilter = searchParams.get('action') || ''
    const roleFilter = searchParams.get('role') || ''
    
    const normalizedActionFilter = actionFilter === 'all' ? '' : actionFilter
    const normalizedRoleFilter = roleFilter === 'all' ? '' : roleFilter
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const bundle = getBundleById(id)
    if (!bundle) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 })
    }

    if (bundle.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const result = getBundleAuditLogsPaginated(bundle.name, page, pageSize, search, normalizedActionFilter, normalizedRoleFilter)
    return NextResponse.json(result)
  } catch (error: any) {
    console.error("Failed to get bundle activity logs:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
