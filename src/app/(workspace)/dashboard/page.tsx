"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { InvoiceSummaryCard } from "@/components/dashboard/invoice-summary-card"
import { OverdueClientsCard } from "@/components/dashboard/overdue-clients-card"
import { CashflowCard } from "@/components/dashboard/cashflow-card"
import { ProductsBundlesCard } from "@/components/dashboard/products-bundles-card"
import { ActivityItem } from "@/components/dashboard/activity-item"
import { QuickActions } from "@/components/dashboard/quick-actions"
import { ViewLogDialog } from "@/components/audit/view-log-dialog"
import { PageLoader } from "@/components/ui/page-loader"
import { InteractiveDonutChart } from "@/components/dashboard/interactive-donut-chart"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { InvoiceStatusChangeDialog } from "@/components/invoices/invoice-status-change-dialog"
import {
  FileText, AlertTriangle, DollarSign, TrendingUp, Package,
  ShieldAlert, Warehouse, Users, Clock, Send, ArrowRight,
  ShoppingBag, BarChart3, Loader2, CreditCard, Star, Info,
  ExternalLink, MoreHorizontal, CheckCircle2, XCircle, Eye,
} from "lucide-react"

type AuditEntry = {
  id: string
  user_name: string
  user_email: string
  user_role: string
  action: string
  details?: string | null
  created_at: string
  ip_address?: string | null
  user_agent?: string | null
  user_profile_image?: string | null
  user_thumbnail?: string | null
}

interface DashboardData {
  currency: string
  kpis: {
    unpaid: { count: number; total: number }
    overdue: { count: number; total: number }
    incomeThisMonth: number
    incomeLastMonth: number
    yoyChange: number | null
    inventoryValue: number
    lowStockCount: number
    criticalStockCount: number
    totalInvoices: number
    totalClients: number
    totalProducts: number
  }
  overdueClients: {
    client_name: string
    client_id: string | null
    invoice_count: number
    total_overdue: number
    oldest_due_date: string
    days_overdue: number
  }[]
  cashflow: {
    expected: number
    overdue: number
  }
  recentActivity: AuditEntry[]
  recentInvoices: {
    id: string
    invoice_number: string
    client_name: string | null
    total_amount: number
    due_date: string | null
    created_at: string
    currency_code: string | null
    status_id: string | null
    status_name: string | null
    status_color: string | null
  }[]
  bestSellingProducts: {
    id: string
    name: string
    sku: string | null
    thumbnail_path: string | null
    qty_sold: number
    sale_count: number
  }[]
  bestClients: {
    client_name: string
    client_id: string | null
    client_thumbnail: string | null
    invoice_count: number
    total_revenue: number
  }[]
  paymentMethodStats: {
    method_name: string
    invoice_count: number
    total_amount: number
  }[]
  productStats?: {
    total: number
    physical: number
    services: number
    digital: number
    out_of_stock: number
    low_stock: number
    archived: number
  }
  bundleStats?: {
    total: number
    active: number
    inactive: number
  }
  topCategories?: {
    name: string
    product_count: number
  }[]
  invoiceStatusBreakdown?: {
    status_name: string
    status_color: string | null
    count: number
    total_amount: number
  }[]
  clientStats?: {
    total: number
    active: number
    archived: number
    new_this_month: number
  }
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function getStatusStyle(color: string | null) {
  if (!color) return {}
  return { backgroundColor: `${color}18`, color, borderColor: `${color}40` }
}

// Generate stable distinct colors for any number of payment methods
function generateDonutColors(count: number): string[] {
  const base = [
    "hsl(221 83% 53%)",
    "hsl(160 60% 45%)",
    "hsl(38 92% 50%)",
    "hsl(0 72% 51%)",
    "hsl(280 65% 60%)",
    "hsl(200 80% 50%)",
    "hsl(25 95% 53%)",
    "hsl(330 65% 55%)",
    "hsl(120 45% 50%)",
    "hsl(260 50% 65%)",
  ]
  if (count <= base.length) return base.slice(0, count)
  const colors = [...base]
  for (let i = base.length; i < count; i++) {
    const hue = (i * 137.5) % 360
    colors.push(`hsl(${Math.round(hue)} 55% 55%)`)
  }
  return colors
}


function formatAction(action: string): string {
  return action.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
}

const BEST_CLIENTS_NONE = "__all_time__"

export default function DashboardPage() {
  const router = useRouter()
  const [data, setData] = React.useState<DashboardData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [clientPeriod, setClientPeriod] = React.useState(BEST_CLIENTS_NONE)
  const [bestClients, setBestClients] = React.useState<DashboardData["bestClients"]>([])
  const [bestClientsLoading, setBestClientsLoading] = React.useState(false)
  const [logDialogOpen, setLogDialogOpen] = React.useState(false)
  const [logToView, setLogToView] = React.useState<AuditEntry | null>(null)
  const [statusChangeDialog, setStatusChangeDialog] = React.useState<{
    open: boolean
    invoiceId: string
    invoiceNumber: string
    currentStatusName: string
    newStatusName: string
    newStatusId: string
  } | null>(null)
  const [productsPeriod, setProductsPeriod] = React.useState("30d")
  const [bestProducts, setBestProducts] = React.useState<DashboardData["bestSellingProducts"]>([])
  const [bestProductsLoading, setBestProductsLoading] = React.useState(false)
  const [invoiceStatuses, setInvoiceStatuses] = React.useState<{ id: string; name: string; color: string | null }[]>([])
  const [statusChanging, setStatusChanging] = React.useState<string | null>(null)
  const [hiddenGadgets, setHiddenGadgets] = React.useState<string[]>([])
  const clientsInitRef = React.useRef(true)
  const productsInitRef = React.useRef(true)

  const isVisible = React.useCallback((gadgetId: string) => !hiddenGadgets.includes(gadgetId), [hiddenGadgets])

  const refreshDashboard = React.useCallback(() => {
    fetch("/api/dashboard/summary")
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d && d.kpis) {
          setData(d)
          setBestClients(d.bestClients || [])
          setBestProducts(d.bestSellingProducts || [])
        }
      })
      .catch(() => {})
  }, [])

  const handleInvoiceStatusChange = React.useCallback(async (invoiceId: string, statusId: string, restock: boolean = false) => {
    setStatusChanging(invoiceId)
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status_id: statusId, restock }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || "Failed to update status")
      }
      refreshDashboard()
      window.dispatchEvent(new CustomEvent("invoice-status-changed"))
    } catch (e: any) {
      console.error("Status change error:", e)
    } finally {
      setStatusChanging(null)
    }
  }, [refreshDashboard])

  const openStatusChangeDialog = React.useCallback((invoice: any, newStatusId: string, newStatusName: string) => {
    const currentStatus = invoiceStatuses.find(s => s.id === invoice.status_id)
    setStatusChangeDialog({
      open: true,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoice_number,
      currentStatusName: currentStatus?.name || "Unknown",
      newStatusName,
      newStatusId,
    })
  }, [invoiceStatuses])

  React.useEffect(() => {
    fetch("/api/invoice-status")
      .then(r => r.ok ? r.json() : [])
      .then(d => setInvoiceStatuses(Array.isArray(d) ? d : d.statuses || []))
      .catch(() => {})
    // Load dashboard layout preferences
    fetch("/api/user-preferences")
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        const pref = (Array.isArray(data) ? data : []).find((p: any) => p.page_key === "dashboard_layout")
        if (pref?.column_visibility) {
          const cv = pref.column_visibility
          // New format: nested by section
          if (cv.overview?.hidden) {
            setHiddenGadgets(cv.overview.hidden)
          }
          // Legacy format: flat hidden array
          else if (cv.hidden) {
            setHiddenGadgets(cv.hidden)
          }
        }
      })
      .catch(() => {})
  }, [])

  React.useEffect(() => {
    fetch("/api/dashboard/summary")
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(d => {
        if (d.error || !d.kpis) {
          setError(d.error || "Invalid response")
        } else {
          setData(d)
          setBestClients(d.bestClients || [])
          setBestProducts(d.bestSellingProducts || [])
        }
      })
      .catch(e => {
        console.error("Dashboard fetch error:", e)
        setError(e.message || "Failed to load")
      })
      .finally(() => setLoading(false))
  }, [])

  React.useEffect(() => {
    if (clientsInitRef.current) { clientsInitRef.current = false; return }
    const period = clientPeriod === BEST_CLIENTS_NONE ? "all_time" : clientPeriod
    setBestClientsLoading(true)
    fetch(`/api/dashboard/best-clients?period=${period}`)
      .then(r => r.json())
      .then(d => { if (d.bestClients) setBestClients(d.bestClients) })
      .catch(() => {})
      .finally(() => setBestClientsLoading(false))
  }, [clientPeriod])

  React.useEffect(() => {
    if (productsInitRef.current) { productsInitRef.current = false; return }
    setBestProductsLoading(true)
    fetch(`/api/dashboard/best-products?period=${productsPeriod}`)
      .then(r => r.json())
      .then(d => { if (d.bestSellingProducts) setBestProducts(d.bestSellingProducts) })
      .catch(() => {})
      .finally(() => setBestProductsLoading(false))
  }, [productsPeriod])

  // Payment method donut data (memoized, must be before early returns per Rules of Hooks)
  const { paymentDonutData, totalInvoicesForDonut } = React.useMemo(() => {
    if (!data) return { paymentDonutData: [], totalInvoicesForDonut: 0 }
    const pmStats = data.paymentMethodStats || []
    const colors = generateDonutColors(pmStats.length)
    const donutData = pmStats.map((pm, idx) => ({
      label: pm.method_name,
      value: pm.invoice_count,
      color: colors[idx],
    }))
    return {
      paymentDonutData: donutData,
      totalInvoicesForDonut: donutData.reduce((s, d) => s + d.value, 0),
    }
  }, [data])

  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Dashboard" }]} />
        <PageLoader message="Loading dashboard..." />
      </div>
    )
  }

  if (!data || error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Dashboard" }]} />
        <div className="flex flex-1 items-center justify-center p-8">
          <p className="text-muted-foreground">{error || "Failed to load dashboard data."}</p>
        </div>
      </div>
    )
  }

  const { kpis, currency } = data
  const monthChange = kpis.incomeLastMonth > 0
    ? ((kpis.incomeThisMonth - kpis.incomeLastMonth) / kpis.incomeLastMonth) * 100
    : null

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Dashboard" }]} />
      <div className="flex flex-1 flex-col gap-4 p-4">

        {/* ── KPI Grid ── */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {isVisible("kpi_unpaid") && <KpiCard
            title="Unpaid Invoices"
            value={formatCurrency(kpis.unpaid.total, currency)}
            subtitle={`${kpis.unpaid.count} invoice${kpis.unpaid.count !== 1 ? "s" : ""}`}
            icon={FileText}
            iconColor="text-amber-600"
            href="/invoices?filter=unpaid"
          />}
          {isVisible("kpi_overdue") && <KpiCard
            title="Overdue"
            value={formatCurrency(kpis.overdue.total, currency)}
            subtitle={`${kpis.overdue.count} invoice${kpis.overdue.count !== 1 ? "s" : ""}`}
            icon={AlertTriangle}
            iconColor="text-red-600"
            href="/invoices?filter=overdue"
          />}
          {isVisible("kpi_income") && <KpiCard
            title="Income This Month"
            value={formatCurrency(kpis.incomeThisMonth, currency)}
            trend={monthChange}
            trendLabel="vs last month"
            icon={DollarSign}
            iconColor="text-emerald-600"
            href="/dashboard/financial"
          />}
          {isVisible("kpi_yoy") && <KpiCard
            title="YoY Change"
            value={kpis.yoyChange !== null ? `${kpis.yoyChange > 0 ? "+" : ""}${kpis.yoyChange.toFixed(1)}%` : "N/A"}
            subtitle="vs same month last year"
            icon={TrendingUp}
            iconColor="text-blue-600"
            href="/dashboard/financial"
          />}
          {isVisible("kpi_inventory") && <KpiCard
            title="Inventory Value"
            value={formatCurrency(kpis.inventoryValue, currency)}
            subtitle="at cost"
            icon={Warehouse}
            iconColor="text-indigo-600"
            href="/dashboard/inventory"
          />}
          {isVisible("kpi_low_stock") && <KpiCard
            title="Low Stock"
            value={kpis.lowStockCount}
            subtitle="products below threshold"
            icon={Package}
            iconColor="text-amber-600"
            href="/inventory/stock?filter=low-stock"
          />}
          {isVisible("kpi_out_of_stock") && <KpiCard
            title="Out of Stock"
            value={kpis.criticalStockCount}
            subtitle="products with zero stock"
            icon={ShieldAlert}
            iconColor="text-red-600"
            href="/inventory/stock?filter=out-of-stock"
          />}
          {isVisible("kpi_clients") && <KpiCard
            title="Clients"
            value={data.clientStats?.active ?? kpis.totalClients}
            subtitle={
              data.clientStats
                ? `${data.clientStats.new_this_month > 0 ? `${data.clientStats.new_this_month} new this month` : "No new this month"}${data.clientStats.archived > 0 ? ` · ${data.clientStats.archived} archived` : ""}`
                : `${kpis.totalClients} active`
            }
            icon={Users}
            iconColor="text-violet-600"
            href="/clients"
          />}
        </div>

        {/* ── Invoice Summary + Products & Bundles ── */}
        {(isVisible("invoice_summary") || isVisible("products_bundles")) && <div className="grid gap-3 lg:grid-cols-2">
          {isVisible("invoice_summary") && <InvoiceSummaryCard
            totalInvoices={kpis.totalInvoices}
            unpaidCount={kpis.unpaid.count}
            overdueCount={kpis.overdue.count}
            currency={currency}
            unpaidTotal={kpis.unpaid.total}
            overdueTotal={kpis.overdue.total}
            statusBreakdown={data.invoiceStatusBreakdown}
          />}
          {isVisible("products_bundles") && <ProductsBundlesCard
            productStats={data.productStats || { total: 0, physical: 0, services: 0, digital: 0, out_of_stock: 0, low_stock: 0, archived: 0 }}
            bundleStats={data.bundleStats || { total: 0, active: 0, inactive: 0 }}
            topCategories={data.topCategories || []}
          />}
        </div>}

        {/* ── Row 2: Overdue + Cashflow + Quick Actions ── */}
        {(isVisible("overdue_clients") || isVisible("cashflow") || isVisible("quick_actions")) && <div className="grid gap-4 lg:grid-cols-4">
          {/* Overdue Clients */}
          {isVisible("overdue_clients") && <OverdueClientsCard
            clients={data.overdueClients}
            currency={currency}
            className="lg:col-span-2"
          />}

          {/* Cashflow */}
          {isVisible("cashflow") && <CashflowCard
            expected={data.cashflow.expected}
            overdue={data.cashflow.overdue}
            currency={currency}
          />}

          {/* Quick Actions */}
          {isVisible("quick_actions") && <QuickActions />}
        </div>}

        {/* ── Row 3: Recent Invoices + Best Selling Products ── */}
        {(isVisible("recent_invoices") || isVisible("best_products")) && <div className="grid gap-4 lg:grid-cols-2">
          {/* Recent Invoices */}
          {isVisible("recent_invoices") && <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <FileText className="size-4" />
                  Recent Invoices
                </CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/invoices">
                    View all <ArrowRight className="size-3.5 ml-1" />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {(data.recentInvoices?.length ?? 0) === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No invoices yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[100px]">Invoice</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                      <TableHead className="w-[40px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recentInvoices.map((inv) => {
                      const paidStatus = invoiceStatuses.find(s => s.name.toLowerCase() === "paid")
                      const cancelledStatus = invoiceStatuses.find(s => s.name.toLowerCase() === "cancelled")
                      const isPaid = inv.status_name?.toLowerCase() === "paid"
                      const isCancelled = inv.status_name?.toLowerCase() === "cancelled"
                      const isChanging = statusChanging === inv.id
                      return (
                        <TableRow
                          key={inv.id}
                          className="cursor-pointer hover:bg-accent/50"
                          onClick={() => { setPreviewInvoiceId(inv.id); setPreviewOpen(true) }}
                        >
                          <TableCell className="font-medium">
                            <span className="text-primary text-xs">{inv.invoice_number}</span>
                          </TableCell>
                          <TableCell className="text-sm truncate max-w-[150px]">{inv.client_name || "—"}</TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {formatCurrency(inv.total_amount, inv.currency_code || currency)}
                          </TableCell>
                          <TableCell className="text-right">
                            {inv.status_name ? (
                              <Badge variant="outline" className="text-[10px] font-medium px-1.5 py-0" style={getStatusStyle(inv.status_color)}>
                                {isChanging ? <Loader2 className="size-2.5 animate-spin mr-1" /> : null}
                                {inv.status_name}
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Draft</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right p-0 pr-2">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                                  <MoreHorizontal className="size-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-44">
                                <DropdownMenuLabel className="text-[11px]">Quick Actions</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-xs gap-2"
                                  onClick={(e) => { e.stopPropagation(); setPreviewInvoiceId(inv.id); setPreviewOpen(true) }}
                                >
                                  <Eye className="size-3.5" /> View Invoice
                                </DropdownMenuItem>
                                {!isPaid && paidStatus && (
                                  <DropdownMenuItem
                                    className="text-xs gap-2 text-emerald-600 dark:text-emerald-400"
                                    onClick={(e) => { e.stopPropagation(); openStatusChangeDialog(inv, paidStatus.id, paidStatus.name) }}
                                    disabled={isChanging}
                                  >
                                    <CheckCircle2 className="size-3.5" /> Mark as Paid
                                  </DropdownMenuItem>
                                )}
                                {!isCancelled && cancelledStatus && (
                                  <DropdownMenuItem
                                    className="text-xs gap-2 text-red-600 dark:text-red-400"
                                    onClick={(e) => { e.stopPropagation(); openStatusChangeDialog(inv, cancelledStatus.id, cancelledStatus.name) }}
                                    disabled={isChanging}
                                  >
                                    <XCircle className="size-3.5" /> Cancel Invoice
                                  </DropdownMenuItem>
                                )}
                                {invoiceStatuses.filter(s => s.id !== inv.status_id && s.name.toLowerCase() !== "paid" && s.name.toLowerCase() !== "cancelled").length > 0 && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuLabel className="text-[10px] text-muted-foreground">Change Status</DropdownMenuLabel>
                                    {invoiceStatuses
                                      .filter(s => s.id !== inv.status_id && s.name.toLowerCase() !== "paid" && s.name.toLowerCase() !== "cancelled")
                                      .map(s => (
                                        <DropdownMenuItem
                                          key={s.id}
                                          className="text-xs gap-2"
                                          onClick={(e) => { e.stopPropagation(); openStatusChangeDialog(inv, s.id, s.name) }}
                                          disabled={isChanging}
                                        >
                                          <div className="size-2 rounded-full shrink-0" style={{ backgroundColor: s.color || "#888" }} />
                                          {s.name}
                                        </DropdownMenuItem>
                                      ))
                                    }
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>}

          {/* Best Selling Products */}
          {isVisible("best_products") && <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <ShoppingBag className="size-4" />
                  Best Selling Products
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Select value={productsPeriod} onValueChange={setProductsPeriod}>
                    <SelectTrigger className="w-[120px] h-7 text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="7d">Last 7 days</SelectItem>
                      <SelectItem value="30d">Last 30 days</SelectItem>
                      <SelectItem value="this_month">This Month</SelectItem>
                      <SelectItem value="this_year">This Year</SelectItem>
                      <SelectItem value="all_time">All Time</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/products">
                      View all <ArrowRight className="size-3.5 ml-1" />
                    </Link>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {bestProductsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                </div>
              ) : bestProducts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No sales data yet.</p>
              ) : (
                <div className="space-y-1">
                  {bestProducts.map((p, idx) => {
                    const maxQty = bestProducts[0]?.qty_sold || 1
                    const barWidth = (p.qty_sold / maxQty) * 100
                    return (
                      <div
                        key={p.id}
                        className="flex items-center gap-3 py-2 px-1 rounded-lg hover:bg-accent/30 transition-colors group cursor-pointer"
                        onClick={() => router.push(`/products/${p.id}`)}
                      >
                        <span className="text-xs text-muted-foreground w-5 text-right shrink-0">#{idx + 1}</span>
                        <Avatar className="size-8 shrink-0 rounded-md">
                          {p.thumbnail_path && (
                            <AvatarImage src={p.thumbnail_path} className="object-cover rounded-md" />
                          )}
                          <AvatarFallback className="rounded-md text-[10px] bg-muted">
                            {p.name.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">{p.name}</p>
                          {p.sku && <p className="text-[10px] text-muted-foreground">{p.sku}</p>}
                        </div>
                        <div className="w-20 shrink-0">
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${barWidth}%` }} />
                          </div>
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0 w-16 text-right">
                          {p.qty_sold} sold
                        </span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground">
                              <MoreHorizontal className="size-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem className="text-xs gap-2" onClick={(e) => { e.stopPropagation(); router.push(`/products/${p.id}`) }}>
                              <Eye className="size-3.5" /> View Product
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-xs gap-2" onClick={(e) => { e.stopPropagation(); router.push(`/products/${p.id}#stock`) }}>
                              <Package className="size-3.5" /> Stock History
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-xs gap-2" onClick={(e) => { e.stopPropagation(); router.push(`/invoices/new?product=${p.id}`) }}>
                              <FileText className="size-3.5" /> Add to Invoice
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>}
        </div>}

        {/* ── Row 4: Best Clients + Payment Methods + Recent Activity ── */}
        {(isVisible("best_clients") || isVisible("payment_methods") || isVisible("recent_activity")) && <div className="grid gap-4 lg:grid-cols-3">
          {/* Best Clients */}
          {isVisible("best_clients") && <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Star className="size-4 text-amber-500" />
                  Best Clients
                </CardTitle>
                <Select value={clientPeriod} onValueChange={setClientPeriod}>
                  <SelectTrigger className="w-[110px] h-7 text-[11px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={BEST_CLIENTS_NONE}>All Time</SelectItem>
                    <SelectItem value="this_week">This Week</SelectItem>
                    <SelectItem value="this_month">This Month</SelectItem>
                    <SelectItem value="this_year">This Year</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {bestClientsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                </div>
              ) : bestClients.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No client data yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {bestClients.slice(0, 8).map((client, idx) => {
                    const maxRev = bestClients[0]?.total_revenue || 1
                    const barW = (client.total_revenue / maxRev) * 100
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2.5 py-1.5 px-1 rounded-md hover:bg-accent/30 transition-colors cursor-pointer group"
                        onClick={() => client.client_id ? router.push(`/clients/${client.client_id}`) : undefined}
                      >
                        <span className="text-[10px] text-muted-foreground w-4 text-right shrink-0">#{idx + 1}</span>
                        <Avatar className="size-7 shrink-0">
                          {client.client_thumbnail && (
                            <AvatarImage src={client.client_thumbnail} className="object-cover" />
                          )}
                          <AvatarFallback className="text-[10px] bg-muted">
                            {client.client_name.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate group-hover:text-primary transition-colors">
                            {client.client_name}
                          </p>
                          <p className="text-[10px] text-muted-foreground">{client.invoice_count} invoice{client.invoice_count !== 1 ? "s" : ""}</p>
                        </div>
                        <div className="w-14 shrink-0">
                          <div className="h-1 bg-muted rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${barW}%` }} />
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                          {formatCurrency(client.total_revenue, currency)}
                        </span>
                        {client.client_id && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="sm" className="h-5 w-5 p-0 text-muted-foreground hover:text-foreground">
                                <MoreHorizontal className="size-3" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem className="text-xs gap-2" onClick={(e) => { e.stopPropagation(); router.push(`/clients/${client.client_id}`) }}>
                                <Eye className="size-3.5" /> View Client
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-xs gap-2" onClick={(e) => { e.stopPropagation(); router.push(`/invoices/new?client=${client.client_id}`) }}>
                                <Send className="size-3.5" /> Send Invoice
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>}

          {/* Payment Methods Donut */}
          {isVisible("payment_methods") && <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <CreditCard className="size-4" />
                Invoices by Payment Method
              </CardTitle>
            </CardHeader>
            <CardContent>
              <InteractiveDonutChart
                data={paymentDonutData}
                totalLabel="Invoices"
              />
            </CardContent>
          </Card>}

          {/* Recent Activity (compact) */}
          {isVisible("recent_activity") && <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <BarChart3 className="size-4" />
                  Recent Activity
                </CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/logs">
                    View all <ArrowRight className="size-3.5 ml-1" />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {data.recentActivity.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No recent activity.</p>
              ) : (
                <div className="divide-y">
                  {data.recentActivity.map((entry) => (
                    <div
                      key={entry.id}
                      className="cursor-pointer hover:bg-accent/30 rounded-md transition-colors -mx-1 px-1"
                      onClick={() => { setLogToView(entry); setLogDialogOpen(true) }}
                    >
                      <ActivityItem
                        action={entry.action}
                        details={entry.details ?? null}
                        createdAt={entry.created_at}
                        userName={entry.user_name}
                        userThumbnail={entry.user_thumbnail ?? null}
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>}
        </div>}
      </div>

      <InvoicePreviewDrawer
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        invoiceId={previewInvoiceId}
      />

      <ViewLogDialog
        open={logDialogOpen}
        onOpenChange={setLogDialogOpen}
        log={logToView}
        formatAction={formatAction}
      />

      {statusChangeDialog && (
        <InvoiceStatusChangeDialog
          open={statusChangeDialog.open}
          onOpenChange={(open) => !open && setStatusChangeDialog(null)}
          invoiceId={statusChangeDialog.invoiceId}
          invoiceNumber={statusChangeDialog.invoiceNumber}
          currentStatusName={statusChangeDialog.currentStatusName}
          newStatusName={statusChangeDialog.newStatusName}
          newStatusId={statusChangeDialog.newStatusId}
          onConfirm={(statusId, restock) => handleInvoiceStatusChange(statusChangeDialog.invoiceId, statusId, restock)}
        />
      )}
    </div>
  )
}
