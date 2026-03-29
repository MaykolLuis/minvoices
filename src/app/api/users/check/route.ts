import { NextResponse } from "next/server"

import { findUserByEmail } from "@/lib/auth"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const email = searchParams.get("email")?.trim().toLowerCase()
  if (!email) {
    return NextResponse.json({ exists: false }, { status: 400 })
  }

  const user = findUserByEmail(email)
  return NextResponse.json({
    exists: Boolean(user),
    user: user
      ? {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        }
      : null,
  })
}
