import { UsersTable } from "@/components/users/users-table"
import { UsersPageHeader } from "@/components/users/users-page-header"
import { AccessDenied } from "@/components/access-denied"
import { PageHeader } from "@/components/page-header"
import {
  ROLE_VALUES,
  getRoles,
  getWorkspaceUsers,
  getActiveBusinessId,
  type RoleValue,
  requireUser,
} from "@/lib/auth"
const STATUS_OPTIONS = [
  { value: "all", label: "All users" },
  { value: "active", label: "Active only" },
  { value: "suspended", label: "Suspended only" },
] as const

const ROLE_FILTER_OPTIONS = [
  { value: "all", label: "All roles" },
  { value: "owner", label: "Owners" },
  { value: "admin", label: "Admins" },
  { value: "employee", label: "Employees" },
] as const

type SearchParams = Promise<Record<string, string | string[] | undefined>>

type RoleScope = "all" | RoleValue

type UserManagementFilters = {
  status: (typeof STATUS_OPTIONS)[number]["value"]
  role: RoleScope
  query: string
}

const resolveFilters = (
  params: Record<string, string | string[] | undefined>,
): UserManagementFilters => {
  const pick = (key: string) => {
    const value = params[key]
    return Array.isArray(value) ? value[0] ?? "" : value ?? ""
  }

  const query = pick("q")
  const statusRaw = pick("status")
  const roleRaw = pick("role")

  const status = STATUS_OPTIONS.some((option) => option.value === statusRaw)
    ? (statusRaw as UserManagementFilters["status"])
    : "all"

  const role = ROLE_FILTER_OPTIONS.some((option) => option.value === roleRaw)
    ? (roleRaw as RoleScope)
    : "all"

  return {
    status,
    role,
    query,
  }
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const [params, currentUser, roles, activeBusinessId] = await Promise.all([
    searchParams,
    requireUser(),
    getRoles(),
    getActiveBusinessId(),
  ])

  if (currentUser.role === "employee") {
    return (
      <AccessDenied
        title="Access Restricted"
        description="You don't have permission to access the User Management page. Only Owners and Admins can manage users."
        redirectUrl="/dashboard"
        redirectLabel="Go to Dashboard"
      />
    )
  }

  const filters = resolveFilters(params)
  // For "all" and "suspended" we need to include suspended users in the query
  const includeSuspended = filters.status === "all" || filters.status === "suspended"

  // Get the business ID - use active business or fall back to user's first business
  const businessId = activeBusinessId || (currentUser.businesses.length > 0 ? currentUser.businesses[0].id : null)

  const team = getWorkspaceUsers({
    includeSuspended,
    search: filters.query || undefined,
    businessId,
  })

  // Apply role filter
  let filteredTeam = filters.role === "all" ? team : team.filter((member) => member.role === filters.role)
  
  // Apply suspended-only filter if needed
  if (filters.status === "suspended") {
    filteredTeam = filteredTeam.filter((member) => member.suspended_at !== null)
  }

  const roleOptionsByActor =
    currentUser.role === "owner" ? ROLE_VALUES : ROLE_VALUES.filter((role) => role !== "owner")

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "User Management", href: "/users" },
          { label: "Users" },
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">User management</h1>
            <p className="text-sm text-muted-foreground">
              Manage teammates, roles, and access policies from a single surface. All updates are automatically
              audited.
            </p>
          </div>
          <UsersPageHeader users={team} />
        </div>

        <UsersTable
        users={filteredTeam}
        currentUser={currentUser}
        roleOptions={roles}
        roleOptionsByActor={roleOptionsByActor}
        totalCount={team.length}
        initialQuery={filters.query}
        initialStatusFilter={filters.status}
      />
      </section>
    </div>
  )
}
