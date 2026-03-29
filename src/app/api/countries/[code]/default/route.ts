import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getCountryByCode, setDefaultCountry } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

type RouteContext = {
  params: Promise<{ code: string }>
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { code } = await context.params
    
    // Only owners and admins can set default country
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const existingCountry = getCountryByCode(code)
    if (!existingCountry) {
      return NextResponse.json({ error: "Country not found" }, { status: 404 })
    }
    
    const businessId = await getActiveBusinessId()
    const country = setDefaultCountry(code, businessId || undefined)
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: "country_set_default",
      details: `Set "${existingCountry.name}" (${code}) as default country`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(country)
  } catch (error) {
    console.error("Error setting default country:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
