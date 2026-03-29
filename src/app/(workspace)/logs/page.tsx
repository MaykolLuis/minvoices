import { getAuditLogsWithUsers, type ViewerRole } from "@/lib/audit"
import { getAuditLogActions } from "@/lib/audit-actions"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { AuditPageClient } from "@/components/audit/audit-page-client"
import { PageHeader } from "@/components/page-header"

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ showArchived?: string }> }) {
  const [user, activeBusinessId, params] = await Promise.all([
    requireUser(),
    getActiveBusinessId(),
    searchParams,
  ])

  const includeArchived = params.showArchived === "true"
  
  const allActions = [{ value: "all", label: "All actions" }, ...getAuditLogActions()]

  // Get the business ID - use active business or fall back to user's first business
  const businessId = activeBusinessId || (user.businesses.length > 0 ? user.businesses[0].id : null)

  const { entries } = getAuditLogsWithUsers({
    viewerRole: user.role as ViewerRole,
    viewerId: user.id,
    page: 1,
    pageSize: 1000,
    businessId,
    includeArchived,
  })

  const canDelete = user.role === "owner"

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Audit Logs" },
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-foreground">Audit logs</h1>
          <p className="text-sm text-muted-foreground">
            Review account activity. Employees only see their own logs, Admins see their own and
            employee logs, and Owners have full visibility plus delete access.
          </p>
        </div>

        <AuditPageClient
          entries={entries}
          actionOptions={allActions}
          canDelete={canDelete}
          showArchived={includeArchived}
        />
      </section>
    </div>
  )
}
