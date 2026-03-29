import { NextResponse } from "next/server"
import { destroySession, clearActiveBusinessCookie } from "@/lib/auth"

export async function POST() {
  try {
    await destroySession()
    await clearActiveBusinessCookie()
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to logout:", error)
    return NextResponse.json({ error: "Failed to logout" }, { status: 500 })
  }
}
