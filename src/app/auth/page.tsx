import { redirect } from "next/navigation"

import { AuthFormCard } from "@/components/auth/auth-form"
import { getCurrentUser, hasAnyUsers } from "@/lib/auth"

export default async function AuthPage() {
  console.log('🔍 AuthPage: Starting execution')
  
  const user = await getCurrentUser()
  console.log('🔍 AuthPage: User:', user?.name || 'null')

  if (user) {
    // Check if user has completed setup (has a proper business)
    const { db } = await import("@/lib/db")
    const userBusinesses = db.prepare(`
      SELECT COUNT(*) as count 
      FROM user_businesses ub
      JOIN businesses b ON ub.business_id = b.id
      WHERE ub.user_id = ? AND b.name != 'Minvoice HQ'
    `).get(user.id) as { count: number }
    
    console.log('🔍 AuthPage: Non-default businesses count:', userBusinesses.count)
    
    if (userBusinesses.count > 0) {
      console.log('🔍 AuthPage: User has completed setup, redirecting to /dashboard')
      // User has completed setup, redirect to dashboard
      redirect("/dashboard")
    } else {
      console.log('🔍 AuthPage: User needs setup, redirecting to /setup')
      // User hasn't completed setup, redirect to setup page
      redirect("/setup")
    }
  }

  // Check if any users exist to determine if signup should be allowed
  const hasUsers = hasAnyUsers()

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08)_0%,_transparent_55%),linear-gradient(135deg,_#050a1f,_#0f172a)] px-4 py-8 text-white">
      <div className="pointer-events-none absolute inset-0 opacity-40 mix-blend-screen">
        <div className="absolute -left-40 top-0 h-72 w-72 rounded-full bg-emerald-500/40 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-indigo-500/40 blur-3xl" />
      </div>
      <div className="relative flex w-full max-w-5xl flex-col items-center gap-10 md:flex-row md:gap-16">
        <div className="flex-1 space-y-6 text-center md:text-left">
          <p className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-100">
            Minvoices
          </p>
          <h1 className="text-4xl font-semibold leading-tight md:text-5xl">
            Confidently track revenue for every business—without leaving your
            desktop.
          </h1>
          <p className="text-lg text-slate-200">
            Minvoices keeps invoices, cash flow, and client history organized on
            your device. No cloud syncs, no surprise fees—just a calm, private
            command center for every business you run.
          </p>
          <ul className="space-y-2 text-sm text-slate-300">
            <li>• Secure local auth with hashed passwords.</li>
            <li>• Real-time views into invoices, payments, and outstanding revenue.</li>
            <li>• Works offline on Windows and macOS.</li>
          </ul>
        </div>
        <div className="flex-1">
          <AuthFormCard allowSignup={!hasUsers} />
        </div>
      </div>
    </div>
  )
}
