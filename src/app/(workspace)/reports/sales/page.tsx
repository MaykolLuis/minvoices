"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet"
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover"
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command"
import {
  Receipt, Package, Download, TrendingUp, ChevronUp, ChevronDown,
  Calendar, Eye, ListFilterIcon, XIcon, CheckIcon, ChevronDownIcon,
  ChevronLeftIcon, ChevronRightIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

// ── Types ──

interface SalesData {
  currency: string
  year: number
  mode: "monthly" | "weekly"
  tab: "invoices" | "products"
  availableYears: number[]
  rows: SalesRow[]
}

interface SalesRow {
  month_num?: number
  week_num?: number
  week_start?: string
  period_label?: string
  invoice_count?: number
  total_amount: number
  unique_clients?: number
  paid_amount?: number
  paid_count?: number
  pending_count?: number
  unique_products?: number
  total_qty?: number
}

interface DetailInvoice {
  id: string; invoice_number: string; client_name: string; client_email: string | null
  total_amount: number; currency_code: string; created_at: string; due_date: string | null
  status_name: string; status_color: string; client_avatar: string | null
}

interface DetailProduct {
  product_name: string; product_id: string | null; sku: string | null
  image_path: string | null; total_qty: number; total_amount: number; invoice_count: number
}

// ── Helpers ──

function fmtCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency", currency,
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(amount)
}

function fmtShort(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency", currency,
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount)
}

function exportCsv(filename: string, headers: string[], rows: string[][]) {
  const csv = [headers.join(","), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n")
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}

type SortField = "period" | "count" | "amount" | "clients" | "qty" | "products"
type SortDir = "asc" | "desc"

// ── Component ──

export default function SalesReportPage() {
  const router = useRouter()
  const [data, setData] = React.useState<SalesData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const currentYear = new Date().getFullYear().toString()
  const [year, setYear] = React.useState(currentYear)
  const [mode, setMode] = React.useState<"monthly" | "weekly">("monthly")
  const [tab, setTab] = React.useState<"invoices" | "products">("invoices")

  // Sorting
  const [sortField, setSortField] = React.useState<SortField>("period")
  const [sortDir, setSortDir] = React.useState<SortDir>("asc")

  // Drill-down
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [drawerPeriod, setDrawerPeriod] = React.useState<number | null>(null)
  const [drawerLabel, setDrawerLabel] = React.useState("")
  const [drawerInvoices, setDrawerInvoices] = React.useState<DetailInvoice[]>([])
  const [drawerProducts, setDrawerProducts] = React.useState<DetailProduct[]>([])
  const [drawerLoading, setDrawerLoading] = React.useState(false)
  const [drawerCurrency, setDrawerCurrency] = React.useState("USD")

  // Drawer search/filter/pagination
  const DRAWER_PAGE_SIZE = 10
  const [drawerSearch, setDrawerSearch] = React.useState("")
  const [drawerStatusFilter, setDrawerStatusFilter] = React.useState("all")
  const [drawerPage, setDrawerPage] = React.useState(1)

  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ year, mode, tab })
      const res = await fetch(`/api/reports/sales?${params}`)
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
  }, [year, mode, tab])

  React.useEffect(() => { fetchData() }, [fetchData])

  // Drawer filtered + paginated data
  const drawerUniqueStatuses = React.useMemo(() => {
    const statuses = [...new Set(drawerInvoices.map(i => i.status_name).filter(Boolean))].sort()
    return [{ value: "all", label: "All statuses" }, ...statuses.map(s => ({ value: s, label: s }))]
  }, [drawerInvoices])

  const filteredDrawerInvoices = React.useMemo(() => {
    let items = drawerInvoices
    if (drawerStatusFilter !== "all") items = items.filter(i => i.status_name === drawerStatusFilter)
    if (drawerSearch.trim()) {
      const q = drawerSearch.toLowerCase()
      items = items.filter(i =>
        i.invoice_number?.toLowerCase().includes(q) ||
        i.client_name?.toLowerCase().includes(q) ||
        i.client_email?.toLowerCase().includes(q)
      )
    }
    return items
  }, [drawerInvoices, drawerStatusFilter, drawerSearch])

  const filteredDrawerProducts = React.useMemo(() => {
    let items = drawerProducts
    if (drawerSearch.trim()) {
      const q = drawerSearch.toLowerCase()
      items = items.filter(p =>
        p.product_name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q)
      )
    }
    return items
  }, [drawerProducts, drawerSearch])

  const drawerFiltered = tab === "invoices" ? filteredDrawerInvoices : filteredDrawerProducts
  const drawerTotalPages = Math.ceil(drawerFiltered.length / DRAWER_PAGE_SIZE)
  const drawerPagedInvoices = filteredDrawerInvoices.slice((drawerPage - 1) * DRAWER_PAGE_SIZE, drawerPage * DRAWER_PAGE_SIZE)
  const drawerPagedProducts = filteredDrawerProducts.slice((drawerPage - 1) * DRAWER_PAGE_SIZE, drawerPage * DRAWER_PAGE_SIZE)

  React.useEffect(() => { setDrawerPage(1) }, [drawerSearch, drawerStatusFilter])

  const openDrawer = async (period: number, label: string) => {
    setDrawerPeriod(period)
    setDrawerLabel(label)
    setDrawerOpen(true)
    setDrawerLoading(true)
    setDrawerInvoices([])
    setDrawerProducts([])
    setDrawerSearch("")
    setDrawerStatusFilter("all")
    setDrawerPage(1)
    try {
      const params = new URLSearchParams({ year, mode, tab, period: String(period) })
      const res = await fetch(`/api/reports/sales/details?${params}`)
      if (res.ok) {
        const d = await res.json()
        setDrawerCurrency(d.currency || "USD")
        if (tab === "invoices") setDrawerInvoices(d.invoices || [])
        else setDrawerProducts(d.products || [])
      }
    } catch { /* ignore */ }
    finally { setDrawerLoading(false) }
  }

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc")
    else { setSortField(field); setSortDir("asc") }
  }

  const SortIcon = ({ field }: { field: SortField }) => (
    sortField === field
      ? (sortDir === "asc" ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />)
      : <ChevronUp className="size-3 opacity-0 group-hover:opacity-30" />
  )

  // Sorted rows
  const sortedRows = React.useMemo(() => {
    if (!data) return []
    const rows = [...data.rows]
    rows.sort((a, b) => {
      let av = 0, bv = 0
      switch (sortField) {
        case "period": av = a.month_num || a.week_num || 0; bv = b.month_num || b.week_num || 0; break
        case "count": av = a.invoice_count || 0; bv = b.invoice_count || 0; break
        case "amount": av = a.total_amount; bv = b.total_amount; break
        case "clients": av = a.unique_clients || 0; bv = b.unique_clients || 0; break
        case "qty": av = a.total_qty || 0; bv = b.total_qty || 0; break
        case "products": av = a.unique_products || 0; bv = b.unique_products || 0; break
      }
      return sortDir === "asc" ? av - bv : bv - av
    })
    return rows
  }, [data, sortField, sortDir])

  // Totals
  const totals = React.useMemo(() => {
    if (!data) return null
    return {
      invoice_count: data.rows.reduce((s, r) => s + (r.invoice_count || 0), 0),
      total_amount: data.rows.reduce((s, r) => s + r.total_amount, 0),
      unique_clients: data.rows.reduce((s, r) => s + (r.unique_clients || 0), 0),
      total_qty: data.rows.reduce((s, r) => s + (r.total_qty || 0), 0),
      unique_products: data.rows.reduce((s, r) => s + (r.unique_products || 0), 0),
      paid_amount: data.rows.reduce((s, r) => s + (r.paid_amount || 0), 0),
      paid_count: data.rows.reduce((s, r) => s + (r.paid_count || 0), 0),
      pending_count: data.rows.reduce((s, r) => s + (r.pending_count || 0), 0),
    }
  }, [data])

  const handleExportCsv = () => {
    if (!data || !totals) return
    const currency = data.currency
    if (tab === "invoices") {
      exportCsv(`invoices-${mode}-${year}.csv`,
        ["Period", "Invoices", "Total Amount", "Paid Amount", "Paid", "Pending", "Clients"],
        data.rows.map(r => {
          const label = mode === "weekly" ? `Week ${r.week_num}` : (r.period_label || "")
          return [label, String(r.invoice_count || 0), (r.total_amount || 0).toFixed(2), (r.paid_amount || 0).toFixed(2),
            String(r.paid_count || 0), String(r.pending_count || 0), String(r.unique_clients || 0)]
        })
      )
    } else {
      exportCsv(`products-sold-${mode}-${year}.csv`,
        ["Period", "Products", "Qty Sold", "Revenue"],
        data.rows.map(r => {
          const label = mode === "weekly" ? `Week ${r.week_num}` : (r.period_label || "")
          return [label, String(r.unique_products || 0), String(r.total_qty || 0), (r.total_amount || 0).toFixed(2)]
        })
      )
    }
  }

  if (loading && !data) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Sales" }]} />
        <PageLoader message="Loading sales report..." />
      </div>
    )
  }

  if (!data || error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Sales" }]} />
        <div className="flex flex-1 items-center justify-center p-8">
          <p className="text-muted-foreground">{error || "Failed to load data."}</p>
        </div>
      </div>
    )
  }

  const { currency } = data

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Sales" }]} />
      <div className="flex flex-1 flex-col gap-4 p-4">

        {/* ── Filters ── */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Year</Label>
            <Select value={year} onValueChange={setYear}>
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
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Group By</Label>
            <div className="flex items-center rounded-md border bg-muted/30 p-0.5 gap-0.5">
              {(["monthly", "weekly"] as const).map(m => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "text-xs px-3 py-1.5 rounded-sm transition-colors font-medium",
                    mode === m ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {m === "monthly" ? "Monthly" : "Weekly"}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">View</Label>
            <div className="flex items-center rounded-md border bg-muted/30 p-0.5 gap-0.5">
              {([
                { id: "invoices" as const, label: "Invoices", icon: Receipt },
                { id: "products" as const, label: "Products Sold", icon: Package },
              ]).map(t => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "text-xs px-3 py-1.5 rounded-sm transition-colors font-medium flex items-center gap-1.5",
                    tab === t.id ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <t.icon className="size-3.5" />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ml-auto flex gap-2">
            <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5" onClick={handleExportCsv}>
              <Download className="size-3.5" /> Export CSV
            </Button>
          </div>
        </div>

        {/* ── Summary KPIs ── */}
        {totals && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {tab === "invoices" ? "Total Invoices" : "Total Qty Sold"}
                    </p>
                    <p className="text-2xl font-bold tracking-tight">
                      {tab === "invoices" ? totals.invoice_count : totals.total_qty}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-2.5 text-blue-600">
                    {tab === "invoices" ? <Receipt className="size-5" /> : <Package className="size-5" />}
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Amount</p>
                    <p className="text-2xl font-bold tracking-tight">{fmtShort(totals.total_amount, currency)}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-2.5 text-emerald-600"><TrendingUp className="size-5" /></div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {tab === "invoices" ? "Paid Amount" : "Unique Products"}
                    </p>
                    <p className="text-2xl font-bold tracking-tight">
                      {tab === "invoices" ? fmtShort(totals.paid_amount, currency) : totals.unique_products}
                    </p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-2.5 text-purple-600">
                    <Calendar className="size-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Data Table ── */}
        <div className="overflow-hidden rounded-lg border">
          {sortedRows.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">No data for {year}.</p>
          ) : tab === "invoices" ? (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="cursor-pointer group h-10" onClick={() => handleSort("period")}>
                    <span className="flex items-center gap-1 uppercase text-xs font-semibold tracking-wider">Period <SortIcon field="period" /></span>
                  </TableHead>
                  <TableHead className="text-right cursor-pointer group h-10" onClick={() => handleSort("count")}>
                    <span className="flex items-center justify-end gap-1 uppercase text-xs font-semibold tracking-wider">Invoices <SortIcon field="count" /></span>
                  </TableHead>
                  <TableHead className="text-right cursor-pointer group h-10" onClick={() => handleSort("amount")}>
                    <span className="flex items-center justify-end gap-1 uppercase text-xs font-semibold tracking-wider">Total Amount <SortIcon field="amount" /></span>
                  </TableHead>
                  <TableHead className="text-right h-10">
                    <span className="uppercase text-xs font-semibold tracking-wider">Paid</span>
                  </TableHead>
                  <TableHead className="text-right h-10">
                    <span className="uppercase text-xs font-semibold tracking-wider">Pending</span>
                  </TableHead>
                  <TableHead className="text-right cursor-pointer group h-10" onClick={() => handleSort("clients")}>
                    <span className="flex items-center justify-end gap-1 uppercase text-xs font-semibold tracking-wider">Clients <SortIcon field="clients" /></span>
                  </TableHead>
                  <TableHead className="w-[40px] h-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedRows.map((r) => {
                  const periodNum = r.month_num || r.week_num || 0
                  const label = mode === "weekly"
                    ? `Week ${r.week_num}${r.week_start ? ` (${r.week_start})` : ""}`
                    : (r.period_label || `Month ${r.month_num}`)
                  const barPct = totals && totals.total_amount > 0 ? (r.total_amount / totals.total_amount) * 100 : 0
                  return (
                    <TableRow
                      key={periodNum}
                      className="cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => openDrawer(periodNum, label)}
                    >
                      <TableCell className="font-medium">{label}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{r.invoice_count || 0}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden hidden sm:block">
                            <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(barPct, 100)}%` }} />
                          </div>
                          <span className="font-mono tabular-nums">{fmtCurrency(r.total_amount, currency)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="outline" className="font-mono text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 text-xs tabular-nums">{r.paid_count || 0}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {(r.pending_count || 0) > 0 ? (
                          <Badge variant="outline" className="font-mono text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800 text-xs tabular-nums">{r.pending_count}</Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.unique_clients || 0}</TableCell>
                      <TableCell>
                        <Eye className="size-3.5 text-muted-foreground/60" />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
              <tfoot>
                <tr className="border-t-2 bg-muted/30 font-semibold text-sm">
                  <td className="p-3">Total</td>
                  <td className="p-3 text-right font-mono tabular-nums">{totals?.invoice_count}</td>
                  <td className="p-3 text-right font-mono tabular-nums">{totals ? fmtCurrency(totals.total_amount, currency) : ""}</td>
                  <td className="p-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{totals?.paid_count}</td>
                  <td className="p-3 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">{totals?.pending_count}</td>
                  <td className="p-3 text-right tabular-nums">{totals?.unique_clients}</td>
                  <td className="p-3" />
                </tr>
              </tfoot>
            </Table>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="cursor-pointer group h-10" onClick={() => handleSort("period")}>
                    <span className="flex items-center gap-1 uppercase text-xs font-semibold tracking-wider">Period <SortIcon field="period" /></span>
                  </TableHead>
                  <TableHead className="text-right cursor-pointer group h-10" onClick={() => handleSort("products")}>
                    <span className="flex items-center justify-end gap-1 uppercase text-xs font-semibold tracking-wider">Products <SortIcon field="products" /></span>
                  </TableHead>
                  <TableHead className="text-right cursor-pointer group h-10" onClick={() => handleSort("qty")}>
                    <span className="flex items-center justify-end gap-1 uppercase text-xs font-semibold tracking-wider">Qty Sold <SortIcon field="qty" /></span>
                  </TableHead>
                  <TableHead className="text-right cursor-pointer group h-10" onClick={() => handleSort("amount")}>
                    <span className="flex items-center justify-end gap-1 uppercase text-xs font-semibold tracking-wider">Revenue <SortIcon field="amount" /></span>
                  </TableHead>
                  <TableHead className="w-[40px] h-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedRows.map((r) => {
                  const periodNum = r.month_num || r.week_num || 0
                  const label = mode === "weekly"
                    ? `Week ${r.week_num}${r.week_start ? ` (${r.week_start})` : ""}`
                    : (r.period_label || `Month ${r.month_num}`)
                  const barPct = totals && totals.total_amount > 0 ? (r.total_amount / totals.total_amount) * 100 : 0
                  return (
                    <TableRow
                      key={periodNum}
                      className="cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => openDrawer(periodNum, label)}
                    >
                      <TableCell className="font-medium">{label}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.unique_products || 0}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{r.total_qty || 0}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden hidden sm:block">
                            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.min(barPct, 100)}%` }} />
                          </div>
                          <span className="font-mono tabular-nums">{fmtCurrency(r.total_amount, currency)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Eye className="size-3.5 text-muted-foreground/60" />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
              <tfoot>
                <tr className="border-t-2 bg-muted/30 font-semibold text-sm">
                  <td className="p-3">Total</td>
                  <td className="p-3 text-right tabular-nums">{totals?.unique_products}</td>
                  <td className="p-3 text-right font-mono tabular-nums">{totals?.total_qty}</td>
                  <td className="p-3 text-right font-mono tabular-nums">{totals ? fmtCurrency(totals.total_amount, currency) : ""}</td>
                  <td className="p-3" />
                </tr>
              </tfoot>
            </Table>
          )}
        </div>

        {/* ── Row count footer ── */}
        {sortedRows.length > 0 && (
          <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
            <span>{sortedRows.length} {mode === "monthly" ? "months" : "weeks"} with data</span>
            <span>{tab === "invoices" ? `${totals?.invoice_count || 0} total invoices` : `${totals?.total_qty || 0} total units sold`}</span>
          </div>
        )}

      </div>

      {/* ── Drill-down Drawer ── */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
          {/* Header — matches Activity Logs design */}
          <SheetHeader className="px-6 py-5 border-b">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
                {tab === "invoices" ? <Receipt className="size-4 text-muted-foreground" /> : <Package className="size-4 text-muted-foreground" />}
              </div>
              <div>
                <SheetTitle className="text-lg font-semibold">
                  {drawerLabel} — {tab === "invoices" ? "Invoices" : "Products Sold"}
                </SheetTitle>
                <SheetDescription className="text-sm text-muted-foreground">
                  {tab === "invoices"
                    ? `${drawerInvoices.length} invoice${drawerInvoices.length !== 1 ? "s" : ""}`
                    : `${drawerProducts.length} product${drawerProducts.length !== 1 ? "s" : ""}`}
                  {" · "}{year}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {/* Search and filter bar */}
          {!drawerLoading && (drawerInvoices.length > 0 || drawerProducts.length > 0) && (
            <div className="px-6 py-3 border-b">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
                  <Input
                    value={drawerSearch}
                    onChange={(e) => setDrawerSearch(e.target.value)}
                    placeholder={tab === "invoices" ? "Search invoice or client..." : "Search product or SKU..."}
                    className={cn("peer min-w-60 ps-9", Boolean(drawerSearch) && "pe-9")}
                  />
                  {Boolean(drawerSearch) && (
                    <button
                      aria-label="Clear filter"
                      className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground"
                      onClick={() => setDrawerSearch("")}
                      type="button"
                    >
                      <XIcon aria-hidden="true" size={16} />
                    </button>
                  )}
                </div>

                {/* Status filter — invoices only */}
                {tab === "invoices" && drawerUniqueStatuses.length > 2 && (
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" role="combobox" className={cn("w-[160px] justify-between font-normal", drawerStatusFilter === "all" && "text-muted-foreground")}>
                        <span className="truncate">{drawerStatusFilter === "all" ? "All statuses" : drawerStatusFilter}</span>
                        <ChevronDownIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[200px] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search status..." />
                        <CommandList>
                          <CommandEmpty>No status found.</CommandEmpty>
                          <CommandGroup>
                            {drawerUniqueStatuses.map(opt => (
                              <CommandItem key={opt.value} value={opt.value} onSelect={(v: string) => setDrawerStatusFilter(v === drawerStatusFilter ? "all" : v)} keywords={[opt.label]}>
                                {opt.label}
                                {drawerStatusFilter === opt.value && <CheckIcon className="ml-auto h-4 w-4" />}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                )}
              </div>

              {(drawerStatusFilter !== "all" || drawerSearch) && (
                <div className="pt-3 border-t mt-3">
                  <Button variant="ghost" size="sm" onClick={() => { setDrawerStatusFilter("all"); setDrawerSearch("") }}>
                    <XIcon className="mr-1 h-4 w-4" /> Clear filters
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto">
            <div className="p-6">
              {drawerLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                </div>
              ) : tab === "invoices" ? (
                drawerPagedInvoices.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
                    <Receipt className="size-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">
                      {drawerSearch || drawerStatusFilter !== "all" ? "No invoices match your filters" : "No invoices found"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {drawerPagedInvoices.map(inv => (
                      <div
                        key={inv.id}
                        className="flex items-start gap-4 p-4 rounded-xl border bg-card hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => { setDrawerOpen(false); router.push(`/invoices/${inv.id}`) }}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium">{inv.invoice_number}</span>
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0" style={{ borderColor: inv.status_color, color: inv.status_color }}>{inv.status_name}</Badge>
                            </div>
                            <span className="text-sm font-mono font-medium whitespace-nowrap">{fmtCurrency(inv.total_amount, inv.currency_code || drawerCurrency)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Avatar className="size-5 shrink-0">
                                {inv.client_avatar && <AvatarImage src={inv.client_avatar} />}
                                <AvatarFallback className="text-[8px]">{inv.client_name?.substring(0, 2).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              <span className="text-xs text-muted-foreground truncate">{inv.client_name}</span>
                            </div>
                            <time className="text-xs text-muted-foreground whitespace-nowrap">{inv.created_at?.slice(0, 10)}</time>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                drawerPagedProducts.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
                    <Package className="size-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground">
                      {drawerSearch ? "No products match your search" : "No products found"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {drawerPagedProducts.map((p, i) => (
                      <div
                        key={p.product_id || `${p.product_name}-${i}`}
                        className={cn(
                          "flex items-start gap-4 p-4 rounded-xl border bg-card transition-colors",
                          p.product_id && "hover:bg-muted/50 cursor-pointer"
                        )}
                        onClick={() => {
                          if (p.product_id) { setDrawerOpen(false); router.push(`/products/${p.product_id}`) }
                        }}
                      >
                        <Avatar className="size-9 shrink-0 rounded-md">
                          {p.image_path && <AvatarImage src={p.image_path} className="object-cover rounded-md" />}
                          <AvatarFallback className="rounded-md text-[10px] bg-muted">{p.product_name.substring(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-sm font-medium truncate">{p.product_name}</span>
                            <span className="text-sm font-mono font-medium whitespace-nowrap">{fmtCurrency(p.total_amount, drawerCurrency)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            {p.sku ? <span className="text-xs text-muted-foreground">{p.sku}</span> : <span />}
                            <span className="text-xs text-muted-foreground whitespace-nowrap">{p.total_qty} sold · {p.invoice_count} inv</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>

          {/* Footer — pagination + actions */}
          <div className="border-t p-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {drawerFiltered.length > 0 && (
                <>
                  <span>{(drawerPage - 1) * DRAWER_PAGE_SIZE + 1}-{Math.min(drawerPage * DRAWER_PAGE_SIZE, drawerFiltered.length)} of {drawerFiltered.length}</span>
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="icon" className="h-8 w-8" disabled={drawerPage === 1} onClick={() => setDrawerPage(p => Math.max(1, p - 1))}>
                      <ChevronLeftIcon className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="h-8 w-8" disabled={drawerPage >= drawerTotalPages} onClick={() => setDrawerPage(p => Math.min(drawerTotalPages, p + 1))}>
                      <ChevronRightIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5" onClick={() => {
                if (tab === "invoices" && drawerInvoices.length > 0) {
                  exportCsv(`invoices-${drawerLabel.replace(/\s+/g, "-")}-${year}.csv`,
                    ["Invoice #", "Client", "Email", "Amount", "Status", "Date"],
                    drawerInvoices.map(inv => [
                      inv.invoice_number, inv.client_name, inv.client_email || "",
                      inv.total_amount.toFixed(2), inv.status_name, inv.created_at?.slice(0, 10) || "",
                    ])
                  )
                } else if (tab === "products" && drawerProducts.length > 0) {
                  exportCsv(`products-${drawerLabel.replace(/\s+/g, "-")}-${year}.csv`,
                    ["Product", "SKU", "Qty Sold", "Revenue", "Invoices"],
                    drawerProducts.map(p => [
                      p.product_name, p.sku || "", String(p.total_qty),
                      p.total_amount.toFixed(2), String(p.invoice_count),
                    ])
                  )
                }
              }}>
                <Download className="size-3" /> CSV
              </Button>
              <Button variant="outline" onClick={() => setDrawerOpen(false)}>Close</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
