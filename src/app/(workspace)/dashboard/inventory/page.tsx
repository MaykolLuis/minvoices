"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Warehouse, Package, AlertTriangle, TrendingUp, Archive,
  ArrowUpDown, ArrowRight, MoreHorizontal, Eye, PackagePlus,
  ExternalLink,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { PageLoader } from "@/components/ui/page-loader"

type LowStockProduct = {
  id: string; name: string; sku: string | null
  stock_on_hand: number; low_stock_threshold: number
  image_path: string | null; unit_price: number | null; category_name: string | null
}

interface InventoryData {
  currency: string
  inventoryValue: { totalValue: number; totalQty: number; productCount: number }
  lowStockProducts: LowStockProduct[]
  outOfStockProducts: LowStockProduct[]
  topMovers: {
    id: string; name: string; sku: string | null
    unit_price: number | null; image_path: string | null
    qty_sold: number; qty_received: number; movement_count: number
  }[]
  staleProducts: {
    id: string; name: string; sku: string | null
    stock_on_hand: number; cost_price: number | null; unit_price: number | null
    image_path: string | null; last_movement_date: string | null
  }[]
  movementsChart: { date: string; qty_in: number; qty_out: number }[]
}

function fmt(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency", currency,
    minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).format(amount)
}

const CHART_RANGES = [
  { value: "7", label: "Last 7 Days" },
  { value: "30", label: "Last 30 Days" },
  { value: "90", label: "Last 90 Days" },
  { value: "365", label: "Last Year" },
]

export default function InventoryDashboardPage() {
  const router = useRouter()
  const [data, setData] = React.useState<InventoryData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [chartRange, setChartRange] = React.useState("30")
  const [stockFilter, setStockFilter] = React.useState<"all" | "low" | "out">("all")

  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/dashboard/inventory?days=${chartRange}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const d = await res.json()
      if (d.error || !d.inventoryValue) {
        setError(d.error || "Invalid response")
      } else {
        setData(d)
        setError(null)
      }
    } catch (e: any) {
      console.error("Inventory fetch error:", e)
      setError(e.message || "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [chartRange])

  React.useEffect(() => { fetchData() }, [fetchData])

  if (loading && !data) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Inventory" }]} />
        <PageLoader message="Loading inventory data..." />
      </div>
    )
  }

  if (!data || error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Inventory" }]} />
        <div className="flex flex-1 items-center justify-center p-8">
          <p className="text-muted-foreground">{error || "Failed to load inventory data."}</p>
        </div>
      </div>
    )
  }

  const { currency } = data

  // Compute chart bar heights
  const chartData = data.movementsChart
  const maxChartVal = Math.max(...chartData.map(x => Math.max(x.qty_in, x.qty_out)), 1)
  const chartBarHeight = 120

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Inventory" }]} />
      <div className="flex flex-1 flex-col gap-4 p-4">

        {/* ── Summary KPIs ── */}
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Inventory Value</p>
                  <p className="text-2xl font-bold tracking-tight">{fmt(data.inventoryValue.totalValue, currency)}</p>
                  <p className="text-xs text-muted-foreground">{data.inventoryValue.productCount} products · {data.inventoryValue.totalQty.toLocaleString()} units at cost</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-indigo-600"><Warehouse className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Low Stock</p>
                  <p className="text-2xl font-bold tracking-tight">{data.lowStockProducts.length}</p>
                  <p className="text-xs text-muted-foreground">products below threshold</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-amber-600"><AlertTriangle className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Stale Products</p>
                  <p className="text-2xl font-bold tracking-tight">{data.staleProducts.length}</p>
                  <p className="text-xs text-muted-foreground">No sales in 90+ days</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5 text-muted-foreground"><Archive className="size-5" /></div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ── Stock Movements Chart with time range selector + tooltips ── */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <ArrowUpDown className="size-4" />
                Stock Movements
              </CardTitle>
              <Select value={chartRange} onValueChange={setChartRange}>
                <SelectTrigger className="w-[150px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CHART_RANGES.map(r => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-3">
              <div className="flex items-center gap-1.5 text-xs">
                <div className="size-2.5 rounded-sm bg-emerald-500" />
                <span className="text-muted-foreground">In</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <div className="size-2.5 rounded-sm bg-red-400" />
                <span className="text-muted-foreground">Out</span>
              </div>
              {loading && <span className="text-[10px] text-muted-foreground animate-pulse ml-auto">Updating...</span>}
            </div>
            {chartData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No stock movements in this period.</p>
            ) : (
              <TooltipProvider delayDuration={50}>
                <div className="flex items-end gap-px" style={{ height: chartBarHeight }}>
                  {chartData.map((d, idx) => {
                    const inPx = Math.max((d.qty_in / maxChartVal) * chartBarHeight, 1)
                    const outPx = Math.max((d.qty_out / maxChartVal) * chartBarHeight, 1)
                    return (
                      <Tooltip key={idx}>
                        <TooltipTrigger asChild>
                          <div className="flex-1 flex gap-px items-end h-full cursor-default">
                            <div className="flex-1 bg-emerald-500/80 rounded-t-sm transition-all" style={{ height: inPx }} />
                            <div className="flex-1 bg-red-400/80 rounded-t-sm transition-all" style={{ height: outPx }} />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="text-xs">
                          <p className="font-medium">{d.date}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-emerald-500 inline-block" /> In: {d.qty_in}</span>
                            <span className="flex items-center gap-1"><span className="size-2 rounded-sm bg-red-400 inline-block" /> Out: {d.qty_out}</span>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    )
                  })}
                </div>
              </TooltipProvider>
            )}
            {chartData.length > 0 && (
              <div className="flex justify-between mt-1 text-[9px] text-muted-foreground">
                <span>{chartData[0]?.date.slice(5)}</span>
                <span>{chartData[chartData.length - 1]?.date.slice(5)}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* ── Low Stock / Out of Stock Products with filter ── */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <AlertTriangle className="size-4 text-amber-500" />
                  Stock Alerts
                </CardTitle>
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-md border bg-muted/30 p-0.5 gap-0.5">
                    {(["all", "low", "out"] as const).map(f => {
                      const count = f === "all"
                        ? data.lowStockProducts.length + data.outOfStockProducts.length
                        : f === "low" ? data.lowStockProducts.length : data.outOfStockProducts.length
                      return (
                        <button
                          key={f}
                          onClick={() => setStockFilter(f)}
                          className={cn(
                            "text-[11px] px-2 py-1 rounded-sm transition-colors font-medium",
                            stockFilter === f
                              ? "bg-background shadow-sm text-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {f === "all" ? "All" : f === "low" ? "Low Stock" : "Out of Stock"}
                          {count > 0 && <span className="ml-1 text-[10px] opacity-60">({count})</span>}
                        </button>
                      )
                    })}
                  </div>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/inventory/stock">
                      View all <ArrowRight className="size-3.5 ml-1" />
                    </Link>
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {(() => {
                const filteredProducts = stockFilter === "low"
                  ? data.lowStockProducts
                  : stockFilter === "out"
                    ? data.outOfStockProducts
                    : [...data.lowStockProducts, ...data.outOfStockProducts.filter(o => !data.lowStockProducts.some(l => l.id === o.id))]
                if (filteredProducts.length === 0) {
                  return (
                    <p className="text-sm text-muted-foreground text-center py-6">
                      {stockFilter === "low" ? "No low stock products." : stockFilter === "out" ? "No out of stock products." : "All products are well-stocked."}
                    </p>
                  )
                }
                return (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-right">Stock</TableHead>
                        <TableHead className="text-right">{stockFilter === "out" ? "Status" : "Threshold"}</TableHead>
                        <TableHead className="w-[40px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProducts.slice(0, 10).map((p) => (
                        <TableRow key={p.id} className="cursor-pointer hover:bg-accent/30" onClick={() => router.push(`/inventory/stock?search=${encodeURIComponent(p.name)}`)}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Avatar className="size-7 shrink-0 rounded-md">
                                {p.image_path && <AvatarImage src={p.image_path} className="object-cover rounded-md" />}
                                <AvatarFallback className="rounded-md text-[9px] bg-muted">{p.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <span className="text-sm font-medium truncate block">{p.name}</span>
                                {p.sku && <span className="text-[10px] text-muted-foreground">({p.sku})</span>}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant={p.stock_on_hand <= 0 ? "default" : "outline"} className={cn(
                              "font-mono text-xs",
                              p.stock_on_hand <= 0 && "bg-red-600 text-white"
                            )}>
                              {p.stock_on_hand}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {p.stock_on_hand <= 0 ? (
                              <span className="text-xs text-red-600 dark:text-red-400 font-medium">Out of stock</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">{p.low_stock_threshold}</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground">
                                  <MoreHorizontal className="size-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push(`/products/${p.id}`) }}>
                                  <Eye className="size-3.5 mr-2" /> View Product
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push("/inventory/receive") }}>
                                  <PackagePlus className="size-3.5 mr-2" /> Receive Stock
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push(`/inventory/stock?search=${encodeURIComponent(p.name)}`) }}>
                                  <Package className="size-3.5 mr-2" /> View in Stock
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )
              })()}
            </CardContent>
          </Card>

          {/* ── Top Moving Products ── */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <TrendingUp className="size-4 text-emerald-500" />
                Top Moving Products ({CHART_RANGES.find(r => r.value === chartRange)?.label || "30 Days"})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.topMovers.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No stock movements in this period.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Sales Price</TableHead>
                      <TableHead className="text-right">Sold</TableHead>
                      <TableHead className="text-right">Received</TableHead>
                      <TableHead className="w-[40px]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.topMovers.map((p) => (
                      <TableRow key={p.id} className="cursor-pointer hover:bg-accent/30" onClick={() => router.push(`/inventory/stock?search=${encodeURIComponent(p.name)}`)}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="size-7 shrink-0 rounded-md">
                              {p.image_path && <AvatarImage src={p.image_path} className="object-cover rounded-md" />}
                              <AvatarFallback className="rounded-md text-[9px] bg-muted">{p.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-medium truncate">{p.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-muted-foreground">
                          {p.unit_price != null && p.unit_price > 0 ? fmt(p.unit_price, currency) : "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">{p.qty_sold}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{p.qty_received}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground" onClick={(e) => { e.stopPropagation(); router.push(`/products/${p.id}`) }}>
                            <ExternalLink className="size-3" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ── Stale Products with actions ── */}
        {data.staleProducts.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Archive className="size-4 text-muted-foreground" />
                  Products Not Sold in 90+ Days (with stock)
                </CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/products?filter=stale">
                    View all <ArrowRight className="size-3.5 ml-1" />
                  </Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Tied-up Value</TableHead>
                    <TableHead className="text-right">Cash on Hand</TableHead>
                    <TableHead className="text-right">Last Sale</TableHead>
                    <TableHead className="w-[40px]" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.staleProducts.map((p) => {
                    const tiedUp = p.cost_price != null && p.cost_price > 0
                      ? p.stock_on_hand * p.cost_price
                      : null
                    const cashOnHand = p.unit_price != null && p.unit_price > 0
                      ? p.stock_on_hand * p.unit_price
                      : null
                    return (
                      <TableRow key={p.id} className="cursor-pointer hover:bg-accent/30" onClick={() => router.push(`/inventory/stock?search=${encodeURIComponent(p.name)}`)}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="size-7 shrink-0 rounded-md">
                              {p.image_path && <AvatarImage src={p.image_path} className="object-cover rounded-md" />}
                              <AvatarFallback className="rounded-md text-[9px] bg-muted">{p.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-medium truncate">{p.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">{p.stock_on_hand}</TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {tiedUp != null ? fmt(tiedUp, currency) : (
                            <TooltipProvider delayDuration={0}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="text-muted-foreground cursor-help">—</span>
                                </TooltipTrigger>
                                <TooltipContent>No cost price set for this product</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {cashOnHand != null ? fmt(cashOnHand, currency) : (
                            <TooltipProvider delayDuration={0}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="text-muted-foreground cursor-help">—</span>
                                </TooltipTrigger>
                                <TooltipContent>No sales price set for this product</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {p.last_movement_date ? new Date(p.last_movement_date).toLocaleDateString() : "Never"}
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground">
                                <MoreHorizontal className="size-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push(`/products/${p.id}`) }}>
                                <Eye className="size-3.5 mr-2" /> View Product
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); router.push("/inventory/stock-take") }}>
                                <Package className="size-3.5 mr-2" /> Run Stock Take
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
