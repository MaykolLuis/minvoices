import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import {
  getNotificationSettings,
  updateNotificationSettings,
  getUserLowStockPref,
  setUserLowStockPref,
} from "@/lib/db"

// GET — fetch business notification settings + user's low_stock_in_app pref
export async function GET() {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const settings = getNotificationSettings(businessId)
    const userLowStockEnabled = getUserLowStockPref(user.id, businessId)

    return NextResponse.json({
      low_stock_enabled: !!settings.low_stock_enabled,
      low_stock_frequency: settings.low_stock_frequency,
      low_stock_min_role: settings.low_stock_min_role,
      user_low_stock_in_app: userLowStockEnabled,
    })
  } catch (error) {
    console.error("Failed to fetch notification settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// PUT — update business notification settings and/or user pref
export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const body = await request.json()

    // Business-level settings (owner/admin only)
    if (
      body.low_stock_enabled !== undefined ||
      body.low_stock_frequency !== undefined ||
      body.low_stock_min_role !== undefined
    ) {
      const userBiz = user.businesses?.find((b: any) => b.id === businessId)
      const role = userBiz?.role || user.role
      if (role !== "owner" && role !== "admin") {
        return NextResponse.json({ error: "Only owner or admin can change business notification settings" }, { status: 403 })
      }

      updateNotificationSettings(businessId, {
        low_stock_enabled: body.low_stock_enabled,
        low_stock_frequency: body.low_stock_frequency,
        low_stock_min_role: body.low_stock_min_role,
      })
    }

    // User-level pref
    if (body.user_low_stock_in_app !== undefined) {
      setUserLowStockPref(user.id, businessId, !!body.user_low_stock_in_app)
    }

    // Return updated state
    const settings = getNotificationSettings(businessId)
    const userLowStockEnabled = getUserLowStockPref(user.id, businessId)

    return NextResponse.json({
      low_stock_enabled: !!settings.low_stock_enabled,
      low_stock_frequency: settings.low_stock_frequency,
      low_stock_min_role: settings.low_stock_min_role,
      user_low_stock_in_app: userLowStockEnabled,
    })
  } catch (error) {
    console.error("Failed to update notification settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
