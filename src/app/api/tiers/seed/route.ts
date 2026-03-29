import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getTiers, createTier } from "@/lib/db"

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed tiers
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if tiers already exist
    const existingTiers = getTiers(activeBusinessId)
    if (existingTiers.length > 0) {
      return NextResponse.json({ 
        message: "Tiers already exist", 
        tiers: existingTiers 
      })
    }

    // Create default tiers
    const defaultTiers = [
      { name: "Standard", discount_percentage: null, description: "Standard pricing with no discounts", sort_order: 1, is_default: true },
      { name: "Silver", discount_percentage: -5, description: "Silver tier with 5% discount", sort_order: 2, is_default: false },
      { name: "Gold", discount_percentage: -10, description: "Gold tier with 10% discount", sort_order: 3, is_default: false },
      { name: "Wholesale", discount_percentage: -15, description: "Wholesale tier with 15% discount", sort_order: 4, is_default: false },
      { name: "Custom", discount_percentage: null, description: "Custom price list", sort_order: 5, is_default: false },
    ]

    const createdTiers = []
    for (const tierData of defaultTiers) {
      const tier = createTier({
        ...tierData,
        business_id: activeBusinessId,
      })
      createdTiers.push(tier)
    }

    return NextResponse.json({ 
      message: "Default tiers created successfully", 
      tiers: createdTiers 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed tiers:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
