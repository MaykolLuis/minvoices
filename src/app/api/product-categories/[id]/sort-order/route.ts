import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductCategoryById, updateProductCategory, getProductCategories } from "@/lib/db"

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can update categories
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const category = getProductCategoryById(id)
    if (!category || category.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 })
    }

    const body = await request.json()
    const { sort_order } = body

    if (typeof sort_order !== "number" || sort_order < 1) {
      return NextResponse.json({ error: "Invalid sort order" }, { status: 400 })
    }

    const oldOrder = category.sort_order
    const newOrder = sort_order

    if (oldOrder === newOrder) {
      return NextResponse.json({ category })
    }

    // Get all categories for this business
    const allCategories = getProductCategories(activeBusinessId, true)

    // Reorder other categories
    if (newOrder < oldOrder) {
      // Moving up: increment sort_order for categories between new and old position
      for (const cat of allCategories) {
        if (cat.id !== id && cat.sort_order >= newOrder && cat.sort_order < oldOrder) {
          updateProductCategory(cat.id, { sort_order: cat.sort_order + 1 })
        }
      }
    } else {
      // Moving down: decrement sort_order for categories between old and new position
      for (const cat of allCategories) {
        if (cat.id !== id && cat.sort_order > oldOrder && cat.sort_order <= newOrder) {
          updateProductCategory(cat.id, { sort_order: cat.sort_order - 1 })
        }
      }
    }

    // Update the target category's sort order
    const updatedCategory = updateProductCategory(id, { sort_order: newOrder })

    return NextResponse.json({ category: updatedCategory })
  } catch (error: any) {
    console.error("Failed to update category sort order:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
