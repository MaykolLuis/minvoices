import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById, getProductPriceHistory } from "@/lib/db"

export async function GET(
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

    const product = getProductById(id)
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const history = getProductPriceHistory(id)
    return NextResponse.json({ history })
  } catch (error: any) {
    console.error("Failed to get product price history:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
