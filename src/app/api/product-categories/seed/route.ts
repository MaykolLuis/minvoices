import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductCategories, createProductCategory } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

const defaultCategories = [
  { name: "Services", description: "Labor and service items", sort_order: 1 },
  { name: "Products", description: "Physical goods and parts", sort_order: 2 },
  { name: "Digital", description: "Digital products and downloads", sort_order: 3 },
  { name: "Fees", description: "Shipping, handling, and other fees", sort_order: 4 },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed categories
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if categories already exist
    const existingCategories = getProductCategories(activeBusinessId, true)
    if (existingCategories.length > 0) {
      return NextResponse.json({ 
        message: "Categories already exist for this business",
        categories: existingCategories 
      })
    }

    // Create default categories
    const createdCategories = []
    for (const category of defaultCategories) {
      try {
        const created = createProductCategory({
          name: category.name,
          description: category.description,
          sort_order: category.sort_order,
          business_id: activeBusinessId,
        })
        createdCategories.push(created)
      } catch (error) {
        console.error(`Failed to create category ${category.name}:`, error)
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "product_categories_seeded",
      details: `Seeded ${createdCategories.length} default product categories`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdCategories.length} default categories`,
      categories: createdCategories 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed product categories:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
