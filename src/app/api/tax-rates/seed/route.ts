import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getTaxRates, createTaxRate } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"

const defaultTaxRates = [
  { name: "No Tax", rate: 0, country: "", description: "No tax applied" },
  { name: "Standard Rate", rate: 20, country: "", description: "Standard tax rate" },
  { name: "Reduced Rate", rate: 10, country: "", description: "Reduced tax rate" },
  { name: "VAT Standard", rate: 21, country: "", description: "VAT standard rate" },
  { name: "VAT Reduced", rate: 12, country: "", description: "VAT reduced rate" },
  { name: "Sales Tax", rate: 8.5, country: "", description: "Sales tax rate" },
  { name: "Service Tax", rate: 15, country: "", description: "Service tax rate" },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed tax rates
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if tax rates already exist
    const existingTaxRates = getTaxRates(false, activeBusinessId)
    if (existingTaxRates.length > 0) {
      return NextResponse.json({ 
        message: "Tax rates already exist for this business",
        taxRates: existingTaxRates 
      })
    }

    // Create default tax rates
    const createdTaxRates = []
    for (const taxRate of defaultTaxRates) {
      try {
        const created = createTaxRate(
          randomUUID(),
          taxRate.name,
          taxRate.rate,
          taxRate.country,
          taxRate.description,
          activeBusinessId
        )
        createdTaxRates.push(created)
      } catch (error) {
        console.error(`Failed to create tax rate ${taxRate.name}:`, error)
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "tax_rates_seeded",
      details: `Seeded ${createdTaxRates.length} default tax rates`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdTaxRates.length} default tax rates`,
      taxRates: createdTaxRates 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed tax rates:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
