import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getCurrencies, createCurrency } from "@/lib/db"
import { randomUUID } from "node:crypto"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    
    // Only owners and admins can view currencies
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"
    
    const businessId = await getActiveBusinessId()
    const currencies = getCurrencies(includeInactive, businessId)
    return NextResponse.json(currencies)
  } catch (error) {
    console.error("Error fetching currencies:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    // Only owners and admins can create currencies
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { code, name, symbol, decimalPlaces } = body
    
    if (!code?.trim() || !name?.trim() || !symbol?.trim()) {
      return NextResponse.json({ error: "Code, name, and symbol are required" }, { status: 400 })
    }
    
    const businessId = await getActiveBusinessId()
    
    // Check if currency with this code already exists for this business
    const existingCurrencies = getCurrencies(true, businessId)
    if (existingCurrencies.some(currency => currency.code.toLowerCase() === code.trim().toLowerCase())) {
      return NextResponse.json({ error: "Currency with this code already exists" }, { status: 409 })
    }
    
    const currency = createCurrency(code.trim(), name.trim(), symbol.trim(), decimalPlaces || 2, businessId)
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: "currency_created",
      details: `Created currency "${code.trim()}" (${name.trim()}) with symbol "${symbol.trim()}"`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(currency, { status: 201 })
  } catch (error) {
    console.error("Error creating currency:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
