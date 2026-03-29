import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById } from "@/lib/db"
import { getProductAuditLogsPaginated } from "@/lib/audit"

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
    
    // Convert "all" to empty string for the database function
    const normalizedActionFilter = actionFilter === 'all' ? '' : actionFilter
    const normalizedRoleFilter = roleFilter === 'all' ? '' : roleFilter
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const product = getProductById(id)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const result = getProductAuditLogsPaginated(product.name, page, pageSize, search, normalizedActionFilter, normalizedRoleFilter)
    return NextResponse.json(result)
  } catch (error: any) {
    console.error("Failed to get product activity logs:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
