"use client"

import * as React from "react"
import {
  type ColumnDef,
  type SortingState,
  type PaginationState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { useRouter, useParams } from "next/navigation"
import { format } from "date-fns"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import {
  ChevronFirstIcon, ChevronLastIcon, ChevronLeftIcon, ChevronRightIcon,
  Search, Loader2, ArrowUpDown, MapPin, ClipboardCheck,
  CheckCircle2, XCircle, AlertTriangle, ArrowLeft, CopyCheck,
  TrendingUp, TrendingDown, Minus, RotateCcw, Lock, ShieldCheck, Activity,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { SmartBackButton } from "@/components/ui/smart-back-button"

// ─── Types ──────────────────────────────────────────────────────────

interface StockTakeDetail {
  id: string
  business_id: string
  location_id: string
  location_name: string
  status: string
  reference: string | null
  notes: string | null
  started_at: string
  posted_at: string | null
  created_by_name: string | null
  concurrent_movements_count_at_post?: number
  had_concurrent_movements?: number
  items: StockTakeItemRow[]
  summary: {
    items_total: number
    items_counted: number
    discrepancies_count: number
    net_adjustment: number
  }
  concurrent_movements?: {
    count: number
    movements: {
      id: string
      product_id: string
      product_name: string
      movement_type: string
      quantity: number
      reason: string
      source_type: string | null
      created_at: string
    }[]
  }
}

interface StockTakeItemRow {
  id: string
  stock_take_id: string
  product_id: string
  expected_qty: number
  counted_qty: number | null
  discrepancy_qty: number
  unit_label: string | null
  product_name: string
  product_sku: string | null
  product_image: string | null
}

// ─── Page ───────────────────────────────────────────────────────────

export default function StockTakeDetailPage() {
  const { user } = useCurrentUser()
  const router = useRouter()
  const { id } = useParams<{ id: string }>()
  const isAdmin = user?.role === "owner" || user?.role === "admin"
  const paginationId = React.useId()

  const [data, setData] = React.useState<StockTakeDetail | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [posting, setPosting] = React.useState(false)
  const [canceling, setCanceling] = React.useState(false)
  const [postDialogOpen, setPostDialogOpen] = React.useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = React.useState(false)
  const [recounting, setRecounting] = React.useState(false)

  // Local counted values (keyed by product_id)
  const [countedValues, setCountedValues] = React.useState<Record<string, string>>({})
  const [hasUnsaved, setHasUnsaved] = React.useState(false)

  // Search filter
  const [search, setSearch] = React.useState("")
  const [showOnlyWithStock, setShowOnlyWithStock] = React.useState(false)

  // Table prefs
  const {
    loaded: prefsLoaded,
    pageSize,
    columnVisibility,
    onPageSizeChange,
    onColumnVisibilityChange,
  } = useTablePreferences({
    pageKey: "ws_stock_take_items",
    defaultPageSize: 50,
    defaultColumnVisibility: {
      product_sku: true,
      expected_qty: true,
      counted_qty: true,
      discrepancy_qty: true,
    },
  })

  const [sorting, setSorting] = React.useState<SortingState>([])
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize })
  React.useEffect(() => { setPagination(prev => ({ ...prev, pageSize })) }, [pageSize])

  // Fetch
  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/stock-takes/${id}`)
      if (!res.ok) {
        toast.error("Stock take not found")
        router.push("/inventory/stock-take")
        return
      }
      const d = await res.json() as StockTakeDetail
      setData(d)
      // Init local counted values
      const vals: Record<string, string> = {}
      for (const item of d.items) {
        vals[item.product_id] = item.counted_qty !== null ? String(item.counted_qty) : ""
      }
      setCountedValues(vals)
      setHasUnsaved(false)
    } catch {
      toast.error("Failed to load stock take")
    } finally {
      setLoading(false)
    }
  }, [id, router])

  React.useEffect(() => { fetchData() }, [fetchData])

  const isEditable = data?.status === "in_progress"
  const isPosted = data?.status === "posted"

  // Update local counted value
  const setCountedQty = (productId: string, value: string) => {
    setCountedValues(prev => ({ ...prev, [productId]: value }))
    setHasUnsaved(true)
  }

  // Save all counted quantities
  const handleSave = async () => {
    if (!data) return
    setSaving(true)
    try {
      const items = data.items.map(item => ({
        product_id: item.product_id,
        counted_qty: countedValues[item.product_id] !== "" ? Number(countedValues[item.product_id]) : null,
      }))
      const res = await fetch(`/api/stock-takes/${id}/items`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      })
      if (!res.ok) {
        const err = await res.json()
        if (res.status === 409) {
          toast.error(err.error || "Stock take is locked")
        } else {
          toast.error(err.error || "Failed to save")
        }
        return
      }
      toast.success("Counts saved")
      setHasUnsaved(false)
      await fetchData()
    } catch {
      toast.error("Failed to save counts")
    } finally {
      setSaving(false)
    }
  }

  // Mark all counted = expected
  const handleMarkAllAsExpected = () => {
    if (!data) return
    const vals: Record<string, string> = {}
    for (const item of data.items) {
      vals[item.product_id] = String(item.expected_qty)
    }
    setCountedValues(vals)
    setHasUnsaved(true)
    toast.info("All items marked as counted = expected. Save to confirm.")
  }

  // Post
  const handlePost = async () => {
    setPosting(true)
    try {
      // Save first if unsaved
      if (hasUnsaved) {
        const items = data!.items.map(item => ({
          product_id: item.product_id,
          counted_qty: countedValues[item.product_id] !== "" ? Number(countedValues[item.product_id]) : null,
        }))
        await fetch(`/api/stock-takes/${id}/items`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        })
      }

      const res = await fetch(`/api/stock-takes/${id}/post`, { method: "POST" })
      const result = await res.json()
      if (!res.ok) {
        if (res.status === 409) {
          toast.error(result.error || "Stock take is already posted and locked.")
        } else {
          toast.error(result.error || "Failed to post")
        }
        return
      }
      toast.success(`Stock take posted. ${result.movements_created} adjustment${result.movements_created !== 1 ? "s" : ""} created.`)
      setPostDialogOpen(false)
      window.dispatchEvent(new Event("inventory-changed"))
      await fetchData()
    } catch {
      toast.error("Failed to post stock take")
    } finally {
      setPosting(false)
    }
  }

  // Recount — creates a new stock take from the posted one
  const handleRecount = async () => {
    setRecounting(true)
    try {
      const res = await fetch(`/api/stock-takes/${id}/recount`, { method: "POST" })
      const result = await res.json()
      if (!res.ok) {
        if (result.existing_id) {
          toast.error(result.error || "An active stock take already exists for this location")
          router.push(`/inventory/stock-take/${result.existing_id}`)
        } else {
          toast.error(result.error || "Failed to create recount")
        }
        return
      }
      toast.success("Recount stock take created. Redirecting...")
      router.push(`/inventory/stock-take/${result.new_stock_take_id}`)
    } catch {
      toast.error("Failed to create recount")
    } finally {
      setRecounting(false)
    }
  }

  // Cancel
  const handleCancel = async () => {
    setCanceling(true)
    try {
      const res = await fetch(`/api/stock-takes/${id}/cancel`, { method: "POST" })
      const result = await res.json()
      if (!res.ok) {
        if (res.status === 409) {
          toast.error(result.error || "Stock take is locked")
        } else {
          toast.error(result.error || "Failed to cancel")
        }
        return
      }
      toast.success("Stock take canceled")
      setCancelDialogOpen(false)
      await fetchData()
    } catch {
      toast.error("Failed to cancel stock take")
    } finally {
      setCanceling(false)
    }
  }

  // Filter items by search
  const filteredItems = React.useMemo(() => {
    if (!data) return []
    let items = data.items
    if (showOnlyWithStock) {
      items = items.filter(i => {
        const countedVal = countedValues[i.product_id]
        const hasCounted = countedVal !== "" && countedVal !== undefined && Number(countedVal) !== 0
        return i.expected_qty !== 0 || hasCounted
      })
    }
    if (search) {
      const q = search.toLowerCase()
      items = items.filter(i =>
        i.product_name.toLowerCase().includes(q) ||
        (i.product_sku && i.product_sku.toLowerCase().includes(q))
      )
    }
    return items
  }, [data, search, showOnlyWithStock, countedValues])

  // Compute live summary from local values
  const liveSummary = React.useMemo(() => {
    if (!data) return { items_total: 0, items_counted: 0, discrepancies_count: 0, net_adjustment: 0 }
    let counted = 0, discrepancies = 0, netAdj = 0
    for (const item of data.items) {
      const val = countedValues[item.product_id]
      if (val !== "" && val !== undefined) {
        counted++
        const cQty = Number(val)
        const disc = cQty - item.expected_qty
        if (disc !== 0) {
          discrepancies++
          netAdj += disc
        }
      }
    }
    return {
      items_total: data.items.length,
      items_counted: counted,
      discrepancies_count: discrepancies,
      net_adjustment: Math.round(netAdj * 100) / 100,
    }
  }, [data, countedValues])

  // Columns
  const columns = React.useMemo<ColumnDef<StockTakeItemRow>[]>(() => [
    {
      accessorKey: "product_name",
      header: ({ column }) => (
        <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={() => column.toggleSorting()}>
          Product
          <ArrowUpDown className="ml-1 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5 min-w-[180px]">
          <Avatar className="size-8 rounded-md">
            {row.original.product_image && <AvatarImage src={row.original.product_image} alt={row.original.product_name} className="object-cover" />}
            <AvatarFallback className="rounded-md text-[10px] font-medium bg-muted">
              {row.original.product_name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{row.original.product_name}</p>
            {row.original.product_sku && (
              <p className="text-xs text-muted-foreground">{row.original.product_sku}</p>
            )}
          </div>
        </div>
      ),
      filterFn: "includesString",
    },
    {
      accessorKey: "expected_qty",
      header: () => <div className="text-right">Expected</div>,
      cell: ({ row }) => (
        <div className="text-right font-mono text-sm tabular-nums">
          {row.original.expected_qty}
          <span className="text-xs text-muted-foreground ml-1">{row.original.unit_label}</span>
        </div>
      ),
    },
    {
      id: "counted_qty",
      header: () => <div className="text-right">Counted</div>,
      cell: ({ row }) => {
        const item = row.original
        if (!isEditable) {
          return (
            <div className="text-right font-mono text-sm tabular-nums">
              {item.counted_qty !== null ? item.counted_qty : <span className="text-muted-foreground">—</span>}
              {item.counted_qty !== null && <span className="text-xs text-muted-foreground ml-1">{item.unit_label}</span>}
            </div>
          )
        }
        return (
          <div className="flex justify-end">
            <Input
              type="number"
              min="0"
              step="any"
              className="w-24 h-8 text-right font-mono text-sm tabular-nums"
              value={countedValues[item.product_id] ?? ""}
              onChange={e => setCountedQty(item.product_id, e.target.value)}
              placeholder="—"
            />
          </div>
        )
      },
    },
    {
      accessorKey: "discrepancy_qty",
      header: () => <div className="text-right">Discrepancy</div>,
      cell: ({ row }) => {
        const item = row.original
        const val = countedValues[item.product_id]
        const hasCount = val !== "" && val !== undefined
        if (!hasCount) return <div className="text-right text-muted-foreground">—</div>
        const disc = Number(val) - item.expected_qty
        const rounded = Math.round(disc * 100) / 100
        if (rounded === 0) {
          return (
            <div className="text-right flex items-center justify-end gap-1 text-green-600 dark:text-green-400">
              <Minus className="size-3" />
              <span className="font-mono text-sm">0</span>
            </div>
          )
        }
        return (
          <div className={cn(
            "text-right flex items-center justify-end gap-1 font-mono text-sm",
            rounded > 0 ? "text-blue-600 dark:text-blue-400" : "text-red-600 dark:text-red-400"
          )}>
            {rounded > 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
            <span>{rounded > 0 ? "+" : ""}{rounded}</span>
          </div>
        )
      },
      sortingFn: (rowA, rowB) => {
        const getDisc = (r: StockTakeItemRow) => {
          const v = countedValues[r.product_id]
          if (v === "" || v === undefined) return 0
          return Number(v) - r.expected_qty
        }
        return getDisc(rowA.original) - getDisc(rowB.original)
      },
    },
  ], [isEditable, countedValues])

  const pageCount = Math.ceil(filteredItems.length / pagination.pageSize)

  const table = useReactTable({
    data: filteredItems,
    columns,
    state: { sorting, pagination, columnVisibility },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater
      onColumnVisibilityChange(next)
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageLoader message="Loading stock take..." />
      </div>
    )
  }

  if (!data) return null

  const breadcrumbs = [
    { label: "Workspace" },
    { label: "Inventory", href: "/inventory/stock" },
    { label: "Stock Take", href: "/inventory/stock-take" },
    { label: data.reference || `#${data.id.slice(0, 8)}` },
  ]

  const statusBadge = (status: string) => {
    switch (status) {
      case "in_progress":
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800">In Progress</Badge>
      case "posted":
        return (
          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950/30 dark:text-green-400 dark:border-green-800 gap-1">
            <Lock className="size-3" />
            Posted
          </Badge>
        )
      case "canceled":
        return <Badge variant="outline" className="bg-gray-50 text-gray-500 border-gray-200 dark:bg-gray-950/30 dark:text-gray-400 dark:border-gray-700">Canceled</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="flex flex-col min-h-screen">
      <PageHeader breadcrumbs={breadcrumbs} />
      <section className="flex-1 p-4 md:p-6 space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SmartBackButton fallbackHref="/inventory/stock-take" size="icon" className="size-8" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">
                  {data.reference || `Stock Take #${data.id.slice(0, 8)}`}
                </h1>
                {statusBadge(data.status)}
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground mt-0.5">
                <span className="flex items-center gap-1"><MapPin className="size-3.5" /> {data.location_name}</span>
                <span>Expected snapshot taken at {format(new Date(data.started_at), "MMM d, yyyy HH:mm")}</span>
                {data.created_by_name && <span>by {data.created_by_name}</span>}
                {data.posted_at && <span>· Posted {format(new Date(data.posted_at), "MMM d, yyyy HH:mm")}</span>}
                {isPosted && data.concurrent_movements_count_at_post != null && (
                  <span className={data.had_concurrent_movements ? "text-orange-600 dark:text-orange-400" : ""}>
                    · Movements during count (saved at post): {data.concurrent_movements_count_at_post}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Locked Alert Banner */}
        {isPosted && (
          <Alert className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
            <ShieldCheck className="size-4 text-amber-600 dark:text-amber-400" />
            <AlertTitle className="text-amber-800 dark:text-amber-300">Posted stock take is locked</AlertTitle>
            <AlertDescription className="text-amber-700 dark:text-amber-400">
              This stock take is locked to protect audit history. To correct counts, use <strong>Recount</strong> to create a new stock take with fresh expected quantities.
            </AlertDescription>
          </Alert>
        )}

        {/* Concurrent Movements Warning */}
        {data.concurrent_movements && data.concurrent_movements.count > 0 && (
          <Alert className="border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/30">
            <Activity className="size-4 text-orange-600 dark:text-orange-400" />
            <AlertTitle className="text-orange-800 dark:text-orange-300">
              Inventory changed {isPosted ? "while this count was open" : "during this count"}: {data.concurrent_movements.count} movement{data.concurrent_movements.count !== 1 ? "s" : ""}
            </AlertTitle>
            <AlertDescription className="text-orange-700 dark:text-orange-400">
              {isPosted
                ? "Movements occurred at this location between the count start and posting. The posted adjustments were based on the original expected snapshot."
                : "Posting will set system stock to the counted quantities. If stock moved during the count, consider using Recount to avoid confusion."
              }
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 ml-1 text-orange-700 dark:text-orange-300 underline"
                onClick={() => router.push(`/inventory/movements?location=${data.location_id}&after=${encodeURIComponent(data.started_at)}`)}
              >
                View movements →
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Items Total</p>
            <p className="text-2xl font-bold mt-1">{liveSummary.items_total}</p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Counted</p>
            <p className={cn("text-2xl font-bold mt-1", liveSummary.items_counted === liveSummary.items_total ? "text-green-600" : "text-blue-600")}>
              {liveSummary.items_counted}
            </p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Discrepancies</p>
            <p className={cn("text-2xl font-bold mt-1", liveSummary.discrepancies_count > 0 ? "text-amber-600" : "")}>
              {liveSummary.discrepancies_count}
            </p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Net Adjustment</p>
            <p className={cn(
              "text-2xl font-bold mt-1",
              liveSummary.net_adjustment > 0 ? "text-blue-600" : liveSummary.net_adjustment < 0 ? "text-red-600" : ""
            )}>
              {liveSummary.net_adjustment > 0 ? "+" : ""}{liveSummary.net_adjustment}
            </p>
          </div>
        </div>

        {/* Actions bar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Button
            variant={showOnlyWithStock ? "default" : "outline"}
            size="sm"
            className={cn("h-9", showOnlyWithStock && "bg-amber-600 hover:bg-amber-700 text-white")}
            onClick={() => setShowOnlyWithStock(prev => !prev)}
          >
            <AlertTriangle className="mr-1 size-3.5" />
            Hide zero stock
          </Button>

          {isEditable && (
            <>
              <Button variant="outline" size="sm" className="h-9" onClick={handleMarkAllAsExpected}>
                <CopyCheck className="mr-1 size-3.5" /> Mark all as expected
              </Button>
              <Button size="sm" className="h-9" onClick={handleSave} disabled={saving || !hasUnsaved}>
                {saving && <Loader2 className="mr-1 size-3.5 animate-spin" />}
                Save counts
              </Button>
            </>
          )}

          <div className="ml-auto flex items-center gap-2">
            {isEditable && isAdmin && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 text-red-600 hover:text-red-700 border-red-200 hover:border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-800"
                  onClick={() => setCancelDialogOpen(true)}
                >
                  <XCircle className="mr-1 size-3.5" /> Cancel
                </Button>
                <Button
                  size="sm"
                  className="h-9 bg-green-600 hover:bg-green-700 text-white"
                  onClick={() => setPostDialogOpen(true)}
                  disabled={liveSummary.items_counted === 0}
                >
                  <CheckCircle2 className="mr-1 size-3.5" /> Post Adjustments
                </Button>
              </>
            )}
            {isPosted && isAdmin && (
              <Button
                variant="outline"
                size="sm"
                className="h-9"
                onClick={handleRecount}
                disabled={recounting}
              >
                {recounting ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <RotateCcw className="mr-1 size-3.5" />}
                Recount
              </Button>
            )}
            {data.status === "canceled" && isAdmin && (
              <Button
                variant="outline"
                size="sm"
                className="h-9"
                onClick={async () => {
                  const res = await fetch(`/api/stock-takes/${id}/reopen`, { method: "POST" })
                  const d = await res.json()
                  if (!res.ok) { toast.error(d.error || "Failed to reopen"); return }
                  toast.success("Stock take reopened")
                  await fetchData()
                }}
              >
                <RotateCcw className="mr-1 size-3.5" /> Reopen
              </Button>
            )}
            {data.status === "posted" && (
              <Button
                variant="outline"
                size="sm"
                className="h-9"
                onClick={() => router.push(`/inventory/movements?source=stock_take&source_id=${data.id}`)}
              >
                View Movements
              </Button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map(hg => (
                <TableRow key={hg.id}>
                  {hg.headers.map(h => (
                    <TableHead key={h.id}>
                      {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <ClipboardCheck className="size-8 text-muted-foreground/50" />
                      <p>No items found.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map(row => {
                  const item = row.original
                  const val = countedValues[item.product_id]
                  const hasCount = val !== "" && val !== undefined
                  const disc = hasCount ? Number(val) - item.expected_qty : 0
                  const hasDiscrepancy = hasCount && disc !== 0
                  return (
                    <TableRow
                      key={row.id}
                      className={cn(
                        hasDiscrepancy && disc > 0 && "bg-blue-50/50 dark:bg-blue-950/10",
                        hasDiscrepancy && disc < 0 && "bg-red-50/50 dark:bg-red-950/10",
                      )}
                    >
                      {row.getVisibleCells().map(cell => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between gap-8">
          <div className="flex items-center gap-3">
            <Label className="max-sm:sr-only" htmlFor={paginationId}>Rows per page</Label>
            <Select value={String(pagination.pageSize)} onValueChange={v => { const n = Number(v); setPagination(p => ({ ...p, pageSize: n, pageIndex: 0 })); onPageSizeChange(n) }}>
              <SelectTrigger className="w-fit whitespace-nowrap" id={paginationId}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
                {[25, 50, 100].map(v => (
                  <SelectItem key={v} value={String(v)}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
            <p aria-live="polite" className="whitespace-nowrap text-muted-foreground text-sm">
              <span className="text-foreground">
                {filteredItems.length === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1}-{Math.min((pagination.pageIndex + 1) * pagination.pageSize, filteredItems.length)}
              </span>{" "}
              of <span className="text-foreground">{filteredItems.length}</span>
            </p>
          </div>
          <div>
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <Button aria-label="Go to first page" className="disabled:pointer-events-none disabled:opacity-50" disabled={pagination.pageIndex === 0} onClick={() => setPagination(p => ({ ...p, pageIndex: 0 }))} size="icon" variant="outline">
                    <ChevronFirstIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to previous page" className="disabled:pointer-events-none disabled:opacity-50" disabled={pagination.pageIndex === 0} onClick={() => setPagination(p => ({ ...p, pageIndex: p.pageIndex - 1 }))} size="icon" variant="outline">
                    <ChevronLeftIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to next page" className="disabled:pointer-events-none disabled:opacity-50" disabled={pagination.pageIndex >= pageCount - 1} onClick={() => setPagination(p => ({ ...p, pageIndex: p.pageIndex + 1 }))} size="icon" variant="outline">
                    <ChevronRightIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to last page" className="disabled:pointer-events-none disabled:opacity-50" disabled={pagination.pageIndex >= pageCount - 1} onClick={() => setPagination(p => ({ ...p, pageIndex: pageCount - 1 }))} size="icon" variant="outline">
                    <ChevronLastIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      </section>

      {/* Post Confirmation Dialog */}
      <AlertDialog open={postDialogOpen} onOpenChange={setPostDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-amber-500" />
              Post Stock Take Adjustments
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="text-sm text-muted-foreground space-y-2">
                <p>
                  This will create <strong>{liveSummary.discrepancies_count} inventory adjustment movement{liveSummary.discrepancies_count !== 1 ? "s" : ""}</strong> and
                  change stock quantities at <strong>{data.location_name}</strong>.
                </p>
                <p>
                  Net adjustment: <strong className={cn(
                    liveSummary.net_adjustment > 0 ? "text-blue-600" : liveSummary.net_adjustment < 0 ? "text-red-600" : ""
                  )}>
                    {liveSummary.net_adjustment > 0 ? "+" : ""}{liveSummary.net_adjustment} units
                  </strong>
                </p>
                {data.concurrent_movements && data.concurrent_movements.count > 0 && (
                  <div className="rounded-md border border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-950/30 p-3 space-y-1">
                    <p className="text-orange-700 dark:text-orange-300 font-medium flex items-center gap-1.5">
                      <Activity className="size-4" />
                      Inventory changed during this count
                    </p>
                    <p className="text-orange-600 dark:text-orange-400 text-xs">
                      {data.concurrent_movements.count} movement{data.concurrent_movements.count !== 1 ? "s" : ""} occurred at this location since the count started.
                      Posting will set system stock to the counted quantities. If stock moved during the count, consider canceling and using <strong>Recount</strong> to avoid confusion.
                    </p>
                  </div>
                )}
                <p className="text-amber-600 dark:text-amber-400 font-medium">
                  This action cannot be undone automatically.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-green-600 hover:bg-green-700 text-white px-4"
              onClick={handlePost}
              disabled={posting}
            >
              {posting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Post Adjustments
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel Confirmation Dialog */}
      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Stock Take</AlertDialogTitle>
            <AlertDialogDescription>
              This will cancel the stock take. No inventory adjustments will be made. Any counted quantities will be preserved for reference but cannot be posted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep counting</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white px-4"
              onClick={handleCancel}
              disabled={canceling}
            >
              {canceling && <Loader2 className="mr-2 size-4 animate-spin" />}
              Cancel Stock Take
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
