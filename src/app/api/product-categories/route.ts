import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductCategories, createProductCategory, db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"
    const includeCounts = searchParams.get("includeCounts") === "true"

    const categories = getProductCategories(activeBusinessId, includeInactive)

    if (includeCounts) {
      const countRows = db.prepare(
        `SELECT category_id, COUNT(*) as count FROM products WHERE business_id = ? AND is_active = 1 AND category_id IS NOT NULL GROUP BY category_id`
      ).all(activeBusinessId) as { category_id: string; count: number }[]
      const countMap = new Map(countRows.map(r => [r.category_id, r.count]))
      const categoriesWithCounts = categories.map(c => ({ ...c, productCount: countMap.get(c.id) || 0 }))
      return NextResponse.json({ categories: categoriesWithCounts })
    }

    return NextResponse.json({ categories })
  } catch (error: any) {
    console.error("Failed to get product categories:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can create categories
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { name, description, parent_id, sort_order } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 })
    }

    const category = createProductCategory({
      name: name.trim(),
      description: description?.trim() || null,
      parent_id: parent_id || null,
      sort_order: sort_order || 0,
      business_id: activeBusinessId,
    })

    logAuditEvent({
      userId: currentUser.id,
      action: "product_category_created",
      details: `Created product category: ${category.name}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ category }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to create product category:", error)
    if (error.message?.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "A category with this name already exists" }, { status: 400 })
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
