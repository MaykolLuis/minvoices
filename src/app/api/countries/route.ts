import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getCountries, createCountry, getCountryByCode } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    
    // Only owners and admins can view countries
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"
    
    const businessId = await getActiveBusinessId()
    const countries = getCountries(includeInactive, businessId)
    
    return NextResponse.json(countries)
  } catch (error) {
    console.error("Error fetching countries:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    // Only owners and admins can create countries
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { code, name } = body
    
    if (!code?.trim()) {
      return NextResponse.json({ error: "Country code is required" }, { status: 400 })
    }
    
    if (!name?.trim()) {
      return NextResponse.json({ error: "Country name is required" }, { status: 400 })
    }
    
    const businessId = await getActiveBusinessId()
    
    // Check if country with this code already exists for this business
    const existingCountry = getCountryByCode(code.toUpperCase())
    if (existingCountry && existingCountry.business_id === businessId) {
      return NextResponse.json({ error: "Country with this code already exists" }, { status: 409 })
    }
    
    const country = createCountry(code.trim(), name.trim(), businessId)
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: "country_created",
      details: `Created country "${name.trim()}" (${code.toUpperCase()})`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(country, { status: 201 })
  } catch (error) {
    console.error("Error creating country:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
