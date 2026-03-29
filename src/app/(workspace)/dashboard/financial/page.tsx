"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { MiniBarChart } from "@/components/dashboard/mini-bar-chart"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { PageLoader } from "@/components/ui/page-loader"
import {
  DollarSign, TrendingUp, BarChart3, Users, PieChart,
  Calendar, CalendarRange, Info, MoreHorizontal, Eye,
  Send, ExternalLink, ArrowRight,
} from "lucide-react"

interface FinancialData {
  currency: string
  selectedYear: number
  availableYears: number[]
  monthlyRevenue: { month: string; total: number }[]
  compareMonthlyRevenue: { month: string; total: number }[] | null
  compareYear: number | null
  yearlyRevenue: { year: number; total: number }[]
  periodSummary: { thisWeek: number; thisMonth: number; thisQuarter: number; thisYear: number }
  periodBreakdowns: {
    week: { label: string; value: number }[]
    month: { label: string; value: number }[]
    quarter: { label: string; value: number }[]
    year: { label: string; value: number }[]
  }
  revenueByClient: {
    client_name: string
    client_id: string | null
    client_thumbnail: string | null
    client_email: string | null
    invoice_count: number
    total_revenue: number
  }[]
  grossProfit: {
    revenue: number
    cost: number
    profit: number
    margin: number
  }
  totalRevenue: number
  avgInvoiceValue: number
}

function fmt(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency", currency,
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount)
}

// Heat-map colors for monthly revenue: low = cool, high = warm
function getMonthColor(value: number, max: number, isCurrent: boolean): string {
  if (value === 0) return "bg-muted-foreground/20"
  if (isCurrent) return "bg-primary"
  const ratio = value / max
  if (ratio >= 0.8) return "bg-emerald-500"
  if (ratio >= 0.6) return "bg-emerald-400/80"
  if (ratio >= 0.4) return "bg-blue-500/70"
  if (ratio >= 0.2) return "bg-blue-400/60"
  return "bg-blue-300/50"
}

function getYearColor(value: number, max: number, isSelected: boolean): string {
  if (value === 0) return "bg-muted-foreground/20"
  if (isSelected) return "bg-primary"
  const ratio = value / max
  if (ratio >= 0.8) return "bg-emerald-500/80"
  if (ratio >= 0.5) return "bg-blue-500/60"
  return "bg-blue-400/40"
}

const NONE_VALUE = "__none__"

export default function FinancialPage() {
  const router = useRouter()
  const [data, setData] = React.useState<FinancialData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [year, setYear] = React.useState(String(new Date().getFullYear()))
  const [compareYear, setCompareYear] = React.useState<string>(NONE_VALUE)
  const [selectedPeriod, setSelectedPeriod] = React.useState<"week" | "month" | "quarter" | "year">("week")

  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ year })
      if (compareYear && compareYear !== NONE_VALUE) params.set("compareYear", compareYear)
      const res = await fetch(`/api/dashboard/financial?${params}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const d = await res.json()
      if (d.error || !d.monthlyRevenue) {
        setError(d.error || "Invalid response")
      } else {
        setData(d)
        setError(null)
      }
    } catch (e: any) {
      console.error("Financial fetch error:", e)
      setError(e.message || "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [year, compareYear])

  React.useEffect(() => { fetchData() }, [fetchData])

  if (loading && !data) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Financial" }]} />
        <PageLoader message="Loading financial data..." />
      </div>
    )
  }

  if (!data || error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Financial" }]} />
        <div className="flex flex-1 items-center justify-center p-8">
          <p className="text-muted-foreground">{error || "Failed to load financial data."}</p>
        </div>
      </div>
    )
  }

  const { currency, periodSummary } = data
  const currentMonth = new Date().getMonth()
  const maxMonthlyRev = Math.max(...data.monthlyRevenue.map(m => m.total), 1)
  const maxYearlyRev = Math.max(...data.yearlyRevenue.map(y => y.total), 1)

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Financial" }]} />
      <div className="flex flex-1 flex-col gap-4 p-4">

        {/* ── Summary KPIs + Period Summary (merged) ── */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Total Revenue</p>
                  <p className="text-2xl font-bold tracking-tight">{fmt(data.totalRevenue, currency)}</p>
                  <p className="text-xs text-muted-foreground">All time (paid invoices)</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-emerald-600"><DollarSign className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Avg Invoice</p>
                  <p className="text-2xl font-bold tracking-tight">{fmt(data.avgInvoiceValue, currency)}</p>
                  <p className="text-xs text-muted-foreground">Per paid invoice</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-blue-600"><BarChart3 className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Gross Profit</p>
                    <TooltipProvider delayDuration={0}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="size-3 text-muted-foreground/50 cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent className="text-xs max-w-[250px]">
                          <p className="font-medium mb-1">Gross Profit</p>
                          <p>Total revenue minus total cost of goods sold for this month. Shows how much profit you make after deducting the direct costs of producing your products.</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <p className="text-2xl font-bold tracking-tight">{fmt(data.grossProfit.profit, currency)}</p>
                  <p className="text-xs text-muted-foreground">This month (revenue − cost)</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-emerald-600"><TrendingUp className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Profit Margin</p>
                    <TooltipProvider delayDuration={0}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Info className="size-3 text-muted-foreground/50 cursor-help" />
                        </TooltipTrigger>
                        <TooltipContent className="text-xs max-w-[250px]">
                          <p className="font-medium mb-1">Profit Margin</p>
                          <p>Percentage of revenue that becomes profit after deducting costs. Formula: (Revenue - Cost) / Revenue × 100. Higher percentages indicate better profitability.</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                  <p className="text-2xl font-bold tracking-tight">{data.grossProfit.margin.toFixed(1)}%</p>
                  <p className="text-xs text-muted-foreground">Revenue: {fmt(data.grossProfit.revenue, currency)}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-amber-600"><PieChart className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Period Revenue Summary (dynamic with selector) ── */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="size-3.5 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Revenue by Period</span>
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="size-3 text-muted-foreground/50 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent className="text-xs max-w-[200px]">
                      Revenue from paid invoices grouped by time period. Select a period to see the breakdown.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <Select value={selectedPeriod} onValueChange={(v) => setSelectedPeriod(v as any)}>
                <SelectTrigger className="w-[120px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="week">This Week</SelectItem>
                  <SelectItem value="month">This Month</SelectItem>
                  <SelectItem value="quarter">This Quarter</SelectItem>
                  <SelectItem value="year">This Year</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {(() => {
              const breakdownData = data.periodBreakdowns[selectedPeriod]
              const periodTotals = {
                week: periodSummary.thisWeek,
                month: periodSummary.thisMonth,
                quarter: periodSummary.thisQuarter,
                year: periodSummary.thisYear,
              }
              const periodColors = {
                week: { text: "text-blue-600 dark:text-blue-400" },
                month: { text: "text-emerald-600 dark:text-emerald-400" },
                quarter: { text: "text-violet-600 dark:text-violet-400" },
                year: { text: "text-amber-600 dark:text-amber-400" },
              }
              const color = periodColors[selectedPeriod]
              const total = periodTotals[selectedPeriod]
              const maxVal = Math.max(...breakdownData.map(d => d.value), 1)
              const BAR_HEIGHT = 120
              
              // Determine current period index
              const now = new Date()
              let currentIdx = -1
              if (selectedPeriod === "week") {
                currentIdx = now.getDay() // 0-6 (Sun-Sat)
              } else if (selectedPeriod === "month") {
                // Current week of month (approximate)
                const weekOfMonth = Math.floor((now.getDate() - 1) / 7)
                currentIdx = Math.min(weekOfMonth, breakdownData.length - 1)
              } else if (selectedPeriod === "quarter") {
                // Current month within quarter (0-2)
                currentIdx = now.getMonth() % 3
              } else if (selectedPeriod === "year") {
                currentIdx = now.getMonth() // 0-11
              }
              
              // Calculate thresholds for high/medium/low
              const sortedValues = [...breakdownData.map(d => d.value)].sort((a, b) => b - a)
              const highThreshold = sortedValues[Math.floor(sortedValues.length * 0.25)] || 0
              const mediumThreshold = sortedValues[Math.floor(sortedValues.length * 0.5)] || 0
              
              function getBarColor(value: number, idx: number): string {
                if (idx === currentIdx) return "bg-cyan-500" // Current period
                if (value >= highThreshold && highThreshold > 0) return "bg-emerald-500" // High
                if (value >= mediumThreshold && mediumThreshold > 0) return "bg-blue-500" // Medium
                return "bg-slate-400" // Low
              }
              
              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 text-[9px]">
                      <div className="flex items-center gap-1">
                        <div className="size-2 rounded-full bg-emerald-500" />
                        <span className="text-muted-foreground">High</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="size-2 rounded-full bg-blue-500" />
                        <span className="text-muted-foreground">Medium</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="size-2 rounded-full bg-slate-400" />
                        <span className="text-muted-foreground">Low</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="size-2 rounded-full bg-cyan-500" />
                        <span className="text-muted-foreground">Current</span>
                      </div>
                    </div>
                    <p className={`text-2xl font-bold tracking-tight ${color.text}`}>{fmt(total, currency)}</p>
                  </div>
                  <div className="flex items-end gap-1" style={{ height: BAR_HEIGHT }}>
                    {breakdownData.map((item, idx) => {
                      const barH = maxVal > 0 ? Math.max((item.value / maxVal) * BAR_HEIGHT, 2) : 2
                      const barColor = getBarColor(item.value, idx)
                      return (
                        <TooltipProvider key={idx} delayDuration={0}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex-1 flex flex-col justify-end h-full cursor-default">
                                <div
                                  className={`w-full rounded-t-sm ${barColor} transition-all duration-300`}
                                  style={{ height: barH }}
                                />
                              </div>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="text-xs">
                              <p className="font-medium">{item.label}{idx === currentIdx ? " (Current)" : ""}</p>
                              <p className="text-muted-foreground">{fmt(item.value, currency)}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )
                    })}
                  </div>
                  <div className="flex justify-between text-[9px] text-muted-foreground">
                    <span>{breakdownData[0]?.label}</span>
                    <span>{breakdownData[breakdownData.length - 1]?.label}</span>
                  </div>
                </div>
              )
            })()}
          </CardContent>
        </Card>

        {/* ── Year Filter Row ── */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-muted-foreground" />
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-[120px] h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(data.availableYears.length > 0 ? data.availableYears : [new Date().getFullYear()]).map(y => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <CalendarRange className="size-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Compare with:</span>
            <Select value={compareYear} onValueChange={setCompareYear}>
              <SelectTrigger className="w-[120px] h-8 text-xs">
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE_VALUE}>None</SelectItem>
                {(data.availableYears.length > 0 ? data.availableYears : [new Date().getFullYear()])
                  .filter(y => String(y) !== year)
                  .map(y => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          {loading && <span className="text-[10px] text-muted-foreground animate-pulse">Updating...</span>}
        </div>

        {/* ── Charts Row ── */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Revenue by Month */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  Revenue by Month ({data.selectedYear})
                  {data.compareYear && (
                    <span className="text-muted-foreground font-normal ml-1">vs {data.compareYear}</span>
                  )}
                </CardTitle>
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="size-3.5 text-muted-foreground/50 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent className="text-xs max-w-[220px]">
                      Greener bars = higher revenue months. Current month is highlighted in primary color.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </CardHeader>
            <CardContent>
              {data.compareMonthlyRevenue ? (
                <div className="relative" style={{ height: 160 }}>
                  <MiniBarChart
                    data={data.monthlyRevenue.map((m, idx) => ({
                      label: m.month,
                      value: m.total,
                      color: getMonthColor(m.total, maxMonthlyRev, idx === currentMonth),
                    }))}
                    height={160}
                    formatValue={(v) => fmt(v, currency)}
                  />
                  <div className="absolute inset-0 pointer-events-none opacity-30">
                    <MiniBarChart
                      data={data.compareMonthlyRevenue.map((m) => ({
                        label: m.month,
                        value: m.total,
                        color: "bg-amber-500",
                      }))}
                      height={160}
                      formatValue={(v) => fmt(v, currency)}
                      showLabels={false}
                    />
                  </div>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center gap-1.5 text-xs">
                      <div className="size-2.5 rounded-sm bg-primary" />
                      <span className="text-muted-foreground">{data.selectedYear}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <div className="size-2.5 rounded-sm bg-amber-500/30" />
                      <span className="text-muted-foreground">{data.compareYear}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <MiniBarChart
                    data={data.monthlyRevenue.map((m, idx) => ({
                      label: m.month,
                      value: m.total,
                      color: getMonthColor(m.total, maxMonthlyRev, idx === currentMonth),
                    }))}
                    height={160}
                    formatValue={(v) => fmt(v, currency)}
                  />
                  <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                    <div className="flex items-center gap-1"><div className="size-2 rounded-sm bg-emerald-500" /> High</div>
                    <div className="flex items-center gap-1"><div className="size-2 rounded-sm bg-blue-500/70" /> Medium</div>
                    <div className="flex items-center gap-1"><div className="size-2 rounded-sm bg-blue-300/50" /> Low</div>
                    <div className="flex items-center gap-1"><div className="size-2 rounded-sm bg-primary" /> Current</div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Revenue by Year */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">Revenue by Year</CardTitle>
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="size-3.5 text-muted-foreground/50 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent className="text-xs max-w-[200px]">
                      Annual revenue comparison. Selected year is highlighted. Greener = higher revenue.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </CardHeader>
            <CardContent>
              <MiniBarChart
                data={data.yearlyRevenue.map((y) => ({
                  label: String(y.year),
                  value: y.total,
                  color: getYearColor(y.total, maxYearlyRev, y.year === data.selectedYear),
                }))}
                height={160}
                formatValue={(v) => fmt(v, currency)}
              />
            </CardContent>
          </Card>
        </div>

        {/* ── Revenue by Client ── */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Users className="size-4" />
                  Revenue by Client (Top 10)
                </CardTitle>
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="size-3.5 text-muted-foreground/50 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent className="text-xs max-w-[220px]">
                      Your top revenue-generating clients from paid invoices. Click a row to view the client or use the menu for quick actions.
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <Button variant="ghost" size="sm" className="text-xs gap-1 h-7" onClick={() => router.push("/clients")}>
                All clients <ArrowRight className="size-3" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {data.revenueByClient.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No paid invoice data yet.</p>
            ) : (
              <div className="space-y-1">
                {data.revenueByClient.map((client, idx) => {
                  const sharePct = data.totalRevenue > 0 ? (client.total_revenue / data.totalRevenue) * 100 : 0
                  const maxRev = data.revenueByClient[0]?.total_revenue || 1
                  const barW = (client.total_revenue / maxRev) * 100
                  return (
                    <div
                      key={idx}
                      className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-accent/30 transition-colors group cursor-pointer"
                      onClick={() => client.client_id ? router.push(`/clients/${client.client_id}`) : undefined}
                    >
                      <span className="text-[10px] text-muted-foreground w-5 text-right shrink-0">#{idx + 1}</span>
                      <Avatar className="size-8 shrink-0">
                        {client.client_thumbnail && (
                          <AvatarImage src={client.client_thumbnail} className="object-cover" />
                        )}
                        <AvatarFallback className="text-[10px] bg-muted">
                          {client.client_name.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                          {client.client_name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {client.invoice_count} invoice{client.invoice_count !== 1 ? "s" : ""}
                          {client.client_email && ` · ${client.client_email}`}
                        </p>
                      </div>
                      <div className="w-20 shrink-0">
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${barW}%` }} />
                        </div>
                      </div>
                      <span className="text-xs font-mono text-muted-foreground shrink-0 w-24 text-right">
                        {fmt(client.total_revenue, currency)}
                      </span>
                      <span className="text-[10px] text-muted-foreground shrink-0 w-10 text-right">
                        {sharePct.toFixed(1)}%
                      </span>
                      {client.client_id && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="sm" className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground">
                              <MoreHorizontal className="size-3.5" />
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
        </Card>
      </div>
    </div>
  )
}
