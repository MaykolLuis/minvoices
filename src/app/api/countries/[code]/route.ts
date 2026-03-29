import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getCountryByCode, updateCountry, toggleCountry, deleteCountry } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

type RouteContext = {
  params: Promise<{ code: string }>
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { code } = await context.params
    
    // Only owners and admins can view countries
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const country = getCountryByCode(code)
    
    if (!country) {
      return NextResponse.json({ error: "Country not found" }, { status: 404 })
    }
    
    return NextResponse.json(country)
  } catch (error) {
    console.error("Error fetching country:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { code } = await context.params
    
    // Only owners and admins can update countries
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const body = await request.json()
    const { name } = body
    
    if (!name?.trim()) {
      return NextResponse.json({ error: "Country name is required" }, { status: 400 })
    }
    
    const existingCountry = getCountryByCode(code)
    if (!existingCountry) {
      return NextResponse.json({ error: "Country not found" }, { status: 404 })
    }
    
    const country = updateCountry(code, name.trim())
    
    const businessId = await getActiveBusinessId()
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: "country_updated",
      details: `Updated country "${name.trim()}" (${code})`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(country)
  } catch (error) {
    console.error("Error updating country:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { code } = await context.params
    
    // Only owners and admins can toggle countries
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const existingCountry = getCountryByCode(code)
    if (!existingCountry) {
      return NextResponse.json({ error: "Country not found" }, { status: 404 })
    }
    
    const country = toggleCountry(code)
    
    const businessId = await getActiveBusinessId()
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: existingCountry.is_active ? "country_deactivated" : "country_activated",
      details: `${existingCountry.is_active ? "Deactivated" : "Activated"} country "${existingCountry.name}" (${code})`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json(country)
  } catch (error) {
    console.error("Error toggling country:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { code } = await context.params
    
    // Only owners and admins can delete countries
    if (user.role === "employee") {
      return NextResponse.json({ error: "Only owners and admins can delete countries" }, { status: 403 })
    }
    
    const existingCountry = getCountryByCode(code)
    if (!existingCountry) {
      return NextResponse.json({ error: "Country not found" }, { status: 404 })
    }
    
    deleteCountry(code)
    
    const businessId = await getActiveBusinessId()
    
    // Log the audit event
    logAuditEvent({
      userId: user.id,
      action: "country_deleted",
      details: `Deleted country "${existingCountry.name}" (${code})`,
      businessId,
      ipAddress,
      userAgent,
    })
    
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting country:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
