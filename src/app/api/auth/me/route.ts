import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    return NextResponse.json(user)
  } catch (error) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
}
