"use client"

import * as React from "react"
import Link from "next/link"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DollarSign,
  MapPin,
  Package,
  AlertTriangle,
  Info,
  ExternalLink,
  Pencil,
  TrendingUp,
} from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

// ─── Types ──────────────────────────────────────────────────────────

interface LocationRow {
  location_id: string
  location_name: string
  qty: number
  cost_value: number
  sales_value: number
}

interface StockValueData {
  product: {
    id: string
    name: string
    sku: string | null
    cost_price: number | null
    default_unit_price: number
    currency_code: string | null
  }
  business_currency_code: string
  totals: {
    total_qty: number
    total_cost_value: number
    total_sales_value: number
    missing_cost: boolean
  }
  by_location: LocationRow[]
  flags: {
    multi_currency_detected: boolean
  }
}

// ─── Helpers ────────────────────────────────────────────────────────

function formatCurrency(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return `${currency} ${value.toFixed(2)}`
  }
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)
}

// ─── Component ──────────────────────────────────────────────────────

interface StockValueSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  productId: string | null
  productName?: string
}

export function StockValueSheet({
  open,
  onOpenChange,
  productId,
  productName,
}: StockValueSheetProps) {
  const [data, setData] = React.useState<StockValueData | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (open && productId) {
      fetchData(productId)
    } else {
      setData(null)
      setError(null)
    }
  }, [open, productId])

  const fetchData = async (id: string) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/inventory/stock-value?product_id=${encodeURIComponent(id)}`)
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error || "Failed to fetch stock value")
      }
      const json: StockValueData = await res.json()
      setData(json)
    } catch (err: any) {
      setError(err.message || "Failed to load stock value")
    } finally {
      setLoading(false)
    }
  }

  const currency = data?.business_currency_code || "USD"

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <SheetTitle className="text-lg font-semibold truncate">
                {data?.product.name || productName || "Stock Value"}
              </SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                {data?.product.sku ? (
                  <span className="font-mono text-xs">{data.product.sku} · </span>
                ) : null}
                Inventory Value (Cost)
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="space-y-5 px-6 py-5">
              <Skeleton className="h-20 w-full rounded-md" />
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-16 w-full rounded-md" />
                <Skeleton className="h-16 w-full rounded-md" />
              </div>
              <Skeleton className="h-40 w-full rounded-md" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 px-6">
              <AlertTriangle className="h-8 w-8 text-destructive" />
              <p className="text-sm text-destructive text-center">{error}</p>
              <Button variant="outline" size="sm" onClick={() => productId && fetchData(productId)}>
                Retry
              </Button>
            </div>
          ) : !data ? (
            <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
              No data available
            </div>
          ) : (
            <div className="space-y-5 px-6 py-5">
              {/* Warning callouts */}
              {data.totals.missing_cost && (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-3">
                  <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-800 dark:text-amber-300 space-y-1">
                    <p>
                      <span className="font-medium">Missing cost price</span> — valuation will be 0 until cost is set.
                    </p>
                    <Link
                      href={`/products/${data.product.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                      onClick={() => onOpenChange(false)}
                    >
                      <Pencil className="size-3" />
                      Set cost price
                    </Link>
                  </div>
                </div>
              )}

              {data.flags.multi_currency_detected && (
                <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/30 px-4 py-3">
                  <AlertTriangle className="size-4 text-orange-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-orange-800 dark:text-orange-300">
                    <span className="font-medium">Multi-currency valuation not supported yet</span> — product is in {data.product.currency_code} but business uses {currency}. Only business currency is supported.
                  </p>
                </div>
              )}

              {/* Summary cards */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md border p-4 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <DollarSign className="size-3 text-muted-foreground" />
                      <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Stock Value</p>
                    </div>
                    <p className="text-xl font-bold tabular-nums truncate">{formatCurrency(data.totals.total_cost_value, currency)}</p>
                  </div>
                  <div className="rounded-md border p-4 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <TrendingUp className="size-3 text-muted-foreground" />
                      <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Sales Value</p>
                    </div>
                    <p className="text-xl font-bold tabular-nums truncate">{formatCurrency(data.totals.total_sales_value, currency)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md border p-3 space-y-1">
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Total Qty</p>
                    <p className="text-lg font-bold tabular-nums">{formatNumber(data.totals.total_qty)}</p>
                  </div>
                  <div className="rounded-md border p-3 space-y-1">
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Locations</p>
                    <p className="text-lg font-bold tabular-nums">{data.by_location.length}</p>
                  </div>
                </div>
              </div>

              {/* Potential margin */}
              {data.totals.total_cost_value > 0 && data.totals.total_sales_value > 0 && (
                <div className="flex items-center justify-between text-sm rounded-md border px-4 py-2.5 bg-muted/30">
                  <span className="text-muted-foreground">Potential margin</span>
                  <span className="font-semibold tabular-nums">
                    {formatCurrency(data.totals.total_sales_value - data.totals.total_cost_value, currency)}
                    <span className="text-xs text-muted-foreground ml-1.5">
                      ({((data.totals.total_sales_value - data.totals.total_cost_value) / data.totals.total_sales_value * 100).toFixed(1)}%)
                    </span>
                  </span>
                </div>
              )}

              {/* Price info */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Cost:</span>
                  {data.product.cost_price == null ? (
                    <Badge variant="outline" className="text-[11px] gap-1 text-amber-600 border-amber-200">
                      <AlertTriangle className="size-2.5" /> Missing
                    </Badge>
                  ) : data.product.cost_price === 0 ? (
                    <Badge variant="outline" className="text-[11px] gap-1 text-blue-500 border-blue-200">
                      <Info className="size-2.5" /> Zero
                    </Badge>
                  ) : (
                    <span className="font-medium tabular-nums">{formatCurrency(data.product.cost_price, currency)}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">Sales:</span>
                  {!data.product.default_unit_price ? (
                    <Badge variant="outline" className="text-[11px] gap-1 text-blue-500 border-blue-200">
                      <Info className="size-2.5" /> Zero
                    </Badge>
                  ) : (
                    <span className="font-medium tabular-nums">{formatCurrency(data.product.default_unit_price, currency)}</span>
                  )}
                </div>
                {data.flags.multi_currency_detected && data.product.currency_code && (
                  <span className="text-xs text-muted-foreground">({data.product.currency_code})</span>
                )}
              </div>

              <Separator />

              {/* Location breakdown table */}
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Breakdown by Location</p>
                {data.by_location.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
                    <Package className="size-8 opacity-30" />
                    <p className="text-sm">No stock balances found</p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead>Location</TableHead>
                          <TableHead className="text-right w-[70px]">Qty</TableHead>
                          <TableHead className="text-right w-[100px]">Cost Val.</TableHead>
                          <TableHead className="text-right w-[100px]">Sales Val.</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.by_location.map(loc => (
                          <TableRow key={loc.location_id}>
                            <TableCell className="py-2">
                              <div className="flex items-center gap-1.5">
                                <MapPin className="size-3.5 text-muted-foreground shrink-0" />
                                <span className="text-sm font-medium">{loc.location_name}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right tabular-nums py-2">
                              {formatNumber(loc.qty)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums py-2">
                              {formatCurrency(loc.cost_value, currency)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums py-2">
                              {formatCurrency(loc.sales_value, currency)}
                            </TableCell>
                          </TableRow>
                        ))}
                        {/* Totals row */}
                        <TableRow className="bg-muted/30 font-semibold hover:bg-muted/30">
                          <TableCell className="py-2">Total</TableCell>
                          <TableCell className="text-right tabular-nums py-2">{formatNumber(data.totals.total_qty)}</TableCell>
                          <TableCell className="text-right tabular-nums py-2">{formatCurrency(data.totals.total_cost_value, currency)}</TableCell>
                          <TableCell className="text-right tabular-nums py-2">{formatCurrency(data.totals.total_sales_value, currency)}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex items-center justify-between bg-background">
          <Button variant="outline" size="sm" asChild>
            <Link href="/inventory/valuation" onClick={() => onOpenChange(false)}>
              <ExternalLink className="mr-2 h-3.5 w-3.5" />
              Open Valuation Report
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
