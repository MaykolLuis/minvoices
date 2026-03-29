"use server"

import { redirect } from "next/navigation"

import {
  authenticateUser,
  createSession,
  createUser,
  logout,
  getUserBusinessCount,
} from "@/lib/auth"

export type AuthActionState = {
  error?: string
  suspended?: {
    suspendedBy: string | null
    suspendedAt: string | null
  }
}

export async function loginAction(
  prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  console.log('🔍 LoginAction: Called for', String(formData.get("email") ?? "").trim())
  
  const email = String(formData.get("email") ?? "").trim()
  const password = String(formData.get("password") ?? "")

  if (!email || !password) {
    return { error: "Email and password are required." }
  }

  const result = authenticateUser({ email, password })
  
  if (!result.success) {
    if (result.error === "suspended") {
      return { 
        error: "Your account has been suspended.",
        suspended: {
          suspendedBy: result.suspendedBy,
          suspendedAt: result.suspendedAt,
        }
      }
    }
    return { error: "Invalid email or password." }
  }

  await createSession(result.user.id)
  
  // Determine redirect based on business count
  const businessCount = getUserBusinessCount(result.user.id)
  
  if (businessCount === 0) {
    console.log('🔍 LoginAction: No businesses, redirecting to /no-business')
    redirect("/no-business")
  } else if (businessCount === 1) {
    console.log('🔍 LoginAction: Single business, redirecting to /dashboard')
    redirect("/dashboard")
  } else {
    console.log('🔍 LoginAction: Multiple businesses, redirecting to /choose-business')
    redirect("/choose-business")
  }
}

export async function signupAction(
  prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const name = String(formData.get("name") ?? "").trim()
  const email = String(formData.get("email") ?? "").trim()
  const password = String(formData.get("password") ?? "")

  if (!name || !email || !password) {
    return { error: "All fields are required." }
  }

  try {
    console.log('🔍 SignupAction: Creating user for', email)
    const user = createUser({ name, email, password })
    console.log('🔍 SignupAction: User created, ID:', user.id)
    await createSession(user.id)
    console.log('🔍 SignupAction: Session created, redirecting to /setup')
    redirect("/setup")
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message }
    }
    return { error: "Unable to create account." }
  }
}

export async function logoutAction() {
  await logout()
}
