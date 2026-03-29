"use client"

import { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { SmartBackButton } from "@/components/ui/smart-back-button"
import { toast } from "sonner"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CircleAlertIcon,
  DollarSign,
  ExternalLink,
  Hash,
  Info,
  Layers,
  Loader2,
  MoreHorizontal,
  Package,
  Pencil,
  Trash2,
} from "lucide-react"
import { cn } from "@/lib/utils"

// ---------- Types ----------

interface BundleComponent {
  product_id: string
  quantity: number
  sort_order: number
  allow_missing?: boolean
  product_name?: string
  product_sku?: string | null
  product_type?: string
  product_price?: number
  product_cost_price?: number | null
  product_currency?: string
  product_track_inventory?: number
  product_stock_on_hand?: number
  product_is_active?: number
  product_thumbnail_path?: string | null
  product_tax_rate?: number | null
}

interface Bundle {
  id: string
  name: string
  code: string | null
  description: string | null
  pricing_mode: "fixed_total" | "components_plus_labor"
  fixed_total_price: number | null
  labor_price: number
  tax_rate_id: string | null
  currency_code: string
  status: "active" | "archived"
  created_at: string
  updated_at: string
  components: BundleComponent[]
  tax_rate?: number | null
  tax_rate_name?: string | null
  components_cost_total?: number
  components_sell_total?: number
  components_tax_total?: number
  labor_tax?: number
  computed_price?: number
  effective_tax_rate?: number
}

// ---------- Helpers ----------

function formatPrice(price: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(price)
  } catch {
    return `${currency} ${price.toFixed(2)}`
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

// ---------- Page ----------

export default function BundleDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useCurrentUser()
  const bundleId = params.id as string

  const [bundle, setBundle] = useState<Bundle | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showArchiveDialog, setShowArchiveDialog] = useState(false)

  const canManage = user?.role === "owner" || user?.role === "admin"

  const fetchBundle = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch(`/api/bundles/${bundleId}`)
      if (!response.ok) {
        if (response.status === 404) throw new Error("Bundle not found")
        throw new Error("Failed to fetch bundle")
      }
      const data = await response.json()
      setBundle(data.bundle)
    } catch (err) {
      console.error("Failed to fetch bundle:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch bundle")
    } finally {
      setLoading(false)
    }
  }, [bundleId])

  useEffect(() => {
    if (bundleId) fetchBundle()
  }, [bundleId, fetchBundle])

  const handleToggleArchive = async () => {
    if (!bundle) return
    try {
      const newStatus = bundle.status === "active" ? "archived" : "active"
      const response = await fetch(`/api/bundles/${bundle.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })
      if (response.ok) {
        toast.success(newStatus === "archived" ? "Bundle archived" : "Bundle restored")
        await fetchBundle()
        window.dispatchEvent(new CustomEvent("bundles-changed"))
      }
    } catch {
      toast.error("Failed to update bundle")
    } finally {
      setShowArchiveDialog(false)
    }
  }

  const handleDelete = async () => {
    if (!bundle) return
    try {
      const response = await fetch(`/api/bundles/${bundle.id}`, { method: "DELETE" })
      if (response.ok) {
        toast.success("Bundle deleted", { description: `"${bundle.name}" has been removed.` })
        window.dispatchEvent(new CustomEvent("bundles-changed"))
        router.push("/products-management/bundles")
      } else {
        toast.error("Failed to delete bundle")
      }
    } catch {
      toast.error("Failed to delete bundle")
    }
    setShowDeleteDialog(false)
  }

  // ---------- Loading ----------
  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Product Management", href: "/products-management/products" },
            { label: "Bundles", href: "/products-management/bundles" },
            { label: "Details" },
          ]}
        />
        <PageLoader message="Loading bundle..." />
      </div>
    )
  }

  // ---------- Error ----------
  if (error || !bundle) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Product Management", href: "/products-management/products" },
            { label: "Bundles", href: "/products-management/bundles" },
            { label: "Details" },
          ]}
        />
        <section className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <Layers className="h-12 w-12 mx-auto text-muted-foreground/50" />
            <div>
              <h2 className="text-lg font-semibold">Bundle not found</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {error || "The bundle you're looking for doesn't exist or has been removed."}
              </p>
            </div>
            <SmartBackButton fallbackHref="/products-management/bundles" label="Back to Bundles" variant="outline" />
          </div>
        </section>
      </div>
    )
  }

  // ---------- Derived ----------
  const isArchived = bundle.status === "archived"
  const componentsSellTotal = bundle.components_sell_total ?? bundle.components.reduce((sum, c) => sum + (c.product_price || 0) * c.quantity, 0)
  const componentsCostTotal = bundle.components_cost_total ?? bundle.components.reduce((sum, c) => sum + (c.product_cost_price || 0) * c.quantity, 0)
  const componentsTaxTotal = bundle.components_tax_total ?? bundle.components.reduce((sum, c) => sum + (c.product_price || 0) * c.quantity * ((c.product_tax_rate || 0) / 100), 0)
  const laborTax = bundle.labor_tax ?? ((bundle.labor_price || 0) * ((bundle.tax_rate || 0) / 100))
  const totalTax = componentsTaxTotal + laborTax
  const effectiveTaxRate = bundle.effective_tax_rate ?? (bundle.computed_price && bundle.computed_price > 0 ? (totalTax / bundle.computed_price) * 100 : 0)
  const profitMargin = bundle.computed_price && componentsCostTotal > 0
    ? ((bundle.computed_price - componentsCostTotal) / bundle.computed_price * 100)
    : null

  // ---------- Render ----------
  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "Product Management", href: "/products-management/products" },
          { label: "Bundles", href: "/products-management/bundles" },
          { label: bundle.name },
        ]}
      />

      <section className="flex-1 p-6 space-y-6">
        {/* Back Button */}
        <SmartBackButton fallbackHref="/products-management/bundles" label="Back to Bundles" />

        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className={cn(
              "size-14 rounded-xl flex items-center justify-center shrink-0",
              isArchived ? "bg-muted" : "bg-indigo-500/10"
            )}>
              <Layers className={cn("size-7", isArchived ? "text-muted-foreground" : "text-indigo-600 dark:text-indigo-400")} />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{bundle.name}</h1>
                <StatusBadge status={isArchived ? "inactive" : "active"} />
              </div>
              {bundle.code && (
                <p className="text-sm text-muted-foreground font-mono">Code: {bundle.code}</p>
              )}
              {bundle.description && (
                <p className="text-sm text-muted-foreground max-w-lg line-clamp-2" title={bundle.description}>{bundle.description}</p>
              )}
            </div>
          </div>

          {canManage && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  Actions
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => router.push(`/products-management/bundles?edit=${bundle.id}`)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit Bundle
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowArchiveDialog(true)}>
                  {isArchived ? (
                    <><ArchiveRestore className="mr-2 h-4 w-4" /> Restore</>
                  ) : (
                    <><Archive className="mr-2 h-4 w-4" /> Archive</>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setShowDeleteDialog(true)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Bundle
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Info Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Price */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Price</CardTitle>
              <DollarSign className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {bundle.computed_price != null ? formatPrice(bundle.computed_price, bundle.currency_code) : "—"}
              </div>
              {bundle.pricing_mode === "components_plus_labor" ? (
                <p className="text-xs text-muted-foreground mt-1">eff. tax {effectiveTaxRate.toFixed(2)}%</p>
              ) : bundle.tax_rate_name ? (
                <p className="text-xs text-muted-foreground mt-1">incl. {bundle.tax_rate_name} ({bundle.tax_rate}%)</p>
              ) : null}
            </CardContent>
          </Card>

          {/* Components Count */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Components</CardTitle>
              <Package className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{bundle.components.length}</div>
              <p className="text-xs text-muted-foreground mt-1">
                product{bundle.components.length !== 1 ? "s" : ""} in this bundle
              </p>
            </CardContent>
          </Card>

          {/* Cost Total */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Cost Total</CardTitle>
              <Hash className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {componentsCostTotal > 0 ? formatPrice(componentsCostTotal, bundle.currency_code) : "—"}
              </div>
              {profitMargin != null && profitMargin > 0 && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                  {profitMargin.toFixed(1)}% margin
                </p>
              )}
            </CardContent>
          </Card>

          {/* Pricing Mode */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Pricing Mode</CardTitle>
              <Info className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-lg font-semibold">
                {bundle.pricing_mode === "fixed_total" ? "Fixed Price" : "Comp. + Labor"}
              </div>
              {bundle.pricing_mode === "components_plus_labor" && (
                <p className="text-xs text-muted-foreground mt-1">
                  Labor: {formatPrice(bundle.labor_price, bundle.currency_code)}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Pricing Breakdown + Metadata */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Pricing Breakdown */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Pricing Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {bundle.pricing_mode === "fixed_total" ? (
                /* Fixed Total Pricing */
                <div className="rounded-lg border divide-y">
                  {componentsCostTotal > 0 && (
                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-muted-foreground">Components cost total</span>
                      <span className="font-medium tabular-nums">{formatPrice(componentsCostTotal, bundle.currency_code)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between px-4 py-3 text-sm bg-muted/30 font-medium">
                    <span>Bundle Price (net)</span>
                    <span className="tabular-nums text-base">
                      {bundle.computed_price != null ? formatPrice(bundle.computed_price, bundle.currency_code) : "—"}
                    </span>
                  </div>
                  {bundle.tax_rate_name && bundle.tax_rate != null && bundle.tax_rate > 0 && bundle.computed_price != null && (
                    <>
                      <div className="flex items-center justify-between px-4 py-3 text-sm">
                        <span className="text-muted-foreground">Tax ({bundle.tax_rate_name})</span>
                        <span className="font-medium">{bundle.tax_rate}%</span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-3 text-sm bg-muted/30 font-semibold">
                        <span>Bundle Price (incl. VAT)</span>
                        <span className="tabular-nums text-base">{formatPrice(bundle.computed_price * (1 + bundle.tax_rate / 100), bundle.currency_code)}</span>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                /* Components + Labor Pricing */
                <div className="rounded-lg border divide-y">
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-muted-foreground">Components sell total (net)</span>
                    <span className="font-medium tabular-nums">{formatPrice(componentsSellTotal, bundle.currency_code)}</span>
                  </div>
                  {componentsTaxTotal > 0 && (
                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-muted-foreground">Components VAT (per-product rates)</span>
                      <span className="font-medium tabular-nums">{formatPrice(componentsTaxTotal, bundle.currency_code)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between px-4 py-3 text-sm">
                    <span className="text-muted-foreground">Labor / Markup (net)</span>
                    <span className="font-medium tabular-nums">{formatPrice(bundle.labor_price, bundle.currency_code)}</span>
                  </div>
                  {bundle.tax_rate_name && laborTax > 0 && (
                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-muted-foreground">Labor VAT ({bundle.tax_rate_name} {bundle.tax_rate}%)</span>
                      <span className="font-medium tabular-nums">{formatPrice(laborTax, bundle.currency_code)}</span>
                    </div>
                  )}
                  {componentsCostTotal > 0 && (
                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-muted-foreground">Components cost total</span>
                      <span className="font-medium tabular-nums">{formatPrice(componentsCostTotal, bundle.currency_code)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between px-4 py-3 text-sm bg-muted/30 font-medium">
                    <span>Bundle Price (net)</span>
                    <span className="tabular-nums text-base">
                      {bundle.computed_price != null ? formatPrice(bundle.computed_price, bundle.currency_code) : "—"}
                    </span>
                  </div>
                  {totalTax > 0 && (
                    <div className="flex items-center justify-between px-4 py-3 text-sm bg-muted/30">
                      <span className="text-muted-foreground">Total VAT (eff. {effectiveTaxRate.toFixed(2)}%)</span>
                      <span className="font-medium tabular-nums">{formatPrice(totalTax, bundle.currency_code)}</span>
                    </div>
                  )}
                  {totalTax > 0 && bundle.computed_price != null && (
                    <div className="flex items-center justify-between px-4 py-3 text-sm bg-muted/30 font-semibold">
                      <span>Bundle Price (incl. VAT)</span>
                      <span className="tabular-nums text-base">{formatPrice(bundle.computed_price + totalTax, bundle.currency_code)}</span>
                    </div>
                  )}
                </div>
              )}
              {bundle.pricing_mode === "fixed_total" && bundle.computed_price != null && componentsSellTotal > bundle.computed_price && (
                <div className="flex items-start gap-2 p-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <AlertCircle className="size-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div className="text-sm text-amber-900 dark:text-amber-100">
                    <p className="font-medium">Price below component value</p>
                    <p className="text-amber-700 dark:text-amber-300 mt-1">
                      The fixed price ({formatPrice(bundle.computed_price, bundle.currency_code)}) is less than the component sell total ({formatPrice(componentsSellTotal, bundle.currency_code)}). This will result in a loss.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Metadata */}
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <StatusBadge status={isArchived ? "inactive" : "active"} />
                </div>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Currency</span>
                  <span className="font-medium">{bundle.currency_code}</span>
                </div>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Pricing Mode</span>
                  <Badge variant="outline" className="text-xs">
                    {bundle.pricing_mode === "fixed_total" ? "Fixed" : "Comp. + Labor"}
                  </Badge>
                </div>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span className="font-medium text-xs">{formatDate(bundle.created_at)}</span>
                </div>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Updated</span>
                  <span className="font-medium text-xs">{formatDate(bundle.updated_at)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Components Table */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Components ({bundle.components.length})</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {bundle.components.length === 0 ? (
              <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                No components in this bundle.
              </div>
            ) : (
              <div className="rounded-lg border overflow-hidden">
                {/* Header */}
                <div className="grid grid-cols-[1fr_60px_100px_60px_100px_110px] gap-3 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  <span>Product</span>
                  <span className="text-center">Qty</span>
                  <span className="text-right">Unit Price</span>
                  <span className="text-center">Tax %</span>
                  <span className="text-right">Subtotal</span>
                  <span className="text-right">Incl. Tax</span>
                </div>
                {/* Rows */}
                <div className="divide-y">
                  {bundle.components.map((comp) => {
                    const subtotal = (comp.product_price || 0) * comp.quantity
                    const compTaxRate = comp.product_tax_rate || 0
                    const compTaxAmt = subtotal * (compTaxRate / 100)
                    const inclTax = subtotal + compTaxAmt
                    return (
                      <div
                        key={comp.product_id}
                        className="grid grid-cols-[1fr_60px_100px_60px_100px_110px] gap-3 px-4 py-3 items-center hover:bg-accent/30 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {comp.product_thumbnail_path ? (
                            <img
                              src={comp.product_thumbnail_path}
                              alt=""
                              className="size-9 rounded-md object-cover border shrink-0"
                            />
                          ) : (
                            <div className="size-9 rounded-md bg-muted flex items-center justify-center border shrink-0">
                              <Package className="size-4 text-muted-foreground" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={`/products/${comp.product_id}`}
                              className="text-sm font-medium truncate hover:underline flex items-center gap-1"
                            >
                              {comp.product_name}
                              <ExternalLink className="size-3 text-muted-foreground shrink-0" />
                            </Link>
                            <div className="flex items-center gap-2">
                              {comp.product_sku && (
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  SKU: {comp.product_sku}
                                </span>
                              )}
                              {comp.product_track_inventory === 1 && (
                                <span className={cn(
                                  "text-[10px]",
                                  (comp.product_stock_on_hand ?? 0) <= 0
                                    ? "text-destructive"
                                    : "text-muted-foreground"
                                )}>
                                  {comp.product_stock_on_hand ?? 0} in stock
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="text-center">
                          <span className="text-sm font-medium tabular-nums">×{comp.quantity}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm tabular-nums text-muted-foreground">
                            {comp.product_price != null ? formatPrice(comp.product_price, bundle.currency_code) : "—"}
                          </span>
                        </div>
                        <div className="text-center">
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {compTaxRate > 0 ? `${compTaxRate}%` : "—"}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-medium tabular-nums">
                            {formatPrice(subtotal, bundle.currency_code)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-medium tabular-nums">
                            {compTaxRate > 0 ? formatPrice(inclTax, bundle.currency_code) : "—"}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
                {/* Footer */}
                <div className="grid grid-cols-[1fr_60px_100px_60px_100px_110px] gap-3 px-4 py-3 bg-muted/30 border-t">
                  <span className="text-sm font-medium">Total</span>
                  <span className="text-center text-sm font-medium tabular-nums">
                    {bundle.components.reduce((sum, c) => sum + c.quantity, 0)}
                  </span>
                  <span />
                  <span />
                  <span className="text-right text-sm font-bold tabular-nums">
                    {formatPrice(componentsSellTotal, bundle.currency_code)}
                  </span>
                  <span className="text-right text-sm font-bold tabular-nums">
                    {formatPrice(componentsSellTotal + componentsTaxTotal, bundle.currency_code)}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
            <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
              <CircleAlertIcon className="text-destructive opacity-80" size={16} />
            </div>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Bundle</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to permanently delete &quot;{bundle?.name}&quot;? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="px-4 bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Archive / Restore Confirmation */}
      <AlertDialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
        <AlertDialogContent>
          <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
            <div aria-hidden="true" className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full border",
              isArchived
                ? "border-emerald-500/20 bg-emerald-500/10"
                : "border-amber-500/20 bg-amber-500/10"
            )}>
              {isArchived
                ? <ArchiveRestore className="text-emerald-600 opacity-80" size={16} />
                : <Archive className="text-amber-600 opacity-80" size={16} />
              }
            </div>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {isArchived ? "Restore Bundle" : "Archive Bundle"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {isArchived
                  ? <>Are you sure you want to restore &quot;{bundle?.name}&quot;? It will become active and available for invoices again.</>
                  : <>Are you sure you want to archive &quot;{bundle?.name}&quot;? Archived bundles won&apos;t appear in product picker or invoices.</>
                }
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleToggleArchive}
              className={cn("px-4", isArchived
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-amber-600 hover:bg-amber-700"
              )}
            >
              {isArchived ? "Restore" : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
