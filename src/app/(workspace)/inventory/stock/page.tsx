"use client"

import * as React from "react"
import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  type SortingState,
  type PaginationState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import {
  ChevronRight, ChevronUpIcon, ChevronDownIcon, ChevronFirstIcon, ChevronLastIcon, ChevronLeftIcon, ChevronRightIcon,
  Package, PackageX, PackageMinus, PackageCheck, ArrowDownToLine, ArrowRightLeft, SlidersHorizontal,
  Loader2, MapPin, AlertTriangle, ListFilterIcon, CircleXIcon, Columns3Icon, RotateCcwIcon, EllipsisIcon,
  Bell, BellOff, TriangleAlert, Activity, DollarSign, ShoppingCart,
} from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { StockBadge } from "@/components/ui/stock-badge"
import { StockHistoryDrawer } from "@/components/products/stock-history-drawer"
import { StockValueSheet } from "@/components/inventory/stock-value-sheet"

interface TrackedProduct {
  id: string
  name: string
  sku: string | null
  type: string
  stock_on_hand: number
  track_inventory: number
  is_active: number
  image_path: string | null
  unit_abbreviation: string | null
  low_stock_threshold: number | null
  low_stock_enabled: number
  reorder_quantity: number | null
}

interface Balance {
  product_id: string
  location_id: string
  quantity: number
  location_name: string
  product_name: string
}

interface Location {
  id: string
  name: string
  code: string | null
  is_active: number
}

type ActionType = "receive" | "transfer" | "adjust"

const multiColumnFilterFn: FilterFn<TrackedProduct> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.sku || ""}`.toLowerCase()
  return content.includes((filterValue ?? "").toLowerCase().trim())
}

export default function StockPage() {
  const tableId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const { user } = useCurrentUser()
  const searchParams = useSearchParams()

  const [products, setProducts] = React.useState<TrackedProduct[]>([])
  const [balances, setBalances] = React.useState<Balance[]>([])
  const [locations, setLocations] = React.useState<Location[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [expandedProductId, setExpandedProductId] = React.useState<string | null>(null)

  const prefs = useTablePreferences({ pageKey: "ws_inventory_stock", defaultPageSize: 10 })

  // TanStack state
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  // Low stock / out of stock filter from URL param
  const [lowStockOnly, setLowStockOnly] = React.useState(false)
  const [outOfStockOnly, setOutOfStockOnly] = React.useState(false)
  const [hasThresholdOnly, setHasThresholdOnly] = React.useState(false)
  const [reorderSuggestionsEnabled, setReorderSuggestionsEnabled] = React.useState(false)
  React.useEffect(() => {
    const f = searchParams?.get("filter")
    if (f === "low-stock") setLowStockOnly(true)
    if (f === "out-of-stock") setOutOfStockOnly(true)
  }, [searchParams])
  React.useEffect(() => {
    fetch("/api/business-settings")
      .then(r => r.ok ? r.json() : { reorder_suggestions_enabled: false })
      .then((d: { reorder_suggestions_enabled?: boolean }) => setReorderSuggestionsEnabled(!!d.reorder_suggestions_enabled))
      .catch(() => {})
  }, [])

  // Stock history drawer
  const [stockHistoryProduct, setStockHistoryProduct] = React.useState<TrackedProduct | null>(null)

  // Stock value drawer
  const [stockValueProduct, setStockValueProduct] = React.useState<TrackedProduct | null>(null)

  // Threshold edit dialog
  const [thresholdProduct, setThresholdProduct] = React.useState<TrackedProduct | null>(null)
  const [thresholdValue, setThresholdValue] = React.useState("")
  const [thresholdEnabled, setThresholdEnabled] = React.useState(true)
  const [reorderQty, setReorderQty] = React.useState("")
  const [thresholdSaving, setThresholdSaving] = React.useState(false)

  React.useEffect(() => {
    if (prefs.loaded) {
      setPagination(prev => ({ ...prev, pageSize: prefs.pageSize }))
      setColumnVisibility(prefs.columnVisibility)
    }
  }, [prefs.loaded, prefs.pageSize, prefs.columnVisibility])

  // Action dialog state
  const [actionType, setActionType] = React.useState<ActionType | null>(null)
  const [actionProduct, setActionProduct] = React.useState<TrackedProduct | null>(null)
  const [actionSaving, setActionSaving] = React.useState(false)
  const [actionLocationId, setActionLocationId] = React.useState("")
  const [actionFromLocationId, setActionFromLocationId] = React.useState("")
  const [actionToLocationId, setActionToLocationId] = React.useState("")
  const [actionQuantity, setActionQuantity] = React.useState("")
  const [actionDirection, setActionDirection] = React.useState<"increase" | "decrease">("increase")
  const [actionReason, setActionReason] = React.useState("")
  const [actionNotes, setActionNotes] = React.useState("")

  const canManage = user?.role === "owner" || user?.role === "admin"
  const activeLocations = locations.filter(l => l.is_active)

  const fetchData = React.useCallback(async () => {
    try {
      const res = await fetch("/api/inventory-stock")
      if (res.ok) {
        const data = await res.json()
        setProducts(data.products || [])
        setBalances(data.balances || [])
        setLocations(data.locations || [])
      }
    } catch { /* ignore */ } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => { fetchData() }, [fetchData])

  // Show low stock toast once when low-stock products exist
  const shownLowStockToast = React.useRef(false)
  React.useEffect(() => {
    if (shownLowStockToast.current || isLoading || products.length === 0) return
    const lowStockItems = products.filter(p =>
      p.low_stock_enabled === 1 &&
      p.low_stock_threshold != null &&
      p.stock_on_hand <= p.low_stock_threshold
    )
    if (lowStockItems.length > 0) {
      shownLowStockToast.current = true
      const names = lowStockItems.slice(0, 3).map(p => p.name)
      const extra = lowStockItems.length > 3 ? ` and ${lowStockItems.length - 3} more` : ""
      const desc = `${names.join(", ")}${extra} — stock is low.`

      const showBasicToast = () => {
        toast.warning("Low Stock Alert", {
          description: desc,
          duration: 8000,
          action: { label: "View", onClick: () => setLowStockOnly(true) },
        })
      }

      if (reorderSuggestionsEnabled) {
        // Only mention suggested orders if there are actual suggestions
        fetch("/api/inventory/suggestions?only_suggested=1&limit=1")
          .then(r => r.ok ? r.json() : { pagination: { total: 0 } })
          .then((data: { pagination?: { total?: number } }) => {
            const sugCount = data.pagination?.total || 0
            if (sugCount > 0) {
              toast.warning("Low Stock Alert", {
                description: `${desc} ${sugCount} product${sugCount !== 1 ? "s" : ""} ${sugCount !== 1 ? "have" : "has"} reorder suggestions.`,
                duration: 10000,
                action: {
                  label: "Suggested Orders",
                  onClick: () => window.location.href = "/inventory/suggested-orders",
                },
              })
            } else {
              showBasicToast()
            }
          })
          .catch(() => showBasicToast())
      } else {
        showBasicToast()
      }
    }
  }, [isLoading, products, reorderSuggestionsEnabled])

  const getProductBalances = React.useCallback((productId: string) =>
    balances.filter(b => b.product_id === productId && b.quantity !== 0), [balances])

  const openAction = (type: ActionType, product: TrackedProduct) => {
    setActionType(type)
    setActionProduct(product)
    setActionLocationId(activeLocations[0]?.id || "")
    setActionFromLocationId("")
    setActionToLocationId("")
    setActionQuantity("")
    setActionDirection("increase")
    setActionReason("")
    setActionNotes("")
  }

  const closeAction = () => { setActionType(null); setActionProduct(null) }

  const openThreshold = (product: TrackedProduct) => {
    setThresholdProduct(product)
    setThresholdValue(product.low_stock_threshold != null ? String(product.low_stock_threshold) : "")
    setThresholdEnabled(product.low_stock_enabled === 1)
    setReorderQty(product.reorder_quantity != null ? String(product.reorder_quantity) : "")
  }

  const saveThreshold = async () => {
    if (!thresholdProduct) return
    setThresholdSaving(true)
    try {
      const res = await fetch("/api/low-stock", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: thresholdProduct.id,
          low_stock_threshold: thresholdValue.trim() ? parseFloat(thresholdValue) : null,
          low_stock_enabled: thresholdEnabled,
          reorder_quantity: reorderQty.trim() ? parseFloat(reorderQty) : null,
        }),
      })
      if (res.ok) {
        toast.success("Threshold updated")
        setThresholdProduct(null)
        fetchData()
      } else {
        const d = await res.json()
        toast.error(d.error || "Failed to update threshold")
      }
    } catch { toast.error("Something went wrong") }
    setThresholdSaving(false)
  }

  // Filter data for low-stock-only, out-of-stock-only, and threshold filter
  const filteredProducts = React.useMemo(() => {
    let list = products
    if (lowStockOnly) {
      list = list.filter(p =>
        p.low_stock_enabled === 1
        && p.low_stock_threshold != null
        && p.stock_on_hand <= p.low_stock_threshold
      )
    }
    if (outOfStockOnly) {
      list = list.filter(p => p.stock_on_hand <= 0)
    }
    if (hasThresholdOnly) {
      list = list.filter(p => p.low_stock_threshold != null)
    }
    return list
  }, [products, lowStockOnly, outOfStockOnly, hasThresholdOnly])

  const handleAction = async () => {
    if (!actionProduct || !actionType) return
    const qty = parseFloat(actionQuantity)
    if (isNaN(qty) || qty <= 0) { toast.error("Quantity must be a positive number"); return }

    setActionSaving(true)
    try {
      const body: any = {
        action: actionType, productId: actionProduct.id, quantity: qty,
        reason: actionReason.trim() || undefined, notes: actionNotes.trim() || undefined,
      }
      if (actionType === "receive") body.locationId = actionLocationId
      if (actionType === "adjust") { body.locationId = actionLocationId; body.adjustDirection = actionDirection }
      if (actionType === "transfer") { body.fromLocationId = actionFromLocationId; body.toLocationId = actionToLocationId }

      const res = await fetch("/api/inventory-movements", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      })
      if (res.ok) {
        toast.success({ receive: "Stock received", transfer: "Stock transferred", adjust: "Stock adjusted" }[actionType])
        closeAction(); fetchData()
      } else {
        const d = await res.json(); toast.error(d.error || "Operation failed")
      }
    } catch { toast.error("Something went wrong") }
    setActionSaving(false)
  }

  // TanStack columns
  const columns = React.useMemo<ColumnDef<TrackedProduct>[]>(() => [
    {
      id: "expand",
      enableHiding: false,
      enableSorting: false,
      size: 40,
      header: () => null,
      cell: ({ row }) => (
        <Button variant="ghost" size="icon" className="size-7" onClick={() => setExpandedProductId(prev => prev === row.original.id ? null : row.original.id)}>
          <ChevronRight className={cn("size-4 transition-transform", expandedProductId === row.original.id && "rotate-90")} />
        </Button>
      ),
    },
    {
      accessorKey: "name",
      header: "Product",
      filterFn: multiColumnFilterFn,
      enableHiding: false,
      size: 300,
      cell: ({ row }) => {
        const p = row.original
        const isOutOfStock = p.stock_on_hand <= 0
        const isLowStock = p.low_stock_enabled === 1 && p.low_stock_threshold != null && p.stock_on_hand <= p.low_stock_threshold && p.stock_on_hand > 0
        return (
          <div className="flex items-center gap-2">
            <Package className="size-4 text-muted-foreground shrink-0" />
            <span className="font-medium">{p.name}</span>
            {isOutOfStock && <AlertTriangle className="size-3.5 text-red-500" />}
            {isLowStock && <TriangleAlert className="size-3.5 text-amber-500" />}
          </div>
        )
      },
    },
    {
      accessorKey: "sku",
      header: "SKU",
      size: 120,
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.sku || "—"}</span>,
    },
    {
      accessorKey: "stock_on_hand",
      header: "Total Stock",
      size: 140,
      cell: ({ row }) => {
        return (
          <div className="flex items-center gap-2">
            <StockBadge
              trackInventory={true}
              stockOnHand={row.original.stock_on_hand}
              lowStockThreshold={row.original.low_stock_threshold}
              lowStockEnabled={row.original.low_stock_enabled === 1}
            />
            {row.original.unit_abbreviation && (
              <span className="text-xs text-muted-foreground">{row.original.unit_abbreviation}</span>
            )}
          </div>
        )
      },
    },
    {
      id: "locations",
      header: "Location",
      size: 140,
      cell: ({ row }) => {
        const pBalances = getProductBalances(row.original.id)
        if (pBalances.length === 0) {
          return <span className="text-muted-foreground text-xs">—</span>
        }
        if (pBalances.length === 1) {
          return (
            <div className="flex items-center gap-1.5 text-xs">
              <MapPin className="size-3 text-muted-foreground shrink-0" />
              <span className="truncate">{pBalances[0].location_name}</span>
            </div>
          )
        }
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-1.5 text-xs cursor-default">
                <MapPin className="size-3 text-muted-foreground shrink-0" />
                <span className="truncate">{pBalances[0].location_name}</span>
                <Badge variant="outline" className="h-4 px-1 text-[10px] shrink-0">+{pBalances.length - 1}</Badge>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-60">
              <div className="space-y-0.5">
                {pBalances.map((b) => (
                  <div key={b.location_id} className="flex items-center gap-1.5">
                    <MapPin className="size-2.5 shrink-0" />
                    <span>{b.location_name}</span>
                    <span className="text-muted-foreground ml-auto tabular-nums">{b.quantity}</span>
                  </div>
                ))}
              </div>
            </TooltipContent>
          </Tooltip>
        )
      },
    },
    {
      id: "threshold",
      header: "Threshold",
      size: 110,
      cell: ({ row }) => {
        const p = row.original
        if (p.low_stock_threshold == null) {
          return <span className="text-muted-foreground/50 text-xs">Not set</span>
        }
        const isLow = p.low_stock_enabled === 1 && p.stock_on_hand <= p.low_stock_threshold
        return (
          <div className="flex items-center gap-1.5">
            {p.low_stock_enabled === 1 ? (
              <Bell className={cn("size-3", isLow ? "text-amber-500" : "text-muted-foreground")} />
            ) : (
              <BellOff className="size-3 text-muted-foreground/40" />
            )}
            <span className={cn("text-xs tabular-nums", isLow ? "text-amber-600 font-medium" : "text-muted-foreground")}>
              ≤ {p.low_stock_threshold}
            </span>
          </div>
        )
      },
    },
    ...(canManage ? [{
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      size: 60,
      cell: ({ row }: { row: any }) => {
        const product = row.original as TrackedProduct
        const pBalances = getProductBalances(product.id)
        return (
          <div className="flex items-center justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8">
                  <EllipsisIcon className="size-4" />
                  <span className="sr-only">Actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-xs">Stock Actions</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => openAction("receive", product)}>
                  <ArrowDownToLine className="size-4 mr-2" />
                  Receive Stock
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openAction("transfer", product)} disabled={pBalances.length < 1}>
                  <ArrowRightLeft className="size-4 mr-2" />
                  Transfer Stock
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openAction("adjust", product)}>
                  <SlidersHorizontal className="size-4 mr-2" />
                  Adjust Stock
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setStockHistoryProduct(product)}>
                  <Activity className="size-4 mr-2" />
                  View Stock History
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openThreshold(product)}>
                  <Bell className="size-4 mr-2" />
                  Set Alert Threshold
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs">Financial</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => setStockValueProduct(product)}>
                  <DollarSign className="size-4 mr-2" />
                  View Stock Value
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      },
    } as ColumnDef<TrackedProduct>] : []),
  ], [canManage, expandedProductId, getProductBalances])

  const table = useReactTable({
    data: filteredProducts,
    columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection, pagination },
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === 'function' ? updater(columnVisibility) : updater
      setColumnVisibility(next)
      prefs.onColumnVisibilityChange(next)
    },
    onRowSelectionChange: setRowSelection,
    onPaginationChange: (updater) => {
      const next = typeof updater === 'function' ? updater(pagination) : updater
      setPagination(next)
      if (next.pageSize !== pagination.pageSize) prefs.onPageSizeChange(next.pageSize)
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const searchValue = (table.getColumn("name")?.getFilterValue() as string) ?? ""
  const hasActiveFilters = columnFilters.length > 0
  const outOfStockCount = products.filter(p => p.stock_on_hand <= 0).length
  const lowStockCount = products.filter(p => p.low_stock_enabled === 1 && p.low_stock_threshold != null && p.stock_on_hand <= p.low_stock_threshold).length
  const hasThresholdCount = products.filter(p => p.low_stock_threshold != null).length

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("name")?.setFilterValue("")
    if (inputRef.current) { inputRef.current.value = ""; inputRef.current.focus() }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Inventory", href: "/inventory/stock" }, { label: "Stock Overview" }]} />
        <PageLoader message="Loading stock data..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Inventory", href: "/inventory/stock" }, { label: "Stock Overview" }]} />

      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Stock Overview</h1>
            <p className="text-sm text-muted-foreground">
              {products.length} tracked product{products.length !== 1 ? "s" : ""}
              {outOfStockCount > 0 && <span className="text-red-600 ml-2">· {outOfStockCount} out of stock</span>}
              {lowStockCount > 0 && <span className="text-amber-600 ml-2">· {lowStockCount} low stock</span>}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Input
                ref={inputRef}
                value={searchValue}
                onChange={(e) => table.getColumn("name")?.setFilterValue(e.target.value)}
                placeholder="Search products..."
                className={cn("peer min-w-60 ps-9", Boolean(searchValue) && "pe-9")}
              />
              <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50">
                <ListFilterIcon aria-hidden="true" size={16} />
              </div>
              {Boolean(searchValue) && (
                <button aria-label="Clear filter" className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { table.getColumn("name")?.setFilterValue(""); inputRef.current?.focus() }} type="button">
                  <CircleXIcon aria-hidden="true" size={16} />
                </button>
              )}
            </div>
            <Button
              variant={outOfStockOnly ? "default" : "outline"}
              onClick={() => setOutOfStockOnly(prev => !prev)}
              className={cn(outOfStockOnly && "bg-red-600 hover:bg-red-700 text-white")}
            >
              <PackageX aria-hidden="true" className="-ms-1 opacity-60" size={16} />
              Out of Stock
              {outOfStockCount > 0 && (
                <span className={cn(
                  "-me-1 inline-flex h-5 max-h-full items-center rounded border px-1 font-[inherit] font-medium text-[0.625rem]",
                  outOfStockOnly ? "border-red-400/50 bg-red-500/30 text-white" : "bg-background text-muted-foreground/70"
                )}>{outOfStockCount}</span>
              )}
            </Button>
            <Button
              variant={lowStockOnly ? "default" : "outline"}
              onClick={() => setLowStockOnly(prev => !prev)}
              className={cn(lowStockOnly && "bg-amber-600 hover:bg-amber-700 text-white")}
            >
              <TriangleAlert aria-hidden="true" className="-ms-1 opacity-60" size={16} />
              Low Stock
              {lowStockCount > 0 && (
                <span className={cn(
                  "-me-1 inline-flex h-5 max-h-full items-center rounded border px-1 font-[inherit] font-medium text-[0.625rem]",
                  lowStockOnly ? "border-amber-400/50 bg-amber-500/30 text-white" : "bg-background text-muted-foreground/70"
                )}>{lowStockCount}</span>
              )}
            </Button>
            <Button
              variant={hasThresholdOnly ? "default" : "outline"}
              onClick={() => setHasThresholdOnly(prev => !prev)}
              className={cn(hasThresholdOnly && "bg-blue-600 hover:bg-blue-700 text-white")}
            >
              <Bell aria-hidden="true" className="-ms-1 opacity-60" size={16} />
              Has Threshold
              {hasThresholdCount > 0 && (
                <span className={cn(
                  "-me-1 inline-flex h-5 max-h-full items-center rounded border px-1 font-[inherit] font-medium text-[0.625rem]",
                  hasThresholdOnly ? "border-blue-400/50 bg-blue-500/30 text-white" : "bg-background text-muted-foreground/70"
                )}>{hasThresholdCount}</span>
              )}
            </Button>
            {lowStockOnly && reorderSuggestionsEnabled && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/inventory/suggested-orders">
                  <ShoppingCart className="-ms-1 opacity-60" size={16} />
                  Suggested Orders
                </Link>
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline"><Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />View</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                {table.getAllColumns().filter(c => c.getCanHide()).map(column => (
                  <DropdownMenuCheckboxItem checked={column.getIsVisible()} className="capitalize" key={column.id} onCheckedChange={(v) => column.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>
                    {column.id}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" onClick={() => { handleClearFilters(); setLowStockOnly(false); setOutOfStockOnly(false); setHasThresholdOnly(false) }} disabled={!hasActiveFilters && !lowStockOnly && !outOfStockOnly && !hasThresholdOnly}>
              <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
              Clear Filters
            </Button>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-md border bg-background">
            <Table className="table-fixed">
              <TableHeader>
                {table.getHeaderGroups().map(headerGroup => (
                  <TableRow className="hover:bg-transparent" key={headerGroup.id}>
                    {headerGroup.headers.map(header => (
                      <TableHead className="h-11" key={header.id} style={{ width: `${header.getSize()}px` }}>
                        {header.isPlaceholder ? null : header.column.getCanSort() ? (
                          <div
                            className={cn("flex h-full cursor-pointer select-none items-center justify-between gap-2 hover:bg-accent rounded-md transition-colors -m-1 p-1")}
                            onClick={header.column.getToggleSortingHandler()}
                            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); header.column.getToggleSortingHandler()?.(e) } }}
                            tabIndex={0}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {{ asc: <ChevronUpIcon className="shrink-0 opacity-60" size={16} />, desc: <ChevronDownIcon className="shrink-0 opacity-60" size={16} /> }[header.column.getIsSorted() as string] ?? null}
                          </div>
                        ) : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map(row => {
                    const product = row.original
                    const isExpanded = expandedProductId === product.id
                    const pBalances = getProductBalances(product.id)
                    const colCount = row.getVisibleCells().length
                    return (
                      <React.Fragment key={row.id}>
                        <TableRow data-state={row.getIsSelected() && "selected"} className={cn(
                          product.stock_on_hand <= 0 && "bg-red-50/50 dark:bg-red-900/10",
                          product.stock_on_hand > 0 && product.low_stock_enabled === 1 && product.low_stock_threshold != null && product.stock_on_hand <= product.low_stock_threshold && "bg-amber-50/50 dark:bg-amber-900/10",
                        )}>
                          {row.getVisibleCells().map(cell => (
                            <TableCell className="last:py-0" key={cell.id}>
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </TableCell>
                          ))}
                        </TableRow>
                        {isExpanded && (
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableCell colSpan={colCount} className="p-0">
                              <div className="px-12 py-3 space-y-1">
                                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Stock by Location</p>
                                {pBalances.length === 0 ? (
                                  <p className="text-sm text-muted-foreground">No stock allocated to any location.</p>
                                ) : (
                                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                    {pBalances.map(b => (
                                      <div key={b.location_id} className="flex items-center gap-2 rounded-md border bg-background px-3 py-2">
                                        <MapPin className="size-3.5 text-muted-foreground shrink-0" />
                                        <div className="min-w-0 flex-1">
                                          <p className="text-sm font-medium truncate">{b.location_name}</p>
                                          <p className="text-xs text-muted-foreground tabular-nums">{b.quantity} {product.unit_abbreviation || "units"}</p>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    )
                  })
                ) : (
                  <TableRow>
                    <TableCell className="h-48 text-center" colSpan={columns.length}>
                      <div className="flex flex-col items-center justify-center gap-4">
                        <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                          <Package className="size-8 text-muted-foreground/50" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">{searchValue ? "No products match your search" : "No tracked products"}</p>
                          <p className="text-sm text-muted-foreground">{searchValue ? "Try adjusting your search terms." : "Products with inventory tracking enabled will appear here."}</p>
                        </div>
                      </div>
                    </TableCell>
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
                  {[5, 10, 25, 50].map(size => <SelectItem key={size} value={size.toString()}>{size}</SelectItem>)}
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
      </section>

      {/* ─── Receive Dialog ─── */}
      <Dialog open={actionType === "receive"} onOpenChange={open => !open && closeAction()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Receive Stock</DialogTitle>
            <DialogDescription>Add incoming stock for <span className="font-medium">{actionProduct?.name}</span>.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Location *</Label>
              <Select value={actionLocationId} onValueChange={setActionLocationId}>
                <SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger>
                <SelectContent>{activeLocations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Quantity *</Label>
              <Input type="number" min="0.01" step="any" placeholder="0" value={actionQuantity} onChange={e => setActionQuantity(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Reason</Label>
              <Input placeholder="e.g. Purchase order #123" value={actionReason} onChange={e => setActionReason(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea placeholder="Optional notes..." value={actionNotes} onChange={e => setActionNotes(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeAction} disabled={actionSaving}>Cancel</Button>
            <Button onClick={handleAction} disabled={actionSaving || !actionLocationId || !actionQuantity}>
              {actionSaving && <Loader2 className="mr-2 size-4 animate-spin" />}Receive Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Transfer Dialog ─── */}
      <Dialog open={actionType === "transfer"} onOpenChange={open => !open && closeAction()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer Stock</DialogTitle>
            <DialogDescription>Move stock for <span className="font-medium">{actionProduct?.name}</span> between locations.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>From Location *</Label>
              <Select value={actionFromLocationId} onValueChange={setActionFromLocationId}>
                <SelectTrigger><SelectValue placeholder="Source location" /></SelectTrigger>
                <SelectContent>
                  {activeLocations.map(l => {
                    const bal = balances.find(b => b.product_id === actionProduct?.id && b.location_id === l.id)
                    return <SelectItem key={l.id} value={l.id}>{l.name} ({bal?.quantity ?? 0} available)</SelectItem>
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>To Location *</Label>
              <Select value={actionToLocationId} onValueChange={setActionToLocationId}>
                <SelectTrigger><SelectValue placeholder="Destination location" /></SelectTrigger>
                <SelectContent>
                  {activeLocations.filter(l => l.id !== actionFromLocationId).map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Quantity *</Label>
              <Input type="number" min="0.01" step="any" placeholder="0" value={actionQuantity} onChange={e => setActionQuantity(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Reason</Label>
              <Input placeholder="e.g. Restocking retail shelf" value={actionReason} onChange={e => setActionReason(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea placeholder="Optional notes..." value={actionNotes} onChange={e => setActionNotes(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeAction} disabled={actionSaving}>Cancel</Button>
            <Button onClick={handleAction} disabled={actionSaving || !actionFromLocationId || !actionToLocationId || !actionQuantity}>
              {actionSaving && <Loader2 className="mr-2 size-4 animate-spin" />}Transfer Stock
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Adjust Dialog ─── */}
      <Dialog open={actionType === "adjust"} onOpenChange={open => !open && closeAction()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust Stock</DialogTitle>
            <DialogDescription>Manually adjust stock for <span className="font-medium">{actionProduct?.name}</span>.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Location *</Label>
              <Select value={actionLocationId} onValueChange={setActionLocationId}>
                <SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger>
                <SelectContent>
                  {activeLocations.map(l => {
                    const bal = balances.find(b => b.product_id === actionProduct?.id && b.location_id === l.id)
                    return <SelectItem key={l.id} value={l.id}>{l.name} (current: {bal?.quantity ?? 0})</SelectItem>
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Direction</Label>
              <Select value={actionDirection} onValueChange={v => setActionDirection(v as "increase" | "decrease")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="increase">Increase (+)</SelectItem>
                  <SelectItem value="decrease">Decrease (−)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Quantity *</Label>
              <Input type="number" min="0.01" step="any" placeholder="0" value={actionQuantity} onChange={e => setActionQuantity(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Reason *</Label>
              <Input placeholder="e.g. Stock count correction" value={actionReason} onChange={e => setActionReason(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea placeholder="Optional notes..." value={actionNotes} onChange={e => setActionNotes(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeAction} disabled={actionSaving}>Cancel</Button>
            <Button onClick={handleAction} disabled={actionSaving || !actionLocationId || !actionQuantity || !actionReason.trim()}>
              {actionSaving && <Loader2 className="mr-2 size-4 animate-spin" />}Apply Adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Set Threshold Dialog ─── */}
      <Dialog open={!!thresholdProduct} onOpenChange={open => !open && setThresholdProduct(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="size-5" />
              Low Stock Alert
            </DialogTitle>
            <DialogDescription>
              Set the threshold for <span className="font-medium">{thresholdProduct?.name}</span>. You&apos;ll be alerted when stock falls to or below this level.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {thresholdProduct && (
              <div className="rounded-md border bg-muted/50 px-3 py-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Current stock</span>
                <span className="font-semibold tabular-nums">{thresholdProduct.stock_on_hand} {thresholdProduct.unit_abbreviation || "units"}</span>
              </div>
            )}
            <div className="space-y-2">
              <Label>Low stock threshold</Label>
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 10"
                value={thresholdValue}
                onChange={e => setThresholdValue(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">Alert when stock ≤ this value. Leave empty to disable.</p>
            </div>
            <div className="space-y-2">
              <Label>Reorder quantity <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="Suggested reorder amount"
                value={reorderQty}
                onChange={e => setReorderQty(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="threshold-enabled"
                checked={thresholdEnabled}
                onCheckedChange={(v) => setThresholdEnabled(!!v)}
              />
              <Label htmlFor="threshold-enabled" className="text-sm font-normal cursor-pointer">
                Enable low stock alerts for this product
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setThresholdProduct(null)} disabled={thresholdSaving}>Cancel</Button>
            <Button onClick={saveThreshold} disabled={thresholdSaving}>
              {thresholdSaving && <Loader2 className="mr-2 size-4 animate-spin" />}Save Threshold
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Stock History Drawer ─── */}
      <StockHistoryDrawer
        open={!!stockHistoryProduct}
        onOpenChange={(open) => !open && setStockHistoryProduct(null)}
        productId={stockHistoryProduct?.id || null}
        productName={stockHistoryProduct?.name}
      />

      {/* ─── Stock Value Drawer ─── */}
      <StockValueSheet
        open={!!stockValueProduct}
        onOpenChange={(open) => !open && setStockValueProduct(null)}
        productId={stockValueProduct?.id || null}
        productName={stockValueProduct?.name}
      />
    </div>
  )
}
