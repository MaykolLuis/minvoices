"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { ProductViewDrawer } from "@/components/products/product-view-drawer"
import { RoleBadge } from "@/components/ui/role-badge"
import Link from "next/link"
import { SmartBackButton } from "@/components/ui/smart-back-button"
import {
  Loader2,
  Package,
  Layers,
  DollarSign,
  FileText,
  AlertCircle,
  ExternalLink,
  MoreHorizontal,
  Percent,
  Hash,
  Receipt,
  Activity,
  ChevronLeft,
  ChevronRight,
  X,
  Search,
  Boxes,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { bundleVatRate, bundlePriceInclTax, priceInclTax } from "@/lib/vat"

interface BundleComponent {
  product_id: string
  product_name: string
  product_type: string
  quantity: number
  product_price: number
  product_cost_price?: number | null
  product_currency: string
  product_sku?: string | null
  product_stock_on_hand?: number | null
  product_track_inventory?: number
  product_tax_rate?: number | null
}

interface Bundle {
  id: string
  name: string
  code?: string | null
  description?: string | null
  pricing_mode: 'fixed_total' | 'components_plus_labor'
  fixed_price?: number | null
  labor_price?: number | null
  computed_price: number | null
  currency_code: string
  status: 'active' | 'archived'
  components: BundleComponent[]
  tax_rate?: number | null
  tax_rate_name?: string | null
  effective_tax_rate?: number | null
  components_sell_total?: number | null
  components_cost_total?: number | null
  components_tax_total?: number | null
  labor_tax?: number | null
  created_at?: string
  updated_at?: string
}

interface ActivityLog {
  id: string
  action: string
  details: string | null
  user_name: string | null
  user_email: string | null
  user_role: string | null
  created_at: string
}

const formatPrice = (price: number | null | undefined, currency: string) => {
  const safePrice = price ?? 0
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(safePrice)
  } catch {
    return `${currency} ${safePrice.toFixed(2)}`
  }
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

const INV_STATUS_COLORS: Record<string, string> = {
  paid: "#22c55e", sent: "#3b82f6", draft: "#6b7280", cancelled: "#ef4444",
  refunded: "#a855f7", partial: "#f59e0b", overdue: "#ef4444", viewed: "#06b6d4",
}

const INV_PAGE_SIZE = 10

export default function BundleDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useCurrentUser()
  const bundleId = params.id as string

  const [bundle, setBundle] = useState<Bundle | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Invoice state
  const [bundleInvoices, setBundleInvoices] = useState<any[]>([])
  const [invoiceStats, setInvoiceStats] = useState<{
    usedOnInvoices: number; revenueGenerated: number; lastUsedDate: string | null; currencyCode: string | null
  } | null>(null)
  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null)
  const [invSearchQuery, setInvSearchQuery] = useState("")
  const [invStatusFilter, setInvStatusFilter] = useState("all")
  const [invCurrentPage, setInvCurrentPage] = useState(1)

  // Product view drawer state
  const [viewProduct, setViewProduct] = useState<any | null>(null)
  const [viewProductOpen, setViewProductOpen] = useState(false)
  const [viewProductLoading, setViewProductLoading] = useState(false)

  // Activity state
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [activityTotal, setActivityTotal] = useState(0)
  const [activityPage, setActivityPage] = useState(1)
  const [activityTotalPages, setActivityTotalPages] = useState(1)

  const fetchBundle = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/bundles/${bundleId}`)
      if (!response.ok) throw new Error("Failed to fetch bundle")
      const data = await response.json()
      setBundle(data.bundle)
    } catch (err) {
      console.error("Failed to fetch bundle:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch bundle")
      toast.error("Failed to load bundle details")
    } finally {
      setLoading(false)
    }
  }, [bundleId])

  const fetchInvoiceStats = useCallback(async () => {
    try {
      const response = await fetch(`/api/bundles/${bundleId}/invoice-stats?includeInvoices=true&limit=50`)
      if (response.ok) {
        const data = await response.json()
        setInvoiceStats(data.stats || null)
        setBundleInvoices(data.invoices || [])
      }
    } catch (err) {
      console.error("Failed to fetch bundle invoice stats:", err)
    }
  }, [bundleId])

  const fetchActivity = useCallback(async () => {
    setActivityLoading(true)
    try {
      const params = new URLSearchParams({ page: activityPage.toString(), pageSize: "10" })
      const response = await fetch(`/api/bundles/${bundleId}/activity?${params}`)
      if (response.ok) {
        const data = await response.json()
        setActivityLogs(data.logs || [])
        setActivityTotal(data.total || 0)
        setActivityTotalPages(data.totalPages || 1)
      }
    } catch (err) {
      console.error("Failed to fetch activity:", err)
    } finally {
      setActivityLoading(false)
    }
  }, [bundleId, activityPage])

  const handleViewProduct = useCallback(async (productId: string) => {
    setViewProductLoading(true)
    setViewProductOpen(true)
    try {
      const res = await fetch(`/api/products/${productId}`)
      if (res.ok) {
        const data = await res.json()
        setViewProduct(data.product || data)
      }
    } catch (err) {
      console.error("Failed to fetch product:", err)
      toast.error("Failed to load product details")
      setViewProductOpen(false)
    } finally {
      setViewProductLoading(false)
    }
  }, [])

  useEffect(() => {
    if (bundleId) {
      fetchBundle()
      fetchInvoiceStats()
    }
  }, [bundleId, fetchBundle, fetchInvoiceStats])

  useEffect(() => {
    if (bundleId) fetchActivity()
  }, [bundleId, fetchActivity])

  // Invoice filtering & pagination
  const invUniqueStatuses = useMemo(() => {
    return [...new Set(bundleInvoices.map((i: any) => (i.status_name || "draft").toLowerCase()))].sort()
  }, [bundleInvoices])

  const invFilteredInvoices = useMemo(() => {
    let filtered = bundleInvoices
    if (invStatusFilter !== "all") {
      filtered = filtered.filter((i: any) => (i.status_name || "draft").toLowerCase() === invStatusFilter)
    }
    if (invSearchQuery.trim()) {
      const q = invSearchQuery.toLowerCase()
      filtered = filtered.filter((i: any) =>
        i.invoice_number.toLowerCase().includes(q) ||
        (i.client_name || "").toLowerCase().includes(q)
      )
    }
    return filtered
  }, [bundleInvoices, invStatusFilter, invSearchQuery])

  const invTotalPages = Math.ceil(invFilteredInvoices.length / INV_PAGE_SIZE)
  const invPaginatedInvoices = useMemo(() => {
    const start = (invCurrentPage - 1) * INV_PAGE_SIZE
    return invFilteredInvoices.slice(start, start + INV_PAGE_SIZE)
  }, [invFilteredInvoices, invCurrentPage])

  useEffect(() => { setInvCurrentPage(1) }, [invSearchQuery, invStatusFilter])

  const invHasFilters = invSearchQuery || invStatusFilter !== "all"

  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Platform" }, { label: "Products", href: "/products" }, { label: "Bundle Details" }]} />
        <PageLoader message="Loading bundle..." />
      </div>
    )
  }

  if (error || !bundle) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Platform" }, { label: "Products", href: "/products" }, { label: "Bundle Details" }]} />
        <section className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <Layers className="h-12 w-12 mx-auto text-muted-foreground/50" />
            <div>
              <h2 className="text-lg font-semibold">Bundle not found</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {error || "The bundle you're looking for doesn't exist or has been removed."}
              </p>
            </div>
            <SmartBackButton fallbackHref="/products" label="Back to Products" variant="outline" />
          </div>
        </section>
      </div>
    )
  }

  const isFixedPrice = bundle.pricing_mode === 'fixed_total'
  const isPriceBelowCost = isFixedPrice && bundle.computed_price != null && (bundle.components_sell_total ?? 0) > bundle.computed_price
  const vatRate = bundleVatRate(bundle)
  const computedPrice = bundle.computed_price ?? 0
  const isArchived = bundle.status !== 'active'

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Platform" }, { label: "Products", href: "/products" }, { label: bundle.name }]} />

      <section className="flex-1 p-6 space-y-6">
        {/* Back Button */}
        <SmartBackButton fallbackHref="/products" label="Back to Products" />

        {/* HEADER AREA */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{bundle.name}</h1>
              <StatusBadge status={isArchived ? "inactive" : "active"} />
            </div>
            {bundle.code && (
              <p className="text-sm text-muted-foreground">Code: {bundle.code}</p>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                Actions
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem asChild>
                <Link href={`/products-management/bundles/${bundle.id}`}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Manage Bundle
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={`/invoices/new?bundleIds=${bundle.id}`}>
                  <FileText className="mr-2 h-4 w-4" />
                  Add to Invoice
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Warning for below-cost pricing */}
        {isPriceBelowCost && (
          <div className="flex items-start gap-2 p-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
            <AlertCircle className="size-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div className="text-sm text-amber-900 dark:text-amber-100">
              <p className="font-medium">Price below component value</p>
              <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                The fixed price ({formatPrice(computedPrice, bundle.currency_code)}) is less than the component sell total ({formatPrice(bundle.components_sell_total ?? 0, bundle.currency_code)}).
              </p>
            </div>
          </div>
        )}

        {/* MAIN CONTENT - 2 Column Layout */}
        <div className="grid gap-6 grid-cols-1 xl:grid-cols-5">
          {/* LEFT COLUMN - Bundle Icon & Quick Stats */}
          <div className="xl:col-span-2 space-y-6">
            <Card className="overflow-hidden">
              <CardContent className="p-0">
                <div className="flex flex-col items-center justify-center bg-indigo-500/5 dark:bg-indigo-500/10 py-12">
                  <div className="size-24 rounded-2xl bg-indigo-500/10 flex items-center justify-center mb-4">
                    <Layers className="size-12 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h2 className="text-xl font-bold">{bundle.name}</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {bundle.components.length} component{bundle.components.length !== 1 ? "s" : ""}
                  </p>
                  <div className="mt-4">
                    <Badge variant="outline" className="text-base px-3 py-1 font-semibold">
                      {formatPrice(computedPrice, bundle.currency_code)}
                    </Badge>
                  </div>
                  {vatRate > 0 && (
                    <p className="text-xs text-muted-foreground mt-2">
                      incl. tax: {formatPrice(bundlePriceInclTax(bundle), bundle.currency_code)}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Invoice Stats Summary */}
            {invoiceStats && invoiceStats.usedOnInvoices > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-muted-foreground" />
                    Invoice Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                    <span className="text-sm text-muted-foreground">Used on invoices</span>
                    <span className="text-sm font-semibold">{invoiceStats.usedOnInvoices}</span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                    <span className="text-sm text-muted-foreground">Revenue generated</span>
                    <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                      {formatPrice(invoiceStats.revenueGenerated, invoiceStats.currencyCode || bundle.currency_code)}
                    </span>
                  </div>
                  {invoiceStats.lastUsedDate && (
                    <div className="flex items-center justify-between py-1.5">
                      <span className="text-sm text-muted-foreground">Last used</span>
                      <span className="text-sm">
                        {new Date(invoiceStats.lastUsedDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* RIGHT COLUMN - Details */}
          <div className="xl:col-span-3 space-y-6">
            {/* Details Card */}
            <Card>
              <CardHeader className="pb-4 pt-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <div className="rounded-lg bg-indigo-500/10 p-1.5">
                    <Layers className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  Bundle Details
                </CardTitle>
                <CardDescription className="text-xs">
                  Key information about this bundle
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 lg:divide-x divide-border/30">
                  {/* Left - Basic Information */}
                  <div className="space-y-3 lg:pr-4">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Basic Information
                    </h4>

                    <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-md bg-muted/50 p-1.5">
                          <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Type</p>
                          <p className="text-xs text-muted-foreground">Bundle type</p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="gap-1 bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                        <Layers className="h-3 w-3" />
                        Bundle
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-md bg-muted/50 p-1.5">
                          <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Pricing Mode</p>
                          <p className="text-xs text-muted-foreground">How price is calculated</p>
                        </div>
                      </div>
                      <Badge variant="outline">
                        {isFixedPrice ? "Fixed Total" : "Components + Labor"}
                      </Badge>
                    </div>

                    {bundle.code && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Code</p>
                            <p className="text-xs text-muted-foreground">Bundle code</p>
                          </div>
                        </div>
                        <p className="text-sm font-medium font-mono text-xs">{bundle.code}</p>
                      </div>
                    )}

                    <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-md bg-muted/50 p-1.5">
                          <Boxes className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Components</p>
                          <p className="text-xs text-muted-foreground">Included products</p>
                        </div>
                      </div>
                      <p className="text-sm font-semibold">{bundle.components.length}</p>
                    </div>

                    {bundle.created_at && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <Activity className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Created</p>
                            <p className="text-xs text-muted-foreground">Date added</p>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {new Date(bundle.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right - Pricing Information */}
                  <div className="space-y-3 lg:pl-4">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Pricing Information
                    </h4>

                    <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-md bg-muted/50 p-1.5">
                          <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Selling Price</p>
                          <p className="text-xs text-muted-foreground">Net price</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold text-primary">
                          {formatPrice(computedPrice, bundle.currency_code)}
                        </p>
                      </div>
                    </div>

                    {!isFixedPrice && (
                      <>
                        <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                          <div className="flex items-center gap-2.5">
                            <div className="rounded-md bg-muted/50 p-1.5">
                              <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="text-sm font-medium">Components Total</p>
                              <p className="text-xs text-muted-foreground">Sum of products</p>
                            </div>
                          </div>
                          <p className="text-sm font-medium">
                            {formatPrice(bundle.components_sell_total ?? 0, bundle.currency_code)}
                          </p>
                        </div>
                        {bundle.labor_price != null && bundle.labor_price > 0 && (
                          <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                            <div className="flex items-center gap-2.5">
                              <div className="rounded-md bg-muted/50 p-1.5">
                                <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                              </div>
                              <div>
                                <p className="text-sm font-medium">Labor / Markup</p>
                                <p className="text-xs text-muted-foreground">Additional charge</p>
                              </div>
                            </div>
                            <p className="text-sm font-medium">
                              {formatPrice(bundle.labor_price, bundle.currency_code)}
                            </p>
                          </div>
                        )}
                      </>
                    )}

                    {vatRate > 0 && (
                      <>
                        <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                          <div className="flex items-center gap-2.5">
                            <div className="rounded-md bg-muted/50 p-1.5">
                              <Percent className="h-3.5 w-3.5 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="text-sm font-medium">Tax Rate</p>
                              <p className="text-xs text-muted-foreground">
                                {!isFixedPrice && bundle.effective_tax_rate != null ? "Blended rate" : "Applied tax"}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium">{vatRate.toFixed(2)}%</p>
                            {bundle.tax_rate_name && <p className="text-xs text-muted-foreground">{bundle.tax_rate_name}</p>}
                          </div>
                        </div>

                        <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                          <div className="flex items-center gap-2.5">
                            <div className="rounded-md bg-muted/50 p-1.5">
                              <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="text-sm font-medium">Price with Tax</p>
                              <p className="text-xs text-muted-foreground">Including tax</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-base font-semibold text-green-600 dark:text-green-400">
                              {formatPrice(computedPrice * (1 + vatRate / 100), bundle.currency_code)}
                            </p>
                            <p className="text-xs text-muted-foreground">total</p>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Description Card */}
            <Card className="min-h-[100px]">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  Description
                </CardTitle>
              </CardHeader>
              <CardContent>
                {bundle.description ? (
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{bundle.description}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No description provided.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* TABS SECTION */}
        <Tabs defaultValue="components" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="components" className="gap-2">
              <Package className="h-4 w-4 hidden sm:block" />
              Components
              <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{bundle.components.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="pricing" className="gap-2">
              <DollarSign className="h-4 w-4 hidden sm:block" />
              Pricing
            </TabsTrigger>
            <TabsTrigger value="invoices" className="gap-2">
              <Receipt className="h-4 w-4 hidden sm:block" />
              Invoices
              {bundleInvoices.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{bundleInvoices.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="activity" className="gap-2">
              <Activity className="h-4 w-4 hidden sm:block" />
              Activity
              {activityTotal > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{activityTotal}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Components Tab */}
          <TabsContent value="components" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Bundle Components</CardTitle>
                <CardDescription>
                  {bundle.components.length} product{bundle.components.length !== 1 ? "s" : ""} included in this bundle
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-center">Qty</TableHead>
                      <TableHead className="text-right">Unit Price</TableHead>
                      {!isFixedPrice && <TableHead className="text-right">Tax Rate</TableHead>}
                      <TableHead className="text-right">Line Total</TableHead>
                      <TableHead className="text-center">Stock</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bundle.components.map((component, index) => {
                      const lineTotal = component.quantity * component.product_price
                      const isTracked = component.product_track_inventory === 1
                      const isLow = isTracked && component.product_stock_on_hand != null && component.product_stock_on_hand <= 0
                      return (
                        <TableRow key={index}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="size-8 rounded-md bg-muted flex items-center justify-center shrink-0">
                                <Package className="size-4 text-muted-foreground" />
                              </div>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => handleViewProduct(component.product_id)}
                                  className="text-sm font-medium hover:underline text-primary cursor-pointer text-left"
                                >
                                  {component.product_name}
                                </button>
                                {component.product_sku && (
                                  <p className="text-xs text-muted-foreground">SKU: {component.product_sku}</p>
                                )}
                                <p className="text-xs text-muted-foreground capitalize">{component.product_type}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-center font-medium">{component.quantity}</TableCell>
                          <TableCell className="text-right text-sm">
                            {formatPrice(component.product_price, component.product_currency)}
                          </TableCell>
                          {!isFixedPrice && (
                            <TableCell className="text-right text-sm text-muted-foreground">
                              {component.product_tax_rate != null ? `${component.product_tax_rate}%` : "—"}
                            </TableCell>
                          )}
                          <TableCell className="text-right text-sm font-medium">
                            {formatPrice(lineTotal, component.product_currency)}
                          </TableCell>
                          <TableCell className="text-center">
                            {isTracked ? (
                              <Badge variant={isLow ? "outline" : "secondary"} className={cn("text-xs", isLow && "border-destructive text-destructive")}>
                                {component.product_stock_on_hand ?? 0}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
                {/* Components total row */}
                <div className="flex justify-end pt-3 border-t mt-2">
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Components Total</p>
                    <p className="text-sm font-bold">
                      {formatPrice(bundle.components_sell_total ?? 0, bundle.currency_code)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Pricing Tab */}
          <TabsContent value="pricing" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Price Breakdown</CardTitle>
                <CardDescription>
                  Detailed pricing structure for this bundle
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {!isFixedPrice && bundle.components.length > 0 && (
                  <>
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Component Pricing</h4>
                    {bundle.components.map((c, i) => (
                      <div key={i} className="flex justify-between text-sm pl-2">
                        <span className="text-muted-foreground truncate max-w-[200px]">
                          {c.product_name} × {c.quantity}
                        </span>
                        <span>{formatPrice(c.quantity * c.product_price, c.product_currency)}</span>
                      </div>
                    ))}
                    <Separator />
                  </>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Components Total</span>
                  <span className="font-medium">{formatPrice(bundle.components_sell_total ?? 0, bundle.currency_code)}</span>
                </div>
                {!isFixedPrice && bundle.labor_price != null && bundle.labor_price > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Labor / Markup</span>
                    <span className="font-medium">{formatPrice(bundle.labor_price, bundle.currency_code)}</span>
                  </div>
                )}
                <Separator />
                <div className="flex justify-between">
                  <span className="font-medium">Subtotal (net)</span>
                  <span className="font-bold">{formatPrice(computedPrice, bundle.currency_code)}</span>
                </div>
                {vatRate > 0 && (
                  <>
                    {!isFixedPrice && bundle.components_tax_total != null && (
                      <div className="flex justify-between text-sm pl-2">
                        <span className="text-muted-foreground">Components tax</span>
                        <span>{formatPrice(bundle.components_tax_total, bundle.currency_code)}</span>
                      </div>
                    )}
                    {!isFixedPrice && bundle.labor_tax != null && bundle.labor_tax > 0 && (
                      <div className="flex justify-between text-sm pl-2">
                        <span className="text-muted-foreground">Labor tax ({bundle.tax_rate ?? 0}%)</span>
                        <span>{formatPrice(bundle.labor_tax, bundle.currency_code)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Total Tax ({vatRate.toFixed(2)}%)
                        {!isFixedPrice && bundle.effective_tax_rate != null && (
                          <span className="text-xs ml-1">(blended effective rate)</span>
                        )}
                      </span>
                      <span className="font-medium">{formatPrice(computedPrice * (vatRate / 100), bundle.currency_code)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between text-lg">
                      <span className="font-semibold">Total incl. Tax</span>
                      <span className="font-bold text-green-600 dark:text-green-400">
                        {formatPrice(computedPrice * (1 + vatRate / 100), bundle.currency_code)}
                      </span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Invoices Tab */}
          <TabsContent value="invoices" className="mt-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Invoice History</CardTitle>
                    <CardDescription>
                      {invFilteredInvoices.length} invoice{invFilteredInvoices.length !== 1 ? "s" : ""}
                      {invHasFilters ? " found" : ""} that include this bundle
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {bundleInvoices.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="rounded-full bg-muted p-4 mb-4">
                      <Receipt className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-1">No invoices yet</h3>
                    <p className="text-sm text-muted-foreground max-w-sm">
                      Invoices that include this bundle will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Search & Filter Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[180px]">
                        <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          value={invSearchQuery}
                          onChange={(e) => setInvSearchQuery(e.target.value)}
                          placeholder="Search by invoice or client..."
                          className="pl-9 h-9"
                        />
                        {invSearchQuery && (
                          <button
                            onClick={() => setInvSearchQuery("")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <Select value={invStatusFilter} onValueChange={setInvStatusFilter}>
                        <SelectTrigger className="w-[140px] h-9">
                          <SelectValue placeholder="All statuses" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All statuses</SelectItem>
                          {invUniqueStatuses.map(status => (
                            <SelectItem key={status} value={status}>
                              <div className="flex items-center gap-2">
                                <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: INV_STATUS_COLORS[status] || "#6b7280" }} />
                                <span className="capitalize">{status}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {invHasFilters && (
                        <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={() => { setInvSearchQuery(""); setInvStatusFilter("all") }}>
                          <X className="h-3 w-3 mr-1" />Clear
                        </Button>
                      )}
                    </div>

                    {/* Invoice List */}
                    {invPaginatedInvoices.length === 0 ? (
                      <div className="text-center py-8 border-2 border-dashed rounded-lg">
                        <p className="text-sm text-muted-foreground">No invoices match your filters</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {invPaginatedInvoices.map((inv: any) => {
                          const statusName = (inv.status_name || "draft").toLowerCase()
                          const dotColor = inv.status_color || INV_STATUS_COLORS[statusName] || "#6b7280"
                          return (
                            <button
                              key={inv.id}
                              type="button"
                              onClick={() => setPreviewInvoiceId(inv.id)}
                              className="w-full flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors text-left"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="flex items-center justify-center w-9 h-9 rounded bg-muted shrink-0">
                                  <FileText className="h-4 w-4 text-muted-foreground" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium truncate">{inv.invoice_number}</span>
                                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                      <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
                                      <span className="capitalize">{statusName}</span>
                                    </span>
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    {inv.client_name || "No client"} · {new Date(inv.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-sm font-medium">
                                  {inv.item_quantity} × {formatPrice(inv.item_total / (inv.item_quantity || 1), inv.currency_code || bundle.currency_code)}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatPrice(inv.item_total, inv.currency_code || bundle.currency_code)}
                                </p>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}

                    {/* Pagination */}
                    {invTotalPages > 1 && (
                      <div className="flex items-center justify-between pt-2">
                        <p className="text-xs text-muted-foreground">
                          {(invCurrentPage - 1) * INV_PAGE_SIZE + 1}–{Math.min(invCurrentPage * INV_PAGE_SIZE, invFilteredInvoices.length)} of {invFilteredInvoices.length}
                        </p>
                        <div className="flex items-center gap-1">
                          <Button variant="outline" size="icon" className="h-8 w-8" disabled={invCurrentPage === 1} onClick={() => setInvCurrentPage(p => p - 1)}>
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <span className="text-xs text-muted-foreground px-2">{invCurrentPage} / {invTotalPages}</span>
                          <Button variant="outline" size="icon" className="h-8 w-8" disabled={invCurrentPage >= invTotalPages} onClick={() => setInvCurrentPage(p => p + 1)}>
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Activity Tab */}
          <TabsContent value="activity" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-muted-foreground" />
                  Activity Log
                  {activityTotal > 0 && <span className="text-xs text-muted-foreground font-normal">({activityTotal})</span>}
                </CardTitle>
                <CardDescription>Recent changes and updates to this bundle</CardDescription>
              </CardHeader>
              <CardContent>
                {activityLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : activityLogs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="rounded-full bg-muted p-4 mb-4">
                      <Activity className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-1">No activity yet</h3>
                    <p className="text-sm text-muted-foreground max-w-sm">
                      Changes to this bundle will be logged here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Action</TableHead>
                          <TableHead>Details</TableHead>
                          <TableHead>By</TableHead>
                          <TableHead>Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {activityLogs.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell>
                              <Badge variant="outline" className="text-xs capitalize">
                                {log.action.replace(/^bundle_/, "").replace(/_/g, " ")}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground max-w-[240px] truncate">
                              {log.details || "—"}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="text-sm">{log.user_name || "System"}</span>
                                {log.user_role && <RoleBadge role={log.user_role} />}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                              {new Date(log.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    {/* Pagination */}
                    {activityTotalPages > 1 && (
                      <div className="flex items-center justify-between pt-2">
                        <p className="text-xs text-muted-foreground">
                          Page {activityPage} of {activityTotalPages}
                        </p>
                        <div className="flex items-center gap-1">
                          <Button variant="outline" size="icon" className="h-8 w-8" disabled={activityPage === 1} onClick={() => setActivityPage(p => p - 1)}>
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <Button variant="outline" size="icon" className="h-8 w-8" disabled={activityPage >= activityTotalPages} onClick={() => setActivityPage(p => p + 1)}>
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </section>

      {/* Invoice Preview Drawer */}
      {previewInvoiceId && (
        <InvoicePreviewDrawer
          invoiceId={previewInvoiceId}
          open={!!previewInvoiceId}
          onOpenChange={(open) => { if (!open) setPreviewInvoiceId(null) }}
        />
      )}

      {/* Product View Drawer */}
      <ProductViewDrawer
        open={viewProductOpen}
        onOpenChange={(open) => { if (!open) { setViewProductOpen(false); setViewProduct(null) } }}
        product={viewProduct}
      />
    </div>
  )
}
