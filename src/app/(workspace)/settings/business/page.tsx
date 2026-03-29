import { redirect } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { Separator } from "@/components/ui/separator"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db, getCurrencies, getTaxRates, getLatestInvoices } from "@/lib/db"
import { BusinessForm } from "./business-form"
import { BusinessStatsCard } from "./business-stats-card"
import { LatestUsersCard } from "./latest-users-card"
import { LatestInvoicesCard } from "./latest-invoices-card"
import { LatestClientsCard } from "./latest-clients-card"
import { LatestProductsCard } from "./latest-products-card"
import { AccessDenied } from "@/components/access-denied"

interface Business {
  id: string
  name: string
  address_line?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  phone?: string | null
  email?: string | null
  website?: string | null
  identification_number?: string | null
  currency_code?: string | null
  default_tax_rate_id?: string | null
  bank_account?: string | null
  logo_path?: string | null
}

export default async function BusinessSettingsPage() {
  const [user, activeBusinessId] = await Promise.all([
    requireUser(),
    getActiveBusinessId(),
  ])

  // Only owners can access business settings
  if (user.role !== "owner") {
    return (
      <AccessDenied
        title="Access Restricted"
        description="Only workspace owners can manage business settings."
        redirectUrl="/dashboard"
        redirectLabel="Go to Dashboard"
      />
    )
  }

  // Get the active business or first business the owner belongs to
  const businessId = activeBusinessId || (user.businesses.length > 0 ? user.businesses[0].id : null)
  
  const business = businessId ? db.prepare(`
    SELECT b.* FROM businesses b
    JOIN user_businesses ub ON b.id = ub.business_id
    WHERE b.id = ? AND ub.user_id = ? AND ub.role = 'owner'
  `).get(businessId, user.id) as Business | undefined : undefined

  if (!business) {
    redirect("/dashboard")
  }

  // Get counts for this business
  const usersCount = db.prepare(`
    SELECT COUNT(*) as count FROM user_businesses WHERE business_id = ?
  `).get(business.id) as { count: number }

  const clientsCount = db.prepare(`
    SELECT COUNT(*) as count FROM clients WHERE business_id = ?
  `).get(business.id) as { count: number }

  const productsCount = db.prepare(`
    SELECT COUNT(*) as count FROM products WHERE business_id = ?
  `).get(business.id) as { count: number }

  const invoicesCount = db.prepare(`
    SELECT COUNT(*) as count FROM invoices WHERE business_id = ?
  `).get(business.id) as { count: number }

  // Get business owner information
  const businessOwner = db.prepare(`
    SELECT u.id, u.name, u.email, u.created_at, u.job_title_id,
           jt.name as job_title
    FROM users u
    JOIN user_businesses ub ON u.id = ub.user_id
    LEFT JOIN job_titles jt ON u.job_title_id = jt.id
    WHERE ub.business_id = ? AND ub.role = 'owner' AND u.suspended_at IS NULL
    LIMIT 1
  `).get(business.id) as {
    id: string
    name: string
    email: string
    created_at: string
    job_title_id?: string | null
    job_title?: string | null
  } | undefined

  // Get latest 5 users added to this business
  const latestUsers = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.created_at, u.job_title_id,
           jt.name as job_title, u.profile_image, u.thumbnail_path
    FROM users u
    JOIN user_businesses ub ON u.id = ub.user_id
    LEFT JOIN job_titles jt ON u.job_title_id = jt.id
    WHERE ub.business_id = ? AND u.suspended_at IS NULL
    ORDER BY u.created_at DESC
    LIMIT 5
  `).all(business.id) as Array<{
    id: string
    name: string
    email: string
    role: "owner" | "admin" | "employee"
    created_at: string
    job_title_id?: string | null
    job_title?: string | null
    profile_image?: string | null
    thumbnail_path?: string | null
  }>

  // Get currencies and tax rates for selectors
  const currencies = getCurrencies(false, businessId)
  const taxRates = getTaxRates(false, businessId)

  // Get latest clients for this business
  const latestClients = db.prepare(`
    SELECT 
      c.id, c.name, c.email, c.phone, c.created_at, c.thumbnail_path,
      0 as invoice_count,
      0 as total_spent,
      'USD' as currency_code
    FROM clients c
    WHERE c.business_id = ?
    ORDER BY c.created_at DESC
    LIMIT 3
  `).all(business.id) as Array<{
    id: string
    name: string
    email: string | null
    phone: string | null
    created_at: string
    invoice_count: number
    total_spent: number
    currency_code: string
    thumbnail_path: string | null
  }>

  // Get latest products for this business (with cover image from product_images table)
  const latestProducts = db.prepare(`
    SELECT 
      p.id, p.name, p.description, p.default_unit_price as price, 
      p.currency_code, p.stock_on_hand as stock_quantity, p.created_at,
      COALESCE(pi.thumbnail_path, p.image_path) as thumbnail_path,
      pc.name as category
    FROM products p
    LEFT JOIN product_categories pc ON p.category_id = pc.id
    LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
    WHERE p.business_id = ?
    ORDER BY p.created_at DESC
    LIMIT 3
  `).all(business.id) as Array<{
    id: string
    name: string
    description: string | null
    price: number
    currency_code: string
    stock_quantity: number | null
    created_at: string
    category: string | null
    thumbnail_path: string | null
  }>

  // Fetch latest invoices for this business
  const latestInvoicesRaw = getLatestInvoices(business.id, 5)
  const latestInvoices = latestInvoicesRaw.map(inv => ({
    id: inv.id,
    invoice_number: inv.invoice_number,
    client_name: inv.client_name || "",
    total_amount: inv.total_amount,
    currency_code: inv.currency_code || "USD",
    status: (inv.status_name || "draft").toLowerCase(),
    created_at: inv.created_at,
    due_date: inv.due_date || "",
  }))

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Business Profile" },
        ]}
      />
      <section className="flex flex-col gap-4 p-6 h-[calc(100vh-6rem)]">
        <header className="space-y-1 flex-shrink-0">
          <h1 className="text-3xl font-semibold">Business profile</h1>
          <p className="text-muted-foreground">
            Manage your business details. This information will appear on invoices and documents.
          </p>
        </header>

        <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
          {/* Business Details Column */}
          <div className="flex-1 min-w-0">
            <div className="h-full rounded-2xl border bg-card shadow-sm overflow-hidden flex flex-col">
              <div className="p-6 border-b bg-card/50 backdrop-blur-sm flex-shrink-0">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold">Business details</h2>
                  <p className="text-sm text-muted-foreground">
                    Update your business name, contact information, and address.
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                <BusinessForm business={business} currencies={currencies} taxRates={taxRates} />
              </div>
            </div>
          </div>

          {/* Analytics Column */}
          <div className="flex-1 lg:max-w-md">
            <div className="h-full rounded-2xl border bg-card shadow-sm overflow-hidden flex flex-col">
              <div className="p-6 border-b bg-card/50 backdrop-blur-sm flex-shrink-0">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold">Business analytics</h2>
                  <p className="text-sm text-muted-foreground">
                    Latest activity and insights for this business.
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-8">
                <BusinessStatsCard 
                  usersCount={usersCount.count}
                  clientsCount={clientsCount.count}
                  productsCount={productsCount.count}
                  invoicesCount={invoicesCount.count}
                  businessOwner={businessOwner ? {
                    ...businessOwner,
                    job_title: businessOwner.job_title || null
                  } : undefined}
                />
                <LatestUsersCard 
                  users={latestUsers.map(user => ({
                    ...user,
                    job_title: user.job_title || null
                  }))} 
                  currentUserRole={user.role}
                />
                <LatestInvoicesCard 
                  invoices={latestInvoices} 
                  currentUserRole={user.role}
                />
                <LatestClientsCard 
                  clients={latestClients.map(c => ({
                    ...c,
                    email: c.email || undefined,
                    phone: c.phone || undefined,
                  }))} 
                  currentUserRole={user.role}
                />
                <LatestProductsCard 
                  products={latestProducts.map(p => ({
                    ...p,
                    description: p.description || undefined,
                    stock_quantity: p.stock_quantity ?? undefined,
                    category: p.category || undefined,
                  }))} 
                  currentUserRole={user.role}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
