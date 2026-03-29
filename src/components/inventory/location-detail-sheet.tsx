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
import { PageLoader } from "@/components/ui/page-loader"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  MapPin,
  Package,
  AlertTriangle,
  ExternalLink,
  DollarSign,
  TrendingUp,
  Download,
  FileText,
  Loader2,
} from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { LocationExportDialog } from "@/components/inventory/location-export-dialog"
import { fetchLocationExportData, exportLocationCsv } from "@/lib/location-export"
import { toast } from "sonner"

// ─── Types ──────────────────────────────────────────────────────────

interface ProductRow {
  product_id: string
  product_name: string
  sku: string | null
  image_path: string | null
  qty: number
  cost_price: number | null
  default_unit_price: number
  cost_value: number
  sales_value: number
  currency_mismatch: boolean
}

interface LocationDetailData {
  location: {
    id: string
    name: string
    code: string | null
    is_active: number
  }
  business_currency_code: string
  totals: {
    product_count: number
    total_qty: number
    total_cost_value: number
    total_sales_value: number
    missing_cost_count: number
    missing_price_count: number
    currency_mismatch_count: number
  }
  products: ProductRow[]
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

interface LocationDetailSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  locationId: string | null
  locationName?: string
}

export function LocationDetailSheet({
  open,
  onOpenChange,
  locationId,
  locationName,
}: LocationDetailSheetProps) {
  const [data, setData] = React.useState<LocationDetailData | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [exporting, setExporting] = React.useState<"csv" | null>(null)
  const [exportDialogOpen, setExportDialogOpen] = React.useState(false)

  React.useEffect(() => {
    if (open && locationId) {
      fetchData(locationId)
    } else {
      setData(null)
      setError(null)
    }
  }, [open, locationId])

  const fetchData = async (id: string) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/storage-locations/${id}/details`)
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error || "Failed to fetch location details")
      }
      const json: LocationDetailData = await res.json()
      setData(json)
    } catch (err: any) {
      setError(err.message || "Failed to load location details")
    } finally {
      setLoading(false)
    }
  }

  const currency = data?.business_currency_code || "USD"

  const handleExportCsv = async () => {
    if (!locationId) return
    setExporting("csv")
    try {
      const exportData = await fetchLocationExportData(locationId)
      exportLocationCsv(exportData)
      toast.success(`Exported ${exportData.products.length} products to CSV`)
    } catch { toast.error("Failed to export CSV") }
    setExporting(null)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-4xl p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <SheetTitle className="text-lg font-semibold truncate">
                {data?.location.name || locationName || "Location Details"}
              </SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                {data?.location.code ? (
                  <span className="font-mono text-xs">{data.location.code} · </span>
                ) : null}
                Inventory contents and valuation
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <PageLoader message="Loading location details..." />
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 px-6">
              <AlertTriangle className="h-8 w-8 text-destructive" />
              <p className="text-sm text-destructive text-center">{error}</p>
              <Button variant="outline" size="sm" onClick={() => locationId && fetchData(locationId)}>
                Retry
              </Button>
            </div>
          ) : !data ? (
            <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
              No data available
            </div>
          ) : (
            <div className="space-y-5 px-6 py-5">
              {/* Warnings */}
              {data.totals.currency_mismatch_count > 0 && (
                <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/30 px-4 py-3">
                  <AlertTriangle className="size-4 text-orange-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-orange-800 dark:text-orange-300">
                    <span className="font-medium">{data.totals.currency_mismatch_count} product{data.totals.currency_mismatch_count > 1 ? "s" : ""} with currency mismatch</span> — values shown as 0 for those items.
                  </p>
                </div>
              )}

              {data.totals.missing_cost_count > 0 && (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-3">
                  <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-amber-800 dark:text-amber-300">
                    <span className="font-medium">{data.totals.missing_cost_count} product{data.totals.missing_cost_count > 1 ? "s" : ""} missing cost price</span> — stock value will be 0 for those items.
                  </p>
                </div>
              )}

              {/* Summary cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md border p-3 space-y-1">
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Products</p>
                  <p className="text-lg font-bold tabular-nums">{data.totals.product_count}</p>
                </div>
                <div className="rounded-md border p-3 space-y-1">
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Total Qty</p>
                  <p className="text-lg font-bold tabular-nums">{formatNumber(data.totals.total_qty)}</p>
                </div>
                <div className="rounded-md border p-3 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="size-3 text-muted-foreground" />
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Stock Value</p>
                  </div>
                  <p className="text-lg font-bold tabular-nums truncate">{formatCurrency(data.totals.total_cost_value, currency)}</p>
                </div>
                <div className="rounded-md border p-3 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <TrendingUp className="size-3 text-muted-foreground" />
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Sales Value</p>
                  </div>
                  <p className="text-lg font-bold tabular-nums truncate">{formatCurrency(data.totals.total_sales_value, currency)}</p>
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

              <Separator />

              {/* Products table */}
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Products at this location</p>
                {data.products.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
                    <Package className="size-8 opacity-30" />
                    <p className="text-sm">No products stored here</p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead>Product</TableHead>
                          <TableHead className="text-right w-[70px]">Qty</TableHead>
                          <TableHead className="text-right w-[100px]">Cost Val.</TableHead>
                          <TableHead className="text-right w-[100px]">Sales Val.</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.products.map(p => (
                          <TableRow key={p.product_id}>
                            <TableCell className="py-2">
                              <div className="min-w-0">
                                <p className="text-sm font-medium truncate">{p.product_name}</p>
                                <div className="flex items-center gap-1.5">
                                  {p.sku && <span className="text-xs text-muted-foreground font-mono">{p.sku}</span>}
                                  {(p.cost_price == null || p.cost_price === 0) && (
                                    <Badge variant="outline" className="text-[10px] px-1 py-0 text-amber-600 border-amber-200">No cost</Badge>
                                  )}
                                  {p.currency_mismatch && (
                                    <Badge variant="outline" className="text-[10px] px-1 py-0 text-orange-600 border-orange-200">Currency</Badge>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-right tabular-nums py-2">
                              {formatNumber(p.qty)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums py-2">
                              {formatCurrency(p.cost_value, currency)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums py-2">
                              {formatCurrency(p.sales_value, currency)}
                            </TableCell>
                          </TableRow>
                        ))}
                        {/* Totals row */}
                        <TableRow className="bg-muted/30 font-semibold hover:bg-muted/30">
                          <TableCell className="py-2">Total ({data.products.length})</TableCell>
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
        <div className="border-t px-6 py-4 flex items-center justify-between gap-2 bg-background">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={!data || !!exporting}>
              {exporting === "csv" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-2 h-3.5 w-3.5" />}
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => setExportDialogOpen(true)} disabled={!data}>
              <FileText className="mr-2 h-3.5 w-3.5" />
              PDF
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/inventory/valuation" onClick={() => onOpenChange(false)}>
                <ExternalLink className="mr-2 h-3.5 w-3.5" />
                Valuation Report
              </Link>
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>

      {/* Export Configurator Dialog */}
      <LocationExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        locationId={locationId}
        locationName={data?.location.name || locationName}
      />
    </Sheet>
  )
}
