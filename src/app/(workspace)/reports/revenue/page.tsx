"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  DollarSign, BarChart3, TrendingUp, Users, Package,
  PieChart, X, Download, Receipt, Percent,
} from "lucide-react"
import { cn } from "@/lib/utils"

// ── Types ──

interface RevenueData {
  currency: string
  year: number
  summary: {
    total_revenue: number
    total_tax: number
    total_invoices: number
    unique_clients: number
  }
  revenueByMonth: { month_num: number; month_name: string; revenue: number; invoice_count: number }[]
  revenueByYear: { year: number; revenue: number; invoice_count: number }[]
  revenueByCategory: { category_name: string; category_id: string | null; revenue: number; invoice_count: number; total_qty: number }[]
  revenueByClient: { client_name: string; client_id: string | null; client_email: string | null; avatar_path: string | null; revenue: number; invoice_count: number }[]
  revenueByProduct: { product_name: string; product_id: string | null; sku: string | null; product_type: string | null; image_path: string | null; revenue: number; total_qty: number; invoice_count: number }[]
  revenueByTaxRate: { tax_rate: number; revenue: number; tax_collected: number; item_count: number; invoice_count: number }[]
  availableYears: number[]
}

interface FilterState {
  year: string
  dateFrom: Date | undefined
  dateTo: Date | undefined
  clientId: string
  categoryId: string
  productType: string
}

// ── Helpers ──

function fmt(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency", currency,
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount)
}

function fmtFull(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency", currency,
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(amount)
}

const PIE_COLORS = [
  "bg-blue-500", "bg-emerald-500", "bg-amber-500", "bg-purple-500",
  "bg-rose-500", "bg-cyan-500", "bg-indigo-500", "bg-orange-500",
  "bg-teal-500", "bg-pink-500",
]

function exportCsv(filename: string, headers: string[], rows: string[][]) {
  const csv = [headers.join(","), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n")
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}

// ── Component ──

export default function RevenueReportPage() {
  const router = useRouter()
  const [data, setData] = React.useState<RevenueData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [clients, setClients] = React.useState<{ id: string; name: string }[]>([])
  const [categories, setCategories] = React.useState<{ id: string; name: string }[]>([])

  const currentYear = new Date().getFullYear().toString()
  const [filters, setFilters] = React.useState<FilterState>({
    year: currentYear, dateFrom: undefined, dateTo: undefined, clientId: "", categoryId: "", productType: "",
  })
  const [activeTab, setActiveTab] = React.useState<"charts" | "clients" | "products" | "tax">("charts")

  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filters.year) params.set("year", filters.year)
      if (filters.dateFrom) params.set("from", format(filters.dateFrom, "yyyy-MM-dd"))
      if (filters.dateTo) params.set("to", format(filters.dateTo, "yyyy-MM-dd"))
      if (filters.clientId) params.set("client_id", filters.clientId)
      if (filters.categoryId) params.set("category_id", filters.categoryId)
      if (filters.productType) params.set("product_type", filters.productType)

      const res = await fetch(`/api/reports/revenue?${params}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      setData(d)
      setError(null)
    } catch (e: any) {
      setError(e.message || "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [filters])

  React.useEffect(() => { fetchData() }, [fetchData])

  // Fetch filter options
  React.useEffect(() => {
    fetch("/api/clients").then(r => r.ok ? r.json() : { clients: [] }).then(d => setClients(d.clients || [])).catch(() => {})
    fetch("/api/product-categories").then(r => r.ok ? r.json() : { categories: [] }).then(d => setCategories(d.categories || [])).catch(() => {})
  }, [])

  const hasActiveFilters = filters.dateFrom || filters.dateTo || filters.clientId || filters.categoryId || filters.productType
  const clearFilters = () => setFilters(prev => ({ ...prev, dateFrom: undefined, dateTo: undefined, clientId: "", categoryId: "", productType: "" }))

  if (loading && !data) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Revenue" }]} />
        <PageLoader message="Loading revenue report..." />
      </div>
    )
  }

  if (!data || error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Revenue" }]} />
        <div className="flex flex-1 items-center justify-center p-8">
          <p className="text-muted-foreground">{error || "Failed to load revenue data."}</p>
        </div>
      </div>
    )
  }

  const { currency, summary } = data

  // Chart computations
  const maxMonthRevenue = Math.max(...data.revenueByMonth.map(m => m.revenue), 1)
  const maxYearRevenue = Math.max(...data.revenueByYear.map(y => y.revenue), 1)
  const totalCategoryRevenue = data.revenueByCategory.reduce((s, c) => s + c.revenue, 0)

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Revenue" }]} />
      <div className="flex flex-1 flex-col gap-4 p-4">

        {/* ── Filters ── */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Year</Label>
                <Select value={filters.year} onValueChange={v => setFilters(prev => ({ ...prev, year: v }))}>
                  <SelectTrigger className="w-[100px] h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(data.availableYears.length > 0 ? data.availableYears : [parseInt(currentYear)]).map(y => (
                      <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <DatePicker
                label="From"
                value={filters.dateFrom}
                onValueChange={d => setFilters(prev => ({ ...prev, dateFrom: d }))}
                placeholder="Start date"
              />
              <DatePicker
                label="To"
                value={filters.dateTo}
                onValueChange={d => setFilters(prev => ({ ...prev, dateTo: d }))}
                placeholder="End date"
              />
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Client</Label>
                <Select value={filters.clientId || "__all__"} onValueChange={v => setFilters(prev => ({ ...prev, clientId: v === "__all__" ? "" : v }))}>
                  <SelectTrigger className="w-[180px] h-9 text-sm">
                    <SelectValue placeholder="All Clients" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Clients</SelectItem>
                    {clients.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Category</Label>
                <Select value={filters.categoryId || "__all__"} onValueChange={v => setFilters(prev => ({ ...prev, categoryId: v === "__all__" ? "" : v }))}>
                  <SelectTrigger className="w-[160px] h-9 text-sm">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Categories</SelectItem>
                    {categories.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Type</Label>
                <Select value={filters.productType || "__all__"} onValueChange={v => setFilters(prev => ({ ...prev, productType: v === "__all__" ? "" : v }))}>
                  <SelectTrigger className="w-[130px] h-9 text-sm">
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All Types</SelectItem>
                    <SelectItem value="physical">Physical</SelectItem>
                    <SelectItem value="service">Service</SelectItem>
                    <SelectItem value="digital">Digital</SelectItem>
                    <SelectItem value="fee">Fee</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-muted-foreground h-9">
                  <X className="size-3.5" /> Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ── Summary KPIs ── */}
        <div className="grid gap-3 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Revenue</p>
                  <p className="text-2xl font-bold tracking-tight">{fmt(summary.total_revenue, currency)}</p>
                  <p className="text-xs text-muted-foreground">{data.year}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-emerald-600"><DollarSign className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tax Collected</p>
                  <p className="text-2xl font-bold tracking-tight">{fmt(summary.total_tax, currency)}</p>
                  <p className="text-xs text-muted-foreground">from invoices</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-amber-600"><Percent className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Paid Invoices</p>
                  <p className="text-2xl font-bold tracking-tight">{summary.total_invoices}</p>
                  <p className="text-xs text-muted-foreground">avg {summary.total_invoices > 0 ? fmt(summary.total_revenue / summary.total_invoices, currency) : fmt(0, currency)}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-blue-600"><Receipt className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Unique Clients</p>
                  <p className="text-2xl font-bold tracking-tight">{summary.unique_clients}</p>
                  <p className="text-xs text-muted-foreground">paying customers</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-purple-600"><Users className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Tab navigation ── */}
        <div className="flex items-center rounded-md border bg-muted/30 p-0.5 gap-0.5 w-fit">
          {([
            { id: "charts" as const, label: "Charts", icon: BarChart3 },
            { id: "clients" as const, label: "By Client", icon: Users },
            { id: "products" as const, label: "By Product", icon: Package },
            { id: "tax" as const, label: "By Tax Rate", icon: Percent },
          ]).map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "text-xs px-3 py-1.5 rounded-sm transition-colors font-medium flex items-center gap-1.5",
                activeTab === tab.id
                  ? "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <tab.icon className="size-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── Charts Tab ── */}
        {activeTab === "charts" && (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Revenue by Month (Bar Chart) */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <BarChart3 className="size-4 text-blue-500" />
                  Revenue by Month ({data.year})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.revenueByMonth.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No revenue data for this period.</p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-end gap-1" style={{ height: 180 }}>
                      {Array.from({ length: 12 }, (_, i) => {
                        const month = data.revenueByMonth.find(m => m.month_num === i + 1)
                        const revenue = month?.revenue || 0
                        const height = maxMonthRevenue > 0 ? (revenue / maxMonthRevenue) * 160 : 0
                        const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
                        return (
                          <TooltipProvider key={i} delayDuration={0}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="flex-1 flex flex-col items-center justify-end gap-1">
                                  <div
                                    className={cn(
                                      "w-full rounded-t-sm transition-all",
                                      revenue > 0 ? "bg-blue-500/80 hover:bg-blue-500" : "bg-muted/40",
                                    )}
                                    style={{ height: Math.max(height, 2) }}
                                  />
                                  <span className="text-[9px] text-muted-foreground">{names[i]}</span>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent className="text-xs">
                                <p className="font-medium">{names[i]} {data.year}</p>
                                <p>{fmtFull(revenue, currency)}</p>
                                {month && <p className="text-muted-foreground">{month.invoice_count} invoices</p>}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Revenue by Year (Line-ish bar chart) */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="size-4 text-emerald-500" />
                  Revenue by Year
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.revenueByYear.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No data.</p>
                ) : (
                  <div className="space-y-2">
                    {data.revenueByYear.map((y, i) => {
                      const width = maxYearRevenue > 0 ? (y.revenue / maxYearRevenue) * 100 : 0
                      return (
                        <div key={y.year} className="flex items-center gap-3">
                          <span className={cn("text-sm font-mono w-12 shrink-0", y.year === data.year ? "font-bold" : "text-muted-foreground")}>{y.year}</span>
                          <div className="flex-1 h-7 bg-muted/30 rounded-sm overflow-hidden relative">
                            <div
                              className={cn("h-full rounded-sm transition-all", y.year === data.year ? "bg-emerald-500" : "bg-emerald-500/50")}
                              style={{ width: `${Math.max(width, 1)}%` }}
                            />
                            <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium">
                              {fmt(y.revenue, currency)}
                            </span>
                          </div>
                          <span className="text-xs text-muted-foreground w-14 text-right shrink-0">{y.invoice_count} inv</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Revenue by Category (Pie-like) */}
            <Card className="lg:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <PieChart className="size-4 text-purple-500" />
                  Revenue by Category ({data.year})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.revenueByCategory.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No category data.</p>
                ) : (
                  <div className="space-y-3">
                    {/* Visual bar breakdown */}
                    <div className="flex h-6 rounded-md overflow-hidden gap-0.5">
                      {data.revenueByCategory.map((c, i) => {
                        const pct = totalCategoryRevenue > 0 ? (c.revenue / totalCategoryRevenue) * 100 : 0
                        if (pct < 0.5) return null
                        return (
                          <TooltipProvider key={c.category_name} delayDuration={0}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div
                                  className={cn("h-full transition-opacity hover:opacity-80", PIE_COLORS[i % PIE_COLORS.length])}
                                  style={{ width: `${pct}%` }}
                                />
                              </TooltipTrigger>
                              <TooltipContent className="text-xs">
                                <p className="font-medium">{c.category_name}</p>
                                <p>{fmtFull(c.revenue, currency)} ({pct.toFixed(1)}%)</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )
                      })}
                    </div>
                    {/* Legend */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                      {data.revenueByCategory.map((c, i) => {
                        const pct = totalCategoryRevenue > 0 ? (c.revenue / totalCategoryRevenue) * 100 : 0
                        return (
                          <div key={c.category_name} className="flex items-center gap-1.5 text-xs">
                            <div className={cn("size-2.5 rounded-sm shrink-0", PIE_COLORS[i % PIE_COLORS.length])} />
                            <span className="text-muted-foreground">{c.category_name}</span>
                            <span className="font-medium">{fmt(c.revenue, currency)}</span>
                            <span className="text-muted-foreground/60">({pct.toFixed(1)}%)</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Clients Tab ── */}
        {activeTab === "clients" && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Users className="size-4 text-purple-500" />
                  Revenue by Client ({data.year})
                </CardTitle>
                {data.revenueByClient.length > 0 && (
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                    exportCsv(`revenue-by-client-${data.year}.csv`,
                      ["#", "Client", "Email", "Revenue", "Invoices", "Avg Invoice", "Share %"],
                      data.revenueByClient.map((c, i) => [
                        String(i + 1), c.client_name, c.client_email || "", c.revenue.toFixed(2),
                        String(c.invoice_count), c.invoice_count > 0 ? (c.revenue / c.invoice_count).toFixed(2) : "0",
                        summary.total_revenue > 0 ? ((c.revenue / summary.total_revenue) * 100).toFixed(1) : "0",
                      ])
                    )
                  }}>
                    <Download className="size-3" /> CSV
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {data.revenueByClient.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No client data for this period.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Invoices</TableHead>
                      <TableHead className="text-right">Avg Invoice</TableHead>
                      <TableHead className="text-right">Share</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.revenueByClient.map((c, i) => {
                      const pct = summary.total_revenue > 0 ? (c.revenue / summary.total_revenue) * 100 : 0
                      return (
                        <TableRow
                          key={c.client_id || c.client_name}
                          className={cn(c.client_id && "cursor-pointer hover:bg-accent/30")}
                          onClick={() => c.client_id && router.push(`/clients/${c.client_id}`)}
                        >
                          <TableCell className="text-xs text-muted-foreground w-8">{i + 1}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <Avatar className="size-8 shrink-0">
                                {c.avatar_path && <AvatarImage src={c.avatar_path} className="object-cover" />}
                                <AvatarFallback className="text-[10px] bg-muted">{c.client_name.substring(0, 2).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <span className="text-sm font-medium truncate block">{c.client_name}</span>
                                {c.client_email && <span className="text-xs text-muted-foreground truncate block">{c.client_email}</span>}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">{fmtFull(c.revenue, currency)}</TableCell>
                          <TableCell className="text-right text-sm">{c.invoice_count}</TableCell>
                          <TableCell className="text-right text-sm text-muted-foreground">
                            {c.invoice_count > 0 ? fmt(c.revenue / c.invoice_count, currency) : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                                <div className="h-full bg-purple-500 rounded-full" style={{ width: `${Math.min(pct, 100)}%` }} />
                              </div>
                              <span className="text-xs text-muted-foreground w-10 text-right">{pct.toFixed(1)}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── Products Tab ── */}
        {activeTab === "products" && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Package className="size-4 text-blue-500" />
                  Revenue by Product ({data.year})
                </CardTitle>
                {data.revenueByProduct.length > 0 && (
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                    exportCsv(`revenue-by-product-${data.year}.csv`,
                      ["#", "Product", "SKU", "Type", "Qty Sold", "Revenue", "Invoices", "Share %"],
                      data.revenueByProduct.map((p, i) => [
                        String(i + 1), p.product_name, p.sku || "", p.product_type || "", String(p.total_qty),
                        p.revenue.toFixed(2), String(p.invoice_count),
                        summary.total_revenue > 0 ? ((p.revenue / summary.total_revenue) * 100).toFixed(1) : "0",
                      ])
                    )
                  }}>
                    <Download className="size-3" /> CSV
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {data.revenueByProduct.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No product data for this period.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Qty Sold</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Invoices</TableHead>
                      <TableHead className="text-right">Share</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.revenueByProduct.map((p, i) => {
                      const pct = summary.total_revenue > 0 ? (p.revenue / summary.total_revenue) * 100 : 0
                      return (
                        <TableRow
                          key={p.product_id || p.product_name}
                          className={cn(p.product_id && "cursor-pointer hover:bg-accent/30")}
                          onClick={() => p.product_id && router.push(`/products/${p.product_id}`)}
                        >
                          <TableCell className="text-xs text-muted-foreground w-8">{i + 1}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <Avatar className="size-8 shrink-0 rounded-md">
                                {p.image_path && <AvatarImage src={p.image_path} className="object-cover rounded-md" />}
                                <AvatarFallback className="rounded-md text-[10px] bg-muted">{p.product_name.substring(0, 2).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <span className="text-sm font-medium truncate block">{p.product_name}</span>
                                {p.sku && <span className="text-xs text-muted-foreground truncate block">{p.sku}</span>}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {p.product_type && (
                              <Badge variant="outline" className="text-[10px]">{p.product_type}</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">{p.total_qty}</TableCell>
                          <TableCell className="text-right font-mono text-sm">{fmtFull(p.revenue, currency)}</TableCell>
                          <TableCell className="text-right text-sm">{p.invoice_count}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(pct, 100)}%` }} />
                              </div>
                              <span className="text-xs text-muted-foreground w-10 text-right">{pct.toFixed(1)}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {/* ── Tax Rate Tab ── */}
        {activeTab === "tax" && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Percent className="size-4 text-amber-500" />
                  Revenue by Tax Rate ({data.year})
                </CardTitle>
                {data.revenueByTaxRate.length > 0 && (
                  <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                    exportCsv(`revenue-by-tax-rate-${data.year}.csv`,
                      ["Tax Rate %", "Revenue (excl. tax)", "Tax Collected", "Items", "Invoices"],
                      data.revenueByTaxRate.map(t => [
                        String(t.tax_rate), t.revenue.toFixed(2), t.tax_collected.toFixed(2),
                        String(t.item_count), String(t.invoice_count),
                      ])
                    )
                  }}>
                    <Download className="size-3" /> CSV
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {data.revenueByTaxRate.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No tax data for this period.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tax Rate</TableHead>
                      <TableHead className="text-right">Revenue (excl. tax)</TableHead>
                      <TableHead className="text-right">Tax Collected</TableHead>
                      <TableHead className="text-right">Items</TableHead>
                      <TableHead className="text-right">Invoices</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.revenueByTaxRate.map((t) => (
                      <TableRow key={t.tax_rate}>
                        <TableCell>
                          <Badge variant="outline" className="font-mono">
                            {t.tax_rate}%
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">{fmtFull(t.revenue, currency)}</TableCell>
                        <TableCell className="text-right font-mono text-sm text-amber-600 dark:text-amber-400">{fmtFull(t.tax_collected, currency)}</TableCell>
                        <TableCell className="text-right text-sm">{t.item_count}</TableCell>
                        <TableCell className="text-right text-sm">{t.invoice_count}</TableCell>
                      </TableRow>
                    ))}
                    {/* Totals row */}
                    <TableRow className="font-medium border-t-2">
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right font-mono text-sm">{fmtFull(data.revenueByTaxRate.reduce((s, t) => s + t.revenue, 0), currency)}</TableCell>
                      <TableCell className="text-right font-mono text-sm text-amber-600 dark:text-amber-400">{fmtFull(data.revenueByTaxRate.reduce((s, t) => s + t.tax_collected, 0), currency)}</TableCell>
                      <TableCell className="text-right text-sm">{data.revenueByTaxRate.reduce((s, t) => s + t.item_count, 0)}</TableCell>
                      <TableCell className="text-right text-sm">{summary.total_invoices}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

      </div>
    </div>
  )
}
