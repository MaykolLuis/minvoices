import { NextRequest, NextResponse } from "next/server"
import { getRecentAuditLogs } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const resolvedParams = await params
    const { searchParams } = new URL(request.url)
    const userId = resolvedParams.userId
    const limit = parseInt(searchParams.get('limit') || '5')
    
    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }
    
    const logs = getRecentAuditLogs(limit, userId)
    return NextResponse.json(logs)
  } catch (error) {
    console.error("Failed to fetch recent logs:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
