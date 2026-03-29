import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getCountries, createCountry, setDefaultCountry } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

const defaultCountries = [
  { code: "CZ", name: "Czech Republic" },
  { code: "SK", name: "Slovakia" },
  { code: "PL", name: "Poland" },
  { code: "DE", name: "Germany" },
  { code: "AT", name: "Austria" },
  { code: "HU", name: "Hungary" },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed countries
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if countries already exist
    const existingCountries = getCountries(false, activeBusinessId)
    if (existingCountries.length > 0) {
      return NextResponse.json({ 
        message: "Countries already exist for this business",
        countries: existingCountries 
      })
    }

    // Create default countries
    const createdCountries = []
    for (const country of defaultCountries) {
      try {
        const created = createCountry(
          country.code,
          country.name,
          activeBusinessId
        )
        createdCountries.push(created)
      } catch (error) {
        console.error(`Failed to create country ${country.name}:`, error)
      }
    }

    // Set CZ as the default country
    try {
      setDefaultCountry("CZ", activeBusinessId)
    } catch (error) {
      console.error("Failed to set CZ as default country:", error)
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "countries_seeded",
      details: `Seeded ${createdCountries.length} default countries`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdCountries.length} default countries`,
      countries: createdCountries 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed countries:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
