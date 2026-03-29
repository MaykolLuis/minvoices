"use client"

import * as React from "react"
import { format } from "date-fns"
import {
  type ColumnDef,
  type SortingState,
  type PaginationState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import {
  Loader2,
  DollarSign,
  Package,
  AlertTriangle,
  MapPin,
  Download,
  Warehouse,
  TrendingUp,
  Info,
  ChevronUpIcon,
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Columns3Icon,
  ShieldAlert,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { LocationFilterCombobox } from "@/components/ui/location-filter-combobox"

// ─── Types ──────────────────────────────────────────────────────────

interface LocationTotal {
  location_id: string
  location_name: string
  total_qty: number
  total_value: number
  missing_cost_count: number
  zero_cost_count: number
  product_count: number
}

interface BreakdownRow {
  product_id: string
  product_name: string
  sku: string | null
  cost_price: number | null
  currency_code: string | null
  location_id: string
  location_name: string
  qty: number
  value: number
  has_missing_cost: number
  has_zero_cost: number
}

interface ValuationData {
  currency: string
  overall: {
    total_qty: number
    total_value: number
    missing_cost_count: number
    zero_cost_count: number
    product_count: number
  }
  excluded_due_to_currency_count: number
  per_location: LocationTotal[]
  breakdown?: BreakdownRow[]
}

// ─── Helpers ────────────────────────────────────────────────────────

function formatCurrency(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
  } catch {
    return `${currency} ${value.toFixed(2)}`
  }
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)
}

// ─── Reusable stat card ─────────────────────────────────────────────

function StatCard({ icon: Icon, iconBg, iconColor, label, value }: {
  icon: React.ElementType
  iconBg: string
  iconColor: string
  label: string
  value: React.ReactNode
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-3">
          <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", iconBg)}>
            <Icon className={cn("size-5", iconColor)} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
            <p className="text-xl font-bold tabular-nums truncate xl:text-2xl">{value}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ─── Page ───────────────────────────────────────────────────────────

export default function InventoryValuationPage() {
  const tableId = React.useId()
  const [data, setData] = React.useState<ValuationData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [forbidden, setForbidden] = React.useState(false)

  // Filters
  const [locationFilter, setLocationFilter] = React.useState("all")
  const [showBreakdown, setShowBreakdown] = React.useState(false)
  const [hideZeroQty, setHideZeroQty] = React.useState(true)

  // Locations for filter dropdown
  const [locations, setLocations] = React.useState<{ id: string; name: string }[]>([])

  // Table preferences (for breakdown table)
  const prefs = useTablePreferences({ pageKey: "ws_inventory_valuation", defaultPageSize: 25 })

  // TanStack state (breakdown table)
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 25 })

  React.useEffect(() => {
    if (prefs.loaded) {
      setPagination(prev => ({ ...prev, pageSize: prefs.pageSize }))
      setColumnVisibility(prefs.columnVisibility)
    }
  }, [prefs.loaded, prefs.pageSize, prefs.columnVisibility])

  const fetchData = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    setForbidden(false)
    try {
      const params = new URLSearchParams()
      if (locationFilter !== "all") params.set("location_id", locationFilter)
      if (showBreakdown) params.set("include_breakdown", "1")
      if (hideZeroQty) params.set("hide_zero", "1")

      const res = await fetch(`/api/inventory/valuation?${params}`)
      if (res.status === 403) { setForbidden(true); return }
      if (!res.ok) throw new Error("Failed to fetch valuation data")
      const json: ValuationData = await res.json()
      setData(json)
    } catch (err: any) {
      setError(err.message || "Failed to load valuation data")
    } finally {
      setLoading(false)
    }
  }, [locationFilter, showBreakdown, hideZeroQty])

  // Fetch locations for filter
  React.useEffect(() => {
    fetch("/api/storage-locations")
      .then(r => r.ok ? r.json() : { locations: [] })
      .then(d => setLocations((d.locations || []).filter((l: any) => l.is_active)))
      .catch(() => {})
  }, [])

  React.useEffect(() => { fetchData() }, [fetchData])

  // ─── Breakdown TanStack table columns ─────────────────────────────

  const breakdownColumns = React.useMemo<ColumnDef<BreakdownRow>[]>(() => [
    {
      accessorKey: "product_name",
      header: "Product",
      enableHiding: false,
      size: 220,
      cell: ({ row }) => <span className="font-medium text-sm">{row.original.product_name}</span>,
    },
    {
      accessorKey: "sku",
      header: "SKU",
      size: 120,
      cell: ({ row }) => row.original.sku
        ? <code className="text-xs text-muted-foreground font-mono">{row.original.sku}</code>
        : <span className="text-muted-foreground text-xs">—</span>,
    },
    {
      accessorKey: "location_name",
      header: "Location",
      size: 160,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <MapPin className="size-3.5 text-muted-foreground" />
          <span className="text-sm">{row.original.location_name}</span>
        </div>
      ),
    },
    {
      accessorKey: "qty",
      header: () => <div className="text-right w-full">Qty</div>,
      size: 100,
      cell: ({ row }) => <div className="text-right tabular-nums">{formatNumber(row.original.qty)}</div>,
    },
    {
      accessorKey: "cost_price",
      header: () => <div className="text-right w-full">Cost Price</div>,
      size: 120,
      cell: ({ row }) => {
        const cp = row.original.cost_price
        if (cp == null) return <div className="text-right"><span className="text-amber-600 text-xs font-medium">Missing</span></div>
        if (cp === 0) return <div className="text-right"><span className="text-blue-500 text-xs font-medium">Zero</span></div>
        return <div className="text-right tabular-nums">{formatCurrency(cp, data?.currency || "USD")}</div>
      },
    },
    {
      accessorKey: "value",
      header: () => <div className="text-right w-full">Value</div>,
      size: 140,
      cell: ({ row }) => <div className="text-right tabular-nums font-medium">{formatCurrency(row.original.value, data?.currency || "USD")}</div>,
    },
    {
      id: "flags",
      header: () => <div className="text-center w-full">Flags</div>,
      size: 90,
      cell: ({ row }) => {
        if (row.original.has_missing_cost) {
          return (
            <div className="text-center">
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-0.5 text-amber-600 border-amber-200">
                <AlertTriangle className="size-2.5" />
                No cost
              </Badge>
            </div>
          )
        }
        if (row.original.has_zero_cost) {
          return (
            <div className="text-center">
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-0.5 text-blue-500 border-blue-200">
                <Info className="size-2.5" />
                Zero
              </Badge>
            </div>
          )
        }
        return null
      },
    },
  ], [data?.currency])

  const breakdownData = React.useMemo(() => data?.breakdown || [], [data?.breakdown])

  const table = useReactTable({
    data: breakdownData,
    columns: breakdownColumns,
    state: { sorting, columnVisibility, pagination },
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater
      setColumnVisibility(next)
      prefs.onColumnVisibilityChange(next)
    },
    onPaginationChange: (updater) => {
      const next = typeof updater === "function" ? updater(pagination) : updater
      setPagination(next)
      if (next.pageSize !== pagination.pageSize) prefs.onPageSizeChange(next.pageSize)
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  // ─── CSV export ───────────────────────────────────────────────────

  const handleExportCsv = React.useCallback(() => {
    if (!data) return

    const escape = (v: string | null | undefined) => {
      if (!v) return ""
      const s = String(v)
      return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s
    }

    const rows: string[] = []

    if (showBreakdown && data.breakdown && data.breakdown.length > 0) {
      rows.push("Product,SKU,Location,Qty,Cost Price,Value,Missing Cost,Zero Cost")
      for (const r of data.breakdown) {
        rows.push([
          escape(r.product_name),
          escape(r.sku),
          escape(r.location_name),
          r.qty,
          r.cost_price ?? "",
          r.value.toFixed(2),
          r.has_missing_cost ? "Yes" : "No",
          r.has_zero_cost ? "Yes" : "No",
        ].join(","))
      }
    } else {
      rows.push("Location,Products,Total Qty,Total Value,Missing Costs,Zero Costs")
      for (const loc of data.per_location) {
        rows.push([
          escape(loc.location_name),
          loc.product_count,
          loc.total_qty,
          loc.total_value.toFixed(2),
          loc.missing_cost_count,
          loc.zero_cost_count,
        ].join(","))
      }
    }

    rows.push("")
    rows.push(`Overall Total,,${data.overall.total_qty},${data.overall.total_value.toFixed(2)},${data.overall.missing_cost_count},${data.overall.zero_cost_count}`)

    const csv = rows.join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `inventory-valuation-${format(new Date(), "yyyy-MM-dd")}.csv`
    a.click()
    URL.revokeObjectURL(url)
    const count = showBreakdown ? (data.breakdown?.length || 0) : data.per_location.length
    toast.success(`Exported ${count} row${count !== 1 ? "s" : ""} to CSV`)
  }, [data, showBreakdown])

  // ─── Render: loading ──────────────────────────────────────────────

  const breadcrumbs = [{ label: "Workspace" }, { label: "Inventory", href: "/inventory/stock" }, { label: "Valuation" }]

  if (loading && !data) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={breadcrumbs} />
        <PageLoader message="Loading valuation data..." />
      </div>
    )
  }

  // ─── Render: forbidden ────────────────────────────────────────────

  if (forbidden) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={breadcrumbs} />
        <div className="flex flex-1 items-center justify-center py-24">
          <div className="text-center">
            <ShieldAlert className="h-10 w-10 text-destructive mx-auto mb-3" />
            <h2 className="text-lg font-semibold mb-1">Access Denied</h2>
            <p className="text-sm text-muted-foreground max-w-sm">
              Inventory valuation is restricted to business owners and administrators.
            </p>
          </div>
        </div>
      </div>
    )
  }

  // ─── Render: error ────────────────────────────────────────────────

  if (error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={breadcrumbs} />
        <div className="flex flex-1 items-center justify-center py-24">
          <div className="text-center">
            <AlertTriangle className="h-8 w-8 text-destructive mx-auto mb-2" />
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={fetchData}>Retry</Button>
          </div>
        </div>
      </div>
    )
  }

  if (!data) return null

  const currency = data.currency

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={breadcrumbs} />

      <section className="space-y-6 p-6">
        {/* Title */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">Inventory Valuation</h1>
            <p className="text-sm text-muted-foreground">
              Current inventory asset value based on cost price × quantity on hand.
            </p>
          </div>
          <Button variant="outline" onClick={handleExportCsv} disabled={!data}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={DollarSign}
            iconBg="bg-emerald-100 dark:bg-emerald-900/30"
            iconColor="text-emerald-600 dark:text-emerald-400"
            label="Total Value"
            value={formatCurrency(data.overall.total_value, currency)}
          />
          <StatCard
            icon={Package}
            iconBg="bg-blue-100 dark:bg-blue-900/30"
            iconColor="text-blue-600 dark:text-blue-400"
            label="Total Units"
            value={formatNumber(data.overall.total_qty)}
          />
          <StatCard
            icon={TrendingUp}
            iconBg="bg-violet-100 dark:bg-violet-900/30"
            iconColor="text-violet-600 dark:text-violet-400"
            label="Products"
            value={formatNumber(data.overall.product_count)}
          />
          <StatCard
            icon={AlertTriangle}
            iconBg={data.overall.missing_cost_count > 0 ? "bg-amber-100 dark:bg-amber-900/30" : "bg-gray-100 dark:bg-gray-800"}
            iconColor={data.overall.missing_cost_count > 0 ? "text-amber-600 dark:text-amber-400" : "text-gray-400"}
            label="Missing Cost"
            value={data.overall.missing_cost_count}
          />
        </div>

        {/* Warning callouts */}
        {data.overall.missing_cost_count > 0 && (
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-3">
            <AlertTriangle className="size-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <span className="font-medium text-amber-900 dark:text-amber-200">
                {data.overall.missing_cost_count} product{data.overall.missing_cost_count !== 1 ? "s" : ""} have no cost price set (NULL).
              </span>{" "}
              <span className="text-amber-700 dark:text-amber-400">
                Valuation may be understated. Set cost prices in Product Management to get an accurate total.
              </span>
            </div>
          </div>
        )}

        {data.overall.zero_cost_count > 0 && (
          <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 px-4 py-3">
            <Info className="size-5 text-blue-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <span className="font-medium text-blue-900 dark:text-blue-200">
                {data.overall.zero_cost_count} product{data.overall.zero_cost_count !== 1 ? "s" : ""} have a cost price of zero.
              </span>{" "}
              <span className="text-blue-700 dark:text-blue-400">
                These are included in counts but contribute $0 to the total value.
              </span>
            </div>
          </div>
        )}

        {data.excluded_due_to_currency_count > 0 && (
          <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/30 px-4 py-3">
            <AlertTriangle className="size-5 text-orange-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <span className="font-medium text-orange-900 dark:text-orange-200">
                {data.excluded_due_to_currency_count} product{data.excluded_due_to_currency_count !== 1 ? "s" : ""} excluded due to currency mismatch.
              </span>{" "}
              <span className="text-orange-700 dark:text-orange-400">
                Multi-currency valuation is not supported yet. Only products in {currency} are included.
              </span>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Label className="text-sm text-muted-foreground whitespace-nowrap">Location</Label>
            <LocationFilterCombobox
              locations={locations}
              value={locationFilter}
              onValueChange={setLocationFilter}
              placeholder="All Locations"
              className="w-[200px]"
            />
          </div>

          <Separator orientation="vertical" className="h-6" />

          <div className="flex items-center gap-2">
            <Switch id="show-breakdown" checked={showBreakdown} onCheckedChange={setShowBreakdown} />
            <Label htmlFor="show-breakdown" className="text-sm cursor-pointer">Show product breakdown</Label>
          </div>

          <div className="flex items-center gap-2">
            <Switch id="hide-zero" checked={hideZeroQty} onCheckedChange={setHideZeroQty} />
            <Label htmlFor="hide-zero" className="text-sm cursor-pointer">Hide zero quantity</Label>
          </div>

          {showBreakdown && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline"><Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />View</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                {table.getAllColumns().filter(c => c.getCanHide()).map(column => (
                  <DropdownMenuCheckboxItem checked={column.getIsVisible()} className="capitalize" key={column.id} onCheckedChange={(v) => column.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>
                    {typeof column.columnDef.header === "string" ? column.columnDef.header : column.id.replace(/_/g, " ")}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        {/* Location Summary Table */}
        {!showBreakdown && (
          <div className="rounded-md border bg-background overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Location</TableHead>
                  <TableHead className="text-right w-[120px]">Products</TableHead>
                  <TableHead className="text-right w-[120px]">Total Qty</TableHead>
                  <TableHead className="text-right w-[160px]">Total Value</TableHead>
                  <TableHead className="text-right w-[120px]">Missing Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.per_location.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Warehouse className="size-8 opacity-30" />
                        <p className="text-sm">No inventory data found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {data.per_location.map(loc => (
                      <TableRow key={loc.location_id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <MapPin className="size-4 text-muted-foreground shrink-0" />
                            <span className="font-medium">{loc.location_name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{loc.product_count}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(loc.total_qty)}</TableCell>
                        <TableCell className="text-right tabular-nums font-medium">{formatCurrency(loc.total_value, currency)}</TableCell>
                        <TableCell className="text-right">
                          {loc.missing_cost_count > 0 ? (
                            <Badge variant="outline" className="gap-1 text-amber-600 border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30">
                              <AlertTriangle className="size-3" />
                              {loc.missing_cost_count}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {/* Totals row */}
                    <TableRow className="bg-muted/30 font-semibold hover:bg-muted/30">
                      <TableCell>Total</TableCell>
                      <TableCell className="text-right tabular-nums">{data.overall.product_count}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(data.overall.total_qty)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCurrency(data.overall.total_value, currency)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {data.overall.missing_cost_count > 0 ? data.overall.missing_cost_count : "—"}
                      </TableCell>
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Product Breakdown Table (TanStack) */}
        {showBreakdown && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-md border bg-background">
              <Table className="table-fixed">
                <TableHeader>
                  {table.getHeaderGroups().map(headerGroup => (
                    <TableRow className="hover:bg-transparent" key={headerGroup.id}>
                      {headerGroup.headers.map(header => (
                        <TableHead className="h-11" key={header.id} style={{ width: `${header.getSize()}px` }}>
                          {header.isPlaceholder ? null : header.column.getCanSort() ? (
                            <div
                              className="flex h-full cursor-pointer select-none items-center justify-between gap-2 hover:bg-accent rounded-md transition-colors -m-1 p-1"
                              onClick={header.column.getToggleSortingHandler()}
                              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); header.column.getToggleSortingHandler()?.(e) } }}
                              tabIndex={0}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {{ asc: <ChevronUpIcon className="shrink-0 opacity-60" size={16} />, desc: <ChevronDownIcon className="shrink-0 opacity-60" size={16} /> }[header.column.getIsSorted() as string] ?? null}
                            </div>
                          ) : (
                            <div>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </div>
                          )}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows?.length ? (
                    table.getRowModel().rows.map(row => (
                      <TableRow key={row.id} className={row.original.has_missing_cost ? "bg-amber-50/50 dark:bg-amber-950/10" : ""}>
                        {row.getVisibleCells().map(cell => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={breakdownColumns.length} className="h-32 text-center">
                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                          <Package className="size-8 opacity-30" />
                          <p className="text-sm">No product data found</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                  {/* Totals row */}
                  {table.getRowModel().rows.length > 0 && (
                    <TableRow className="bg-muted/30 font-semibold hover:bg-muted/30">
                      <TableCell>Total ({breakdownData.length} rows)</TableCell>
                      {table.getAllColumns().filter(c => c.getIsVisible()).slice(1).map(col => {
                        if (col.id === "qty") return <TableCell key={col.id} className="text-right tabular-nums">{formatNumber(data.overall.total_qty)}</TableCell>
                        if (col.id === "value") return <TableCell key={col.id} className="text-right tabular-nums">{formatCurrency(data.overall.total_value, currency)}</TableCell>
                        return <TableCell key={col.id} />
                      })}
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between gap-8">
              <div className="flex items-center gap-3">
                <Label className="max-sm:sr-only" htmlFor={tableId}>Rows per page</Label>
                <Select onValueChange={(v) => table.setPageSize(Number(v))} value={table.getState().pagination.pageSize.toString()}>
                  <SelectTrigger className="w-fit whitespace-nowrap" id={tableId}><SelectValue placeholder="Select number of results" /></SelectTrigger>
                  <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
                    {[10, 25, 50, 100].map(size => <SelectItem key={size} value={size.toString()}>{size}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
                <p aria-live="polite">
                  <span className="text-foreground">{table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}-{Math.min(table.getState().pagination.pageIndex * table.getState().pagination.pageSize + table.getState().pagination.pageSize, table.getRowCount())}</span> of <span className="text-foreground">{table.getRowCount()}</span>
                </p>
              </div>
              <div>
                <Pagination>
                  <PaginationContent>
                    <PaginationItem><Button aria-label="Go to first page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.firstPage()} size="icon" variant="outline"><ChevronFirstIcon size={16} /></Button></PaginationItem>
                    <PaginationItem><Button aria-label="Go to previous page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} size="icon" variant="outline"><ChevronLeftIcon size={16} /></Button></PaginationItem>
                    <PaginationItem><Button aria-label="Go to next page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} size="icon" variant="outline"><ChevronRightIcon size={16} /></Button></PaginationItem>
                    <PaginationItem><Button aria-label="Go to last page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.lastPage()} size="icon" variant="outline"><ChevronLastIcon size={16} /></Button></PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            </div>
          </div>
        )}

        {/* Footer info */}
        <div className="text-xs text-muted-foreground">
          Valuation calculated as: quantity on hand × cost price. Currency: {currency}. Only active, tracked physical products are included.
        </div>
      </section>
    </div>
  )
}
