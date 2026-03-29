import { PageHeader } from "@/components/page-header"
import { AccessDenied } from "@/components/access-denied"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"
import { BusinessesTable } from "@/components/businesses/businesses-table"
import { BusinessesPageHeader } from "@/components/businesses/businesses-page-header"

interface BusinessWithStats {
  id: string
  name: string
  logo_path: string | null
  email: string | null
  phone: string | null
  created_at: string
  user_count: number
  client_count: number
  product_count: number
  invoice_count: number
  last_action: string | null
  last_action_at: string | null
  last_action_user: string | null
  user_role: string
}

export default async function BusinessesPage() {
  const [currentUser, activeBusinessId] = await Promise.all([
    requireUser(),
    getActiveBusinessId(),
  ])

  // Only owners can access this page
  if (currentUser.role !== "owner") {
    return (
      <AccessDenied
        title="Access Restricted"
        description="Only workspace owners can manage businesses."
        redirectUrl="/dashboard"
        redirectLabel="Go to Dashboard"
      />
    )
  }

  // Get all businesses the user owns with stats
  const businesses = db.prepare(`
    SELECT 
      b.id,
      b.name,
      b.logo_path,
      b.email,
      b.phone,
      b.created_at,
      ub.role as user_role,
      (SELECT COUNT(*) FROM user_businesses WHERE business_id = b.id) as user_count,
      (SELECT COUNT(*) FROM clients WHERE business_id = b.id) as client_count,
      (SELECT COUNT(*) FROM products WHERE business_id = b.id) as product_count,
      (SELECT COUNT(*) FROM invoices WHERE business_id = b.id) as invoice_count,
      (SELECT action FROM audit_logs WHERE business_id = b.id ORDER BY created_at DESC LIMIT 1) as last_action,
      (SELECT created_at FROM audit_logs WHERE business_id = b.id ORDER BY created_at DESC LIMIT 1) as last_action_at,
      (SELECT u.name FROM audit_logs al JOIN users u ON al.user_id = u.id WHERE al.business_id = b.id ORDER BY al.created_at DESC LIMIT 1) as last_action_user
    FROM businesses b
    JOIN user_businesses ub ON b.id = ub.business_id
    WHERE ub.user_id = ? AND ub.role = 'owner'
    ORDER BY ub.display_order ASC, b.created_at ASC
  `).all(currentUser.id) as BusinessWithStats[]

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "My Businesses" },
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">My Businesses</h1>
            <p className="text-sm text-muted-foreground">
              Manage all your businesses from a single place. View stats, team members, and recent activity.
            </p>
          </div>
          <BusinessesPageHeader />
        </div>

        <BusinessesTable 
          businesses={businesses} 
          activeBusinessId={activeBusinessId}
        />
      </section>
    </div>
  )
}
