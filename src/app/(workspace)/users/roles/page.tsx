import Link from "next/link"
import { PageHeader } from "@/components/page-header"
import { AccessDenied } from "@/components/access-denied"
import { requireUser, getActiveBusinessId, getWorkspaceUsers, ROLE_VALUES, type RoleValue } from "@/lib/auth"
import { RoleCard } from "./role-card"
import { RolesUserTable } from "./roles-user-table"

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export default async function RolesPage({
  searchParams,
}: {
  searchParams: SearchParams
}) {
  const [params, currentUser, activeBusinessId] = await Promise.all([
    searchParams,
    requireUser(),
    getActiveBusinessId(),
  ])

  // Only owners and admins can access this page
  if (currentUser.role === "employee") {
    return (
      <AccessDenied
        title="Access Restricted"
        description="You don't have permission to access the Roles page. Only Owners and Admins can manage roles."
        redirectUrl="/dashboard"
        redirectLabel="Go to Dashboard"
      />
    )
  }

  // Get the business ID
  const businessId = activeBusinessId || (currentUser.businesses.length > 0 ? currentUser.businesses[0].id : null)

  // Get all users for this business
  const users = getWorkspaceUsers({
    includeSuspended: false,
    businessId,
  })

  // Count users by role
  const roleCounts = {
    owner: users.filter(u => u.role === "owner").length,
    admin: users.filter(u => u.role === "admin").length,
    employee: users.filter(u => u.role === "employee").length,
  }

  // Get selected role filter from URL params
  const roleFilter = (params.role as RoleValue | undefined) || null

  // Filter users by selected role
  const filteredUsers = roleFilter 
    ? users.filter(u => u.role === roleFilter)
    : users

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "User Management", href: "/users" },
          { label: "Roles" },
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-foreground">Roles</h1>
          <p className="text-sm text-muted-foreground">
            Manage user roles and permissions. Click on a role card to filter users by that role.
          </p>
        </div>

        {/* Role Cards */}
        <div className="grid gap-3 sm:grid-cols-3">
          <RoleCard
            role="owner"
            count={roleCounts.owner}
            isActive={roleFilter === "owner"}
          />
          <RoleCard
            role="admin"
            count={roleCounts.admin}
            isActive={roleFilter === "admin"}
          />
          <RoleCard
            role="employee"
            count={roleCounts.employee}
            isActive={roleFilter === "employee"}
          />
        </div>

        {/* Users Table */}
        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                {roleFilter ? `${roleFilter.charAt(0).toUpperCase() + roleFilter.slice(1)}s` : "All Users"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {filteredUsers.length} user{filteredUsers.length !== 1 ? "s" : ""}
                {roleFilter && (
                  <Link href="/users/roles" className="ml-2 text-primary hover:underline">
                    Clear filter
                  </Link>
                )}
              </p>
            </div>
          </div>

          <RolesUserTable
            users={filteredUsers}
            currentUserRole={currentUser.role}
            currentUserId={currentUser.id}
          />
        </div>
      </section>
    </div>
  )
}
