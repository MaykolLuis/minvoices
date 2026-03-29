import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getTaxRates, createTaxRate } from "@/lib/db"
import { randomUUID } from "node:crypto"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    
    // Only owners and admins can view tax rates
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"
    
    const businessId = await getActiveBusinessId()
    const taxRates = getTaxRates(includeInactive, businessId)
    
    return NextResponse.json(taxRates)
  } catch (error) {
    console.error("Error fetching tax rates:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    // Only owners and admins can create tax rates
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name, rate, country, description } = body
    
    if (!name?.trim() || rate === undefined || rate === null) {
      return NextResponse.json({ error: "Name and rate are required" }, { status: 400 })
    }
    
    if (typeof rate !== "number" || rate < 0 || rate > 100) {
      return NextResponse.json({ error: "Rate must be a number between 0 and 100" }, { status: 400 })
    }
    
    const businessId = await getActiveBusinessId()
    const id = randomUUID()
    const taxRate = createTaxRate(id, name.trim(), rate, country?.trim() || "CZ", description?.trim() || null, businessId)
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: "tax_rate_created",
      details: `Created tax rate "${name.trim()}" at ${rate}%${description?.trim() ? ` - ${description.trim()}` : ""}`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(taxRate, { status: 201 })
  } catch (error) {
    console.error("Error creating tax rate:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
