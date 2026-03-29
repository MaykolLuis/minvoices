import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const period = request.nextUrl.searchParams.get("period") || "30d"

    // Compute date cutoff (parameterized)
    let dateCutoff: string | null = null
    const now = new Date()
    if (period === "7d") {
      dateCutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    } else if (period === "30d") {
      dateCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    } else if (period === "this_month") {
      dateCutoff = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
    } else if (period === "this_year") {
      dateCutoff = `${now.getFullYear()}-01-01`
    }
    // "all_time" → dateCutoff stays null

    const dateClause = dateCutoff ? "AND m.created_at >= ?" : ""
    const params: (string)[] = dateCutoff ? [businessId, dateCutoff] : [businessId]

    const bestSellingProducts = db.prepare(`
      SELECT
        p.id, p.name, p.sku,
        COALESCE(pi.thumbnail_path, p.image_path) as thumbnail_path,
        COALESCE(SUM(m.quantity), 0) as qty_sold,
        COUNT(DISTINCT m.id) as sale_count
      FROM inventory_movements m
      JOIN products p ON p.id = m.product_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      WHERE m.business_id = ?
        AND m.movement_type = 'decrease'
        ${dateClause}
      GROUP BY m.product_id
      ORDER BY qty_sold DESC
      LIMIT 8
    `).all(...params) as {
      id: string; name: string; sku: string | null
      thumbnail_path: string | null; qty_sold: number; sale_count: number
    }[]

    return NextResponse.json({ bestSellingProducts })
  } catch (error: any) {
    console.error("Best products error:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
