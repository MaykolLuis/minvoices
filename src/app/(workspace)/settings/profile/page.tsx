import { redirect } from "next/navigation"

import { Separator } from "@/components/ui/separator"
import { PageHeader } from "@/components/page-header"
import { getRoles, requireUser } from "@/lib/auth"
import { getRecentAuditLogs } from "@/lib/audit"
import { ProfileForm } from "./profile-form"
import { SecuritySettingsCard } from "./security-settings-card"

const RECENT_AUDIT_LIMIT = 5

export default async function ProfileSettingsPage() {
  const user = await requireUser()
  const roles = getRoles()
  const auditEntries = getRecentAuditLogs(RECENT_AUDIT_LIMIT, user.id).map((entry) => ({
    id: entry.id,
    action: entry.action,
    details: entry.details,
    createdAtLabel: new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(entry.created_at)),
  }))

  if (!user) {
    redirect("/auth")
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Personal Profile" },
        ]}
      />
      <section className="flex flex-col gap-10 p-6">
        <header className="space-y-1">
          <h1 className="text-3xl font-semibold">Personal profile</h1>
          <p className="text-muted-foreground">
            Keep your workspace identity accurate for teammates and invoices. All profile data stays on this machine until you export it.
          </p>
        </header>

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Contact information</h2>
            <p className="text-sm text-muted-foreground">
              Your teammates will see these details when you collaborate on
              invoices and payments.
            </p>
          </div>

          <Separator className="my-6" />

          <ProfileForm user={user} roles={roles} />
        </div>

        <SecuritySettingsCard
          passwordChangedAt={user.password_changed_at}
          auditEntries={auditEntries}
          userRole={user.role}
        />
      </div>
      </section>
    </div>
  )
}
