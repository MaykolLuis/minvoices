"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/page-header"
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
  Tabs, TabsList, TabsTrigger,
} from "@/components/ui/tabs"
import {
  BarChart3, Search, Package, Users, DollarSign, TrendingUp,
  FileText, Download, ShoppingCart, ArrowRight,
  Loader2, XIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

// ── Types ──

interface SearchResult {
  id: string
  name: string
  subtitle?: string
  image?: string
}

interface ProductReport {
  type: "product"
  currency: string
  year: string
  availableYears: number[]
  entity: {
    id: string; name: string; sku: string | null; description: string | null
    default_unit_price: number; cost_price: number | null; type: string
    track_inventory: number; stock_on_hand: number; image_path: string | null
    category_name: string | null; unit_name: string | null
  }
  summary: {
    total_qty: number; total_revenue: number; total_invoices: number
    unique_clients: number; avg_unit_price: number
    cogs: number; gross_profit: number; gross_margin: number
  }
  salesByMonth: { month_num: string; month_name: string; total_qty: number; revenue: number; invoice_count: number }[]
  topClients: { client_id: string | null; client_name: string; client_email: string | null; avatar_path: string | null; total_qty: number; revenue: number; invoice_count: number }[]
  recentInvoices: { id: string; invoice_number: string; created_at: string; total_amount: number; currency_code: string; client_name: string; client_avatar: string | null; status_name: string; status_color: string; quantity: number; unit_price: number; line_total: number }[]
}

interface ClientReport {
  type: "client"
  currency: string
  year: string
  availableYears: number[]
  entity: {
    id: string; name: string; company_name: string | null; email: string | null
    phone: string | null; image_path: string | null; city: string | null
    country: string | null; vat_number: string | null
  }
  summary: {
    total_revenue: number; total_invoices: number; avg_invoice_amount: number; unique_products: number
  }
  salesByMonth: { month_num: string; month_name: string; revenue: number; invoice_count: number }[]
  topProducts: { product_id: string | null; product_name: string; sku: string | null; image_path: string | null; total_qty: number; revenue: number; invoice_count: number }[]
  recentInvoices: { id: string; invoice_number: string; created_at: string; total_amount: number; currency_code: string; status_name: string; status_color: string }[]
}

type ReportData = ProductReport | ClientReport

function fmtC(amount: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)
}
function fmtS(amount: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount)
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

export default function GenerateReportPage() {
  const router = useRouter()

  // Search state
  const [searchType, setSearchType] = React.useState<"product" | "client">("product")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [searchResults, setSearchResults] = React.useState<SearchResult[]>([])
  const [searching, setSearching] = React.useState(false)
  const searchTimeout = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  // Report state
  const [selectedEntity, setSelectedEntity] = React.useState<SearchResult | null>(null)
  const [report, setReport] = React.useState<ReportData | null>(null)
  const [reportLoading, setReportLoading] = React.useState(false)
  const [reportError, setReportError] = React.useState<string | null>(null)
  const [year, setYear] = React.useState(new Date().getFullYear().toString())

  // Search products/clients
  React.useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current)
    if (!searchQuery.trim()) { setSearchResults([]); return }

    searchTimeout.current = setTimeout(async () => {
      setSearching(true)
      try {
        if (searchType === "product") {
          const res = await fetch(`/api/products?search=${encodeURIComponent(searchQuery)}`)
          if (res.ok) {
            const data = await res.json()
            const items = data.products || []
            setSearchResults(items.slice(0, 10).map((item: any) => ({
              id: item.id,
              name: item.name,
              subtitle: [item.sku, item.category_name].filter(Boolean).join(" · "),
              image: item.image_path || item.thumbnail_path || null,
            })))
          }
        } else {
          const res = await fetch(`/api/clients`)
          if (res.ok) {
            const data = await res.json()
            const allClients = data.clients || []
            const q = searchQuery.toLowerCase()
            const filtered = allClients.filter((c: any) =>
              c.name?.toLowerCase().includes(q) ||
              c.email?.toLowerCase().includes(q) ||
              c.company_name?.toLowerCase().includes(q)
            )
            setSearchResults(filtered.slice(0, 10).map((item: any) => ({
              id: item.id,
              name: item.name,
              subtitle: [item.email, item.company_name].filter(Boolean).join(" · "),
              image: item.image_path || item.thumbnail_path || null,
            })))
          }
        }
      } catch { /* ignore */ }
      finally { setSearching(false) }
    }, 300)

    return () => { if (searchTimeout.current) clearTimeout(searchTimeout.current) }
  }, [searchQuery, searchType])

  // Generate report
  const generateReport = React.useCallback(async (entityId: string, entityYear?: string) => {
    setReportLoading(true)
    setReportError(null)
    try {
      const y = entityYear || year
      const res = await fetch(`/api/reports/generate?type=${searchType}&id=${entityId}&year=${y}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setReport(data)
      if (data.year) setYear(data.year)
    } catch (e: any) {
      setReportError(e.message || "Failed to generate report")
    } finally {
      setReportLoading(false)
    }
  }, [searchType, year])

  const handleSelect = (entity: SearchResult) => {
    setSelectedEntity(entity)
    setSearchQuery("")
    setSearchResults([])
    generateReport(entity.id)
  }

  const handleYearChange = (newYear: string) => {
    setYear(newYear)
    if (selectedEntity) generateReport(selectedEntity.id, newYear)
  }

  const handleClear = () => {
    setSelectedEntity(null)
    setReport(null)
    setReportError(null)
    setSearchQuery("")
    setSearchResults([])
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Reports", href: "/reports/revenue" },
          { label: "Generate Report" },
        ]}
      />

      <div className="flex-1 p-6 space-y-6 max-w-6xl mx-auto w-full">
        {/* Search section */}
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <BarChart3 className="size-5" /> Generate Report
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Search for a product or client to generate a detailed report
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                {/* Type selector */}
                <div className="space-y-1.5">
                  <Label className="text-xs">Report Type</Label>
                  <Tabs value={searchType} onValueChange={(v) => { setSearchType(v as "product" | "client"); handleClear() }}>
                    <TabsList className="h-9">
                      <TabsTrigger value="product" className="gap-1.5 text-xs">
                        <Package className="size-3.5" /> Product
                      </TabsTrigger>
                      <TabsTrigger value="client" className="gap-1.5 text-xs">
                        <Users className="size-3.5" /> Client
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>

                {/* Search input */}
                <div className="flex-1 min-w-[280px] space-y-1.5 relative">
                  <Label className="text-xs">
                    {searchType === "product" ? "Search Products" : "Search Clients"}
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/60" />
                    <Input
                      value={selectedEntity ? selectedEntity.name : searchQuery}
                      onChange={(e) => {
                        if (selectedEntity) handleClear()
                        setSearchQuery(e.target.value)
                      }}
                      placeholder={searchType === "product" ? "Type a product name or SKU..." : "Type a client name or email..."}
                      className="ps-9 pe-9"
                    />
                    {(searchQuery || selectedEntity) && (
                      <button
                        type="button"
                        className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 hover:text-foreground"
                        onClick={handleClear}
                      >
                        <XIcon size={16} />
                      </button>
                    )}
                  </div>

                  {/* Search results dropdown */}
                  {searchQuery && !selectedEntity && (
                    <div className="absolute z-50 top-full left-0 right-0 mt-1 rounded-lg border bg-popover shadow-lg max-h-[300px] overflow-y-auto">
                      {searching ? (
                        <div className="flex items-center justify-center py-6">
                          <Loader2 className="size-4 animate-spin text-muted-foreground" />
                        </div>
                      ) : searchResults.length === 0 ? (
                        <div className="py-6 text-center text-sm text-muted-foreground">
                          No {searchType === "product" ? "products" : "clients"} found
                        </div>
                      ) : (
                        searchResults.map(item => (
                          <button
                            key={item.id}
                            type="button"
                            className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-accent/50 transition-colors border-b last:border-b-0"
                            onClick={() => handleSelect(item)}
                          >
                            <Avatar className={cn("size-8 shrink-0", searchType === "product" ? "rounded-md" : "")}>
                              {item.image && <AvatarImage src={item.image} className={cn("object-cover", searchType === "product" && "rounded-md")} />}
                              <AvatarFallback className={cn("text-[10px] bg-muted", searchType === "product" && "rounded-md")}>
                                {item.name.substring(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium truncate">{item.name}</p>
                              {item.subtitle && <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>}
                            </div>
                            <ArrowRight className="size-3.5 text-muted-foreground/50 shrink-0" />
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Year selector — only when report is loaded */}
                {report && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Year</Label>
                    <Select value={year} onValueChange={handleYearChange}>
                      <SelectTrigger className="w-[100px] h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(report.availableYears.length > 0 ? report.availableYears : [Number(year)]).map(y => (
                          <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Report content */}
        {reportLoading && (
          <div className="flex items-center justify-center py-16">
            <div className="text-center space-y-3">
              <Loader2 className="size-8 animate-spin text-muted-foreground mx-auto" />
              <p className="text-sm text-muted-foreground">Generating report...</p>
            </div>
          </div>
        )}

        {reportError && (
          <Card className="border-destructive/50">
            <CardContent className="p-6 text-center text-destructive text-sm">
              {reportError}
            </CardContent>
          </Card>
        )}

        {report && !reportLoading && report.type === "product" && (
          <ProductReportView report={report} router={router} />
        )}

        {report && !reportLoading && report.type === "client" && (
          <ClientReportView report={report} router={router} />
        )}

        {/* Empty state */}
        {!selectedEntity && !report && !reportLoading && (
          <div className="text-center py-20 space-y-4">
            <div className="mx-auto size-16 rounded-2xl bg-muted flex items-center justify-center">
              <Search className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="text-base font-medium">Select a product or client</p>
              <p className="text-sm text-muted-foreground mt-1">
                Use the search above to find a product or client and generate a detailed report
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Product Report View ──

function ProductReportView({ report, router }: { report: ProductReport; router: any }) {
  const { entity, summary, salesByMonth, topClients, recentInvoices, currency, year } = report
  const maxRevenue = Math.max(...salesByMonth.map(m => m.revenue), 1)

  return (
    <div className="space-y-6">
      {/* Entity header */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-4">
            <Avatar className="size-14 shrink-0 rounded-lg">
              {entity.image_path && <AvatarImage src={entity.image_path} className="object-cover rounded-lg" />}
              <AvatarFallback className="rounded-lg text-lg bg-muted">{entity.name.substring(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold truncate">{entity.name}</h3>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                {entity.sku && <Badge variant="outline" className="text-xs">{entity.sku}</Badge>}
                {entity.category_name && <Badge variant="secondary" className="text-xs">{entity.category_name}</Badge>}
                <Badge variant="secondary" className="text-xs capitalize">{entity.type}</Badge>
              </div>
            </div>
            <Button variant="outline" size="sm" className="shrink-0 gap-1.5" onClick={() => router.push(`/products/${entity.id}`)}>
              View Product <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={DollarSign} iconBg="bg-blue-50 dark:bg-blue-950/30" iconColor="text-blue-600" label="Revenue" value={fmtS(summary.total_revenue, currency)} />
        <KpiCard icon={ShoppingCart} iconBg="bg-purple-50 dark:bg-purple-950/30" iconColor="text-purple-600" label="Units Sold" value={String(summary.total_qty)} />
        <KpiCard icon={FileText} iconBg="bg-amber-50 dark:bg-amber-950/30" iconColor="text-amber-600" label="Invoices" value={String(summary.total_invoices)} />
        <KpiCard icon={TrendingUp} iconBg="bg-emerald-50 dark:bg-emerald-950/30" iconColor="text-emerald-600" label="Gross Margin"
          value={`${summary.gross_margin.toFixed(1)}%`}
          subtitle={`Profit: ${fmtS(summary.gross_profit, currency)}`}
        />
      </div>

      {/* Sales by month chart */}
      {salesByMonth.length > 0 && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">Monthly Sales ({year})</h4>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                exportCsv(`product-${entity.name}-monthly-${year}.csv`,
                  ["Month", "Qty", "Revenue", "Invoices"],
                  salesByMonth.map(m => [m.month_name, String(m.total_qty), m.revenue.toFixed(2), String(m.invoice_count)])
                )
              }}><Download className="size-3" /> CSV</Button>
            </div>
            <div className="space-y-2">
              {salesByMonth.map(m => (
                <div key={m.month_num} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-8 shrink-0">{m.month_name}</span>
                  <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${(m.revenue / maxRevenue) * 100}%` }} />
                  </div>
                  <span className="text-xs font-mono tabular-nums w-24 text-right shrink-0">{fmtC(m.revenue, currency)}</span>
                  <span className="text-[10px] text-muted-foreground w-10 text-right shrink-0">{m.total_qty} qty</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top clients */}
      {topClients.length > 0 && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">Top Clients ({year})</h4>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                exportCsv(`product-${entity.name}-clients-${year}.csv`,
                  ["Client", "Email", "Qty", "Revenue", "Invoices"],
                  topClients.map(c => [c.client_name, c.client_email || "", String(c.total_qty), c.revenue.toFixed(2), String(c.invoice_count)])
                )
              }}><Download className="size-3" /> CSV</Button>
            </div>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Client</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Qty</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Revenue</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Invoices</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topClients.map(c => (
                    <TableRow key={c.client_id || c.client_name}
                      className={cn(c.client_id && "cursor-pointer hover:bg-accent/50 transition-colors")}
                      onClick={() => c.client_id && router.push(`/clients/${c.client_id}`)}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-7 shrink-0">
                            {c.avatar_path && <AvatarImage src={c.avatar_path} />}
                            <AvatarFallback className="text-[9px] bg-muted">{c.client_name.substring(0, 2).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <span className="text-sm font-medium truncate block">{c.client_name}</span>
                            {c.client_email && <span className="text-xs text-muted-foreground truncate block">{c.client_email}</span>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{c.total_qty}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{fmtC(c.revenue, currency)}</TableCell>
                      <TableCell className="text-right tabular-nums">{c.invoice_count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent invoices */}
      {recentInvoices.length > 0 && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <h4 className="text-sm font-medium">Recent Invoices ({year})</h4>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Invoice</span></TableHead>
                    <TableHead className="h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Client</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Qty</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Line Total</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Date</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentInvoices.map(inv => (
                    <TableRow key={inv.id} className="cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => router.push(`/invoices/${inv.id}`)}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{inv.invoice_number}</span>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0" style={{ borderColor: inv.status_color, color: inv.status_color }}>{inv.status_name}</Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{inv.client_name}</TableCell>
                      <TableCell className="text-right tabular-nums">{inv.quantity}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{fmtC(inv.line_total, currency)}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">{inv.created_at?.slice(0, 10)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ── Client Report View ──

function ClientReportView({ report, router }: { report: ClientReport; router: any }) {
  const { entity, summary, salesByMonth, topProducts, recentInvoices, currency, year } = report
  const maxRevenue = Math.max(...salesByMonth.map(m => m.revenue), 1)

  return (
    <div className="space-y-6">
      {/* Entity header */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-4">
            <Avatar className="size-14 shrink-0">
              {entity.image_path && <AvatarImage src={entity.image_path} className="object-cover" />}
              <AvatarFallback className="text-lg bg-muted">{entity.name.substring(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold truncate">{entity.name}</h3>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground">
                {entity.company_name && <span>{entity.company_name}</span>}
                {entity.email && <span>{entity.email}</span>}
                {entity.city && <span>{entity.city}{entity.country ? `, ${entity.country}` : ""}</span>}
              </div>
            </div>
            <Button variant="outline" size="sm" className="shrink-0 gap-1.5" onClick={() => router.push(`/clients/${entity.id}`)}>
              View Client <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard icon={DollarSign} iconBg="bg-blue-50 dark:bg-blue-950/30" iconColor="text-blue-600" label="Total Revenue" value={fmtS(summary.total_revenue, currency)} />
        <KpiCard icon={FileText} iconBg="bg-purple-50 dark:bg-purple-950/30" iconColor="text-purple-600" label="Invoices" value={String(summary.total_invoices)} />
        <KpiCard icon={DollarSign} iconBg="bg-amber-50 dark:bg-amber-950/30" iconColor="text-amber-600" label="Avg Invoice" value={fmtC(summary.avg_invoice_amount, currency)} />
        <KpiCard icon={Package} iconBg="bg-emerald-50 dark:bg-emerald-950/30" iconColor="text-emerald-600" label="Unique Products" value={String(summary.unique_products)} />
      </div>

      {/* Sales by month chart */}
      {salesByMonth.length > 0 && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">Monthly Revenue ({year})</h4>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                exportCsv(`client-${entity.name}-monthly-${year}.csv`,
                  ["Month", "Revenue", "Invoices"],
                  salesByMonth.map(m => [m.month_name, m.revenue.toFixed(2), String(m.invoice_count)])
                )
              }}><Download className="size-3" /> CSV</Button>
            </div>
            <div className="space-y-2">
              {salesByMonth.map(m => (
                <div key={m.month_num} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-8 shrink-0">{m.month_name}</span>
                  <div className="flex-1 h-6 bg-muted rounded-full overflow-hidden">
                    <div className="h-full bg-purple-500 rounded-full transition-all" style={{ width: `${(m.revenue / maxRevenue) * 100}%` }} />
                  </div>
                  <span className="text-xs font-mono tabular-nums w-24 text-right shrink-0">{fmtC(m.revenue, currency)}</span>
                  <span className="text-[10px] text-muted-foreground w-10 text-right shrink-0">{m.invoice_count} inv</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Top products */}
      {topProducts.length > 0 && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium">Top Products Purchased ({year})</h4>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                exportCsv(`client-${entity.name}-products-${year}.csv`,
                  ["Product", "SKU", "Qty", "Revenue", "Invoices"],
                  topProducts.map(p => [p.product_name, p.sku || "", String(p.total_qty), p.revenue.toFixed(2), String(p.invoice_count)])
                )
              }}><Download className="size-3" /> CSV</Button>
            </div>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Product</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Qty</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Revenue</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Invoices</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topProducts.map(p => (
                    <TableRow key={p.product_id || p.product_name}
                      className={cn(p.product_id && "cursor-pointer hover:bg-accent/50 transition-colors")}
                      onClick={() => p.product_id && router.push(`/products/${p.product_id}`)}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-7 shrink-0 rounded-md">
                            {p.image_path && <AvatarImage src={p.image_path} className="object-cover rounded-md" />}
                            <AvatarFallback className="rounded-md text-[9px] bg-muted">{p.product_name.substring(0, 2).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <span className="text-sm font-medium truncate block">{p.product_name}</span>
                            {p.sku && <span className="text-xs text-muted-foreground truncate block">{p.sku}</span>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{p.total_qty}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{fmtC(p.revenue, currency)}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.invoice_count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent invoices */}
      {recentInvoices.length > 0 && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <h4 className="text-sm font-medium">Recent Invoices ({year})</h4>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Invoice</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Amount</span></TableHead>
                    <TableHead className="text-right h-9"><span className="uppercase text-[11px] font-semibold tracking-wider">Date</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentInvoices.map(inv => (
                    <TableRow key={inv.id} className="cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => router.push(`/invoices/${inv.id}`)}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{inv.invoice_number}</span>
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0" style={{ borderColor: inv.status_color, color: inv.status_color }}>{inv.status_name}</Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{fmtC(inv.total_amount, inv.currency_code || currency)}</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">{inv.created_at?.slice(0, 10)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ── Shared KPI Card ──

function KpiCard({ icon: Icon, iconBg, iconColor, label, value, subtitle }: {
  icon: any; iconBg: string; iconColor: string; label: string; value: string; subtitle?: string
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
            <p className="text-2xl font-bold tracking-tight mt-0.5">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          <div className={cn("rounded-lg p-2.5", iconBg, iconColor)}>
            <Icon className="size-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
