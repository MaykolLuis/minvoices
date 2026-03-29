"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
  DollarSign, TrendingUp, TrendingDown, Users,
  Download, AlertTriangle, BarChart3, PieChart, Info,
  ChevronLeft, ChevronRight,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface MarginData {
  currency: string
  year: number
  availableYears: number[]
  summary: {
    total_revenue: number; total_cogs: number; total_gross_profit: number
    total_invoices: number; products_with_cost: number; gross_margin_pct: number
  }
  costCoverage: { products_sold: number; products_with_cost: number }
  marginByMonth: { month_num: number; month_name: string; revenue: number; cogs: number; gross_profit: number; invoice_count: number }[]
  mostProfitable: ProductMargin[]
  worstMargin: ProductMargin[]
  profitByClient: ClientProfit[]
}

interface ProductMargin {
  product_name: string; product_id: string | null; sku: string | null
  image_path: string | null; cost_price: number | null; sell_price: number | null
  revenue: number; cogs: number; gross_profit: number; total_qty: number; invoice_count: number
}

interface ClientProfit {
  client_name: string; client_id: string | null; client_email: string | null
  avatar_path: string | null; revenue: number; cogs: number; gross_profit: number; invoice_count: number
}

function fmtC(amount: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)
}
function fmtS(amount: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount)
}
function mPct(revenue: number, gp: number) { return revenue > 0 ? (gp / revenue) * 100 : 0 }
function mColor(pct: number) {
  if (pct >= 50) return "text-emerald-600 dark:text-emerald-400"
  if (pct >= 30) return "text-blue-600 dark:text-blue-400"
  if (pct >= 10) return "text-amber-600 dark:text-amber-400"
  return "text-red-600 dark:text-red-400"
}
function mBg(pct: number) {
  if (pct >= 50) return "bg-emerald-500"
  if (pct >= 30) return "bg-blue-500"
  if (pct >= 10) return "bg-amber-500"
  return "bg-red-500"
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

type TabId = "overview" | "products" | "worst" | "clients"
const PAGE_SIZE = 10

function InfoTip({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={0}><Tooltip>
      <TooltipTrigger asChild>
        <Info className="size-3.5 text-muted-foreground/50 cursor-help shrink-0" />
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[220px] text-xs font-normal">
        {children}
      </TooltipContent>
    </Tooltip></TooltipProvider>
  )
}

export default function GrossMarginPage() {
  const router = useRouter()
  const [data, setData] = React.useState<MarginData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const currentYear = new Date().getFullYear().toString()
  const [year, setYear] = React.useState(currentYear)
  const [activeTab, setActiveTab] = React.useState<TabId>("overview")
  const [prodPage, setProdPage] = React.useState(0)
  const [worstPage, setWorstPage] = React.useState(0)
  const [clientPage, setClientPage] = React.useState(0)

  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/reports/margin?year=${year}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      setData(d)
      setError(null)
    } catch (e: any) { setError(e.message || "Failed to load") }
    finally { setLoading(false) }
  }, [year])

  React.useEffect(() => { fetchData() }, [fetchData])

  if (loading && !data) return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Gross Margin" }]} />
      <PageLoader message="Loading margin report..." />
    </div>
  )

  if (!data || error) return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Gross Margin" }]} />
      <div className="flex flex-1 items-center justify-center p-8">
        <p className="text-muted-foreground">{error || "Failed to load data."}</p>
      </div>
    </div>
  )

  const { currency, summary, costCoverage, marginByMonth, mostProfitable, worstMargin, profitByClient } = data
  const maxMonthRev = Math.max(...marginByMonth.map(m => m.revenue), 1)

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Reports" }, { label: "Gross Margin" }]} />
      <div className="flex flex-1 flex-col gap-4 p-4">

        {/* Filters + Tabs row */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Year</Label>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-[100px] h-9 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(data.availableYears.length > 0 ? data.availableYears : [parseInt(currentYear)]).map(y => (
                  <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {costCoverage.products_sold > 0 && costCoverage.products_with_cost < costCoverage.products_sold && (
            <div className="flex items-center gap-2 rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5">
              <AlertTriangle className="size-3.5 text-amber-600" />
              <span className="text-xs text-amber-700 dark:text-amber-400">
                {costCoverage.products_with_cost}/{costCoverage.products_sold} products have cost price set
              </span>
            </div>
          )}
          <div className="flex items-center rounded-md border bg-muted/30 p-0.5 gap-0.5 w-fit ml-auto">
            {([
              { id: "overview" as TabId, label: "Monthly", icon: BarChart3 },
              { id: "products" as TabId, label: "Most Profitable", icon: TrendingUp },
              { id: "worst" as TabId, label: "Worst Margin", icon: TrendingDown },
              { id: "clients" as TabId, label: "By Client", icon: Users },
            ]).map(t => (
              <button key={t.id} onClick={() => { setActiveTab(t.id); setProdPage(0); setWorstPage(0); setClientPage(0) }}
                className={cn("text-xs px-3 py-1.5 rounded-sm transition-colors font-medium flex items-center gap-1.5",
                  activeTab === t.id ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
                <t.icon className="size-3.5" />{t.label}
              </button>
            ))}
          </div>
        </div>

        {/* KPIs */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card><CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Revenue</p>
                  <InfoTip>Total sales revenue from paid/sent invoices for this year, calculated from invoice line items.</InfoTip>
                </div>
                <p className="text-2xl font-bold tracking-tight">{fmtS(summary.total_revenue, currency)}</p>
              </div>
              <div className="rounded-lg bg-blue-50 dark:bg-blue-950/30 p-2.5 text-blue-600"><DollarSign className="size-5" /></div>
            </div>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">COGS</p>
                  <InfoTip>Cost of Goods Sold — sum of (quantity × cost price) for all products sold. Products without a cost price are treated as zero cost.</InfoTip>
                </div>
                <p className="text-2xl font-bold tracking-tight">{fmtS(summary.total_cogs, currency)}</p>
              </div>
              <div className="rounded-lg bg-red-50 dark:bg-red-950/30 p-2.5 text-red-600"><TrendingDown className="size-5" /></div>
            </div>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gross Profit</p>
                  <InfoTip>Revenue minus COGS. The money left after deducting the direct cost of products sold.</InfoTip>
                </div>
                <p className="text-2xl font-bold tracking-tight">{fmtS(summary.total_gross_profit, currency)}</p>
              </div>
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 p-2.5 text-emerald-600"><TrendingUp className="size-5" /></div>
            </div>
          </CardContent></Card>
          <Card><CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gross Margin</p>
                  <InfoTip>Gross Profit as a percentage of Revenue. Higher is better — above 50% is excellent, 30-50% is good, below 10% needs attention.</InfoTip>
                </div>
                <p className={cn("text-2xl font-bold tracking-tight", mColor(summary.gross_margin_pct))}>{summary.gross_margin_pct.toFixed(1)}%</p>
              </div>
              <div className="rounded-lg bg-purple-50 dark:bg-purple-950/30 p-2.5 text-purple-600"><PieChart className="size-5" /></div>
            </div>
            <div className="mt-3 h-2 w-full bg-muted rounded-full overflow-hidden">
              <div className={cn("h-full rounded-full transition-all", mBg(summary.gross_margin_pct))} style={{ width: `${Math.min(summary.gross_margin_pct, 100)}%` }} />
            </div>
          </CardContent></Card>
        </div>

        {/* Overview Tab - Monthly margin chart */}
        {activeTab === "overview" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">Gross Margin by Month ({data.year})</h3>
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                exportCsv(`margin-by-month-${data.year}.csv`,
                  ["Month", "Revenue", "COGS", "Gross Profit", "Margin %", "Invoices"],
                  marginByMonth.map(m => [m.month_name, m.revenue.toFixed(2), m.cogs.toFixed(2), m.gross_profit.toFixed(2), mPct(m.revenue, m.gross_profit).toFixed(1), String(m.invoice_count)])
                )
              }}><Download className="size-3" /> CSV</Button>
            </div>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="h-10"><span className="uppercase text-xs font-semibold tracking-wider">Month</span></TableHead>
                    <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Revenue</span></TableHead>
                    <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">COGS</span></TableHead>
                    <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Gross Profit</span></TableHead>
                    <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Margin %</span></TableHead>
                    <TableHead className="h-10 w-[120px]"><span className="uppercase text-xs font-semibold tracking-wider">Visual</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {marginByMonth.map(m => {
                    const pct = mPct(m.revenue, m.gross_profit)
                    const revBar = (m.revenue / maxMonthRev) * 100
                    return (
                      <TableRow key={m.month_num}>
                        <TableCell className="font-medium">{m.month_name}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{fmtC(m.revenue, currency)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-red-600 dark:text-red-400">{fmtC(m.cogs, currency)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{fmtC(m.gross_profit, currency)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline" className={cn("font-mono text-xs tabular-nums", mColor(pct))}>{pct.toFixed(1)}%</Badge>
                        </TableCell>
                        <TableCell>
                          <TooltipProvider delayDuration={0}><Tooltip><TooltipTrigger asChild>
                            <div className="flex items-center gap-0.5 h-4">
                              <div className="h-full bg-blue-400 rounded-sm" style={{ width: `${revBar * 0.5}%`, minWidth: 2 }} />
                              <div className={cn("h-full rounded-sm", mBg(pct))} style={{ width: `${pct * 0.5}%`, minWidth: 2 }} />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent className="text-xs">
                            <p>Revenue: {fmtC(m.revenue, currency)}</p>
                            <p>Margin: {pct.toFixed(1)}%</p>
                          </TooltipContent></Tooltip></TooltipProvider>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
                <tfoot>
                  <tr className="border-t-2 bg-muted/30 font-semibold text-sm">
                    <td className="p-3">Total</td>
                    <td className="p-3 text-right font-mono tabular-nums">{fmtC(summary.total_revenue, currency)}</td>
                    <td className="p-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">{fmtC(summary.total_cogs, currency)}</td>
                    <td className="p-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{fmtC(summary.total_gross_profit, currency)}</td>
                    <td className="p-3 text-right"><Badge variant="outline" className={cn("font-mono text-xs", mColor(summary.gross_margin_pct))}>{summary.gross_margin_pct.toFixed(1)}%</Badge></td>
                    <td className="p-3" />
                  </tr>
                </tfoot>
              </Table>
            </div>
          </div>
        )}

        {/* Most Profitable Products Tab */}
        {activeTab === "products" && (() => {
          const totalPages = Math.ceil(mostProfitable.length / PAGE_SIZE)
          const paged = mostProfitable.slice(prodPage * PAGE_SIZE, (prodPage + 1) * PAGE_SIZE)
          return (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Most Profitable Products ({data.year})</h3>
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                  exportCsv(`most-profitable-${data.year}.csv`,
                    ["Product", "SKU", "Qty", "Revenue", "COGS", "Gross Profit", "Margin %"],
                    mostProfitable.map(p => [p.product_name, p.sku || "", String(p.total_qty), p.revenue.toFixed(2), p.cogs.toFixed(2), p.gross_profit.toFixed(2), mPct(p.revenue, p.gross_profit).toFixed(1)])
                  )
                }}><Download className="size-3" /> CSV</Button>
              </div>
              <ProductMarginTable products={paged} currency={currency} router={router} />
              {totalPages > 1 && <PaginationBar page={prodPage} totalPages={totalPages} total={mostProfitable.length} onPageChange={setProdPage} />}
            </div>
          )
        })()}

        {/* Worst Margin Tab */}
        {activeTab === "worst" && (() => {
          const totalPages = Math.ceil(worstMargin.length / PAGE_SIZE)
          const paged = worstMargin.slice(worstPage * PAGE_SIZE, (worstPage + 1) * PAGE_SIZE)
          return (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Worst Margin Products ({data.year})</h3>
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                  exportCsv(`worst-margin-${data.year}.csv`,
                    ["Product", "SKU", "Qty", "Revenue", "COGS", "Gross Profit", "Margin %"],
                    worstMargin.map(p => [p.product_name, p.sku || "", String(p.total_qty), p.revenue.toFixed(2), p.cogs.toFixed(2), p.gross_profit.toFixed(2), mPct(p.revenue, p.gross_profit).toFixed(1)])
                  )
                }}><Download className="size-3" /> CSV</Button>
              </div>
              {worstMargin.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No products with cost price data found.</p>
              ) : (
                <>
                  <ProductMarginTable products={paged} currency={currency} router={router} />
                  {totalPages > 1 && <PaginationBar page={worstPage} totalPages={totalPages} total={worstMargin.length} onPageChange={setWorstPage} />}
                </>
              )}
            </div>
          )
        })()}

        {/* Client Profit Tab */}
        {activeTab === "clients" && (() => {
          const totalPages = Math.ceil(profitByClient.length / PAGE_SIZE)
          const pagedClients = profitByClient.slice(clientPage * PAGE_SIZE, (clientPage + 1) * PAGE_SIZE)
          return (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Profit by Client ({data.year})</h3>
                <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => {
                  exportCsv(`profit-by-client-${data.year}.csv`,
                    ["Client", "Email", "Revenue", "COGS", "Gross Profit", "Margin %", "Invoices"],
                    profitByClient.map(c => [c.client_name, c.client_email || "", c.revenue.toFixed(2), c.cogs.toFixed(2), c.gross_profit.toFixed(2), mPct(c.revenue, c.gross_profit).toFixed(1), String(c.invoice_count)])
                  )
                }}><Download className="size-3" /> CSV</Button>
              </div>
              <div className="overflow-hidden rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="h-10"><span className="uppercase text-xs font-semibold tracking-wider">Client</span></TableHead>
                      <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Revenue</span></TableHead>
                      <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">COGS</span></TableHead>
                      <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Gross Profit</span></TableHead>
                      <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Margin</span></TableHead>
                      <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Invoices</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pagedClients.map(c => {
                      const pct = mPct(c.revenue, c.gross_profit)
                      return (
                        <TableRow key={c.client_id || c.client_name}
                          className={cn(c.client_id && "cursor-pointer hover:bg-accent/50 transition-colors")}
                          onClick={() => c.client_id && router.push(`/clients/${c.client_id}`)}>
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
                          <TableCell className="text-right font-mono tabular-nums">{fmtC(c.revenue, currency)}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums text-red-600 dark:text-red-400">{fmtC(c.cogs, currency)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{fmtC(c.gross_profit, currency)}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant="outline" className={cn("font-mono text-xs tabular-nums", mColor(pct))}>{pct.toFixed(1)}%</Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{c.invoice_count}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
            {totalPages > 1 && <PaginationBar page={clientPage} totalPages={totalPages} total={profitByClient.length} onPageChange={setClientPage} />}
          </div>
        )})()}

      </div>
    </div>
  )
}

function ProductMarginTable({ products, currency, router }: { products: ProductMargin[]; currency: string; router: any }) {
  const maxProfit = Math.max(...products.map(p => p.gross_profit), 1)
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableHead className="h-10"><span className="uppercase text-xs font-semibold tracking-wider">Product</span></TableHead>
            <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Qty</span></TableHead>
            <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Revenue</span></TableHead>
            <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">COGS</span></TableHead>
            <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Gross Profit</span></TableHead>
            <TableHead className="text-right h-10"><span className="uppercase text-xs font-semibold tracking-wider">Margin</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map((p, i) => {
            const pct = mPct(p.revenue, p.gross_profit)
            const barW = maxProfit > 0 ? (p.gross_profit / maxProfit) * 100 : 0
            return (
              <TableRow key={p.product_id || `${p.product_name}-${i}`}
                className={cn(p.product_id && "cursor-pointer hover:bg-accent/50 transition-colors")}
                onClick={() => p.product_id && router.push(`/products/${p.product_id}`)}>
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
                <TableCell className="text-right tabular-nums">{p.total_qty}</TableCell>
                <TableCell className="text-right font-mono tabular-nums">{fmtC(p.revenue, currency)}</TableCell>
                <TableCell className="text-right font-mono tabular-nums text-red-600 dark:text-red-400">{fmtC(p.cogs, currency)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden hidden sm:block">
                      <div className={cn("h-full rounded-full", mBg(pct))} style={{ width: `${Math.max(barW, 2)}%` }} />
                    </div>
                    <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{fmtC(p.gross_profit, currency)}</span>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <Badge variant="outline" className={cn("font-mono text-xs tabular-nums", mColor(pct))}>{pct.toFixed(1)}%</Badge>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

function PaginationBar({ page, totalPages, total, onPageChange }: { page: number; totalPages: number; total: number; onPageChange: (p: number) => void }) {
  const from = page * PAGE_SIZE + 1
  const to = Math.min((page + 1) * PAGE_SIZE, total)
  return (
    <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
      <span>{from}–{to} of {total}</span>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" className="size-7" disabled={page === 0} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="size-3.5" />
        </Button>
        <span className="px-2 tabular-nums">{page + 1} / {totalPages}</span>
        <Button variant="outline" size="icon" className="size-7" disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)}>
          <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}
