import { redirect } from "next/navigation"
import { getCurrentUser, hasAnyUsers } from "@/lib/auth"
import { SetupForm } from "@/components/setup/setup-form"

export default async function SetupPage() {
  console.log('🔍 SetupPage: Starting execution')
  
  const user = await getCurrentUser()
  console.log('🔍 SetupPage: User:', user?.name || 'null')
  
  // Must be logged in
  if (!user) {
    console.log('🔍 SetupPage: No user, redirecting to /auth')
    redirect("/auth")
  }
  
  // Check if user has already completed setup
  const { db } = await import("@/lib/db")
  const userBusinesses = db.prepare(`
    SELECT COUNT(*) as count 
    FROM user_businesses ub
    JOIN businesses b ON ub.business_id = b.id
    WHERE ub.user_id = ? AND b.name != 'Minvoice HQ'
  `).get(user.id) as { count: number }
  
  console.log('🔍 SetupPage: Non-default businesses count:', userBusinesses.count)
  
  if (userBusinesses.count > 0) {
    console.log('🔍 SetupPage: User has businesses, redirecting to /dashboard')
    // User already has a properly configured business, redirect to dashboard
    redirect("/dashboard")
  }
  
  console.log('🔍 SetupPage: Showing setup page')
  
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.08)_0%,_transparent_55%),linear-gradient(135deg,_#050a1f,_#0f172a)] px-4 py-8 text-white">
      <div className="pointer-events-none absolute inset-0 opacity-40 mix-blend-screen">
        <div className="absolute -left-40 top-0 h-72 w-72 rounded-full bg-emerald-500/40 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-indigo-500/40 blur-3xl" />
      </div>
      
      <div className="relative w-full max-w-2xl">
        <div className="text-center mb-8">
          <div className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-emerald-100 mb-4">
            Welcome to Minvoices
          </div>
          <h1 className="text-4xl font-semibold leading-tight mb-4">
            Let's set up your workspace
          </h1>
          <p className="text-lg text-slate-200">
            Configure your business and choose what data you'd like to start with.
          </p>
        </div>
        
        <SetupForm userId={user.id} />
      </div>
    </div>
  )
}
