"use client"

import * as React from "react"
import { format } from "date-fns"
import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  type SortingState,
  type PaginationState,
  type VisibilityState,
  type RowSelectionState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { UserInspectDialog, type InspectUserData } from "@/components/users/user-inspect-dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import {
  ChevronUpIcon,
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Loader2,
  Truck,
  Plus,
  MapPin,
  Eye,
  Trash2,
  Archive,
  ArchiveRestore,
  Download,
  Printer,
  RotateCcwIcon,
  ListFilterIcon,
  CircleXIcon,
  Columns3Icon,
  CalendarIcon,
  EllipsisIcon,
  StickyNote,
} from "lucide-react"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ShipmentDetailDrawer } from "@/components/inventory/shipment-detail-drawer"
import { DeleteShipmentDialog } from "@/components/inventory/delete-shipment-dialog"
import { ArchiveShipmentDialog } from "@/components/inventory/archive-shipment-dialog"
import { ShipmentReceiptDialog } from "@/components/inventory/shipment-receipt-dialog"

interface Receipt {
  id: string
  receipt_number: string | null
  location_name: string
  supplier_name: string | null
  reference_number: string | null
  notes: string | null
  received_at: string
  status: string
  total_items: number
  total_quantity: number
  created_by: string | null
  created_by_name: string | null
  created_by_email: string | null
  created_by_image: string | null
  created_at: string
  archived_at: string | null
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { dot: string; text: string; label: string }> = {
    completed: { dot: "bg-green-500", text: "text-green-700 dark:text-green-400", label: "Completed" },
    archived: { dot: "bg-muted-foreground", text: "text-muted-foreground", label: "Archived" },
  }
  const c = config[status] || { dot: "bg-blue-500", text: "text-blue-700 dark:text-blue-400", label: status }
  return (
    <Badge variant="outline" className="gap-1.5 font-medium">
      <span className={`size-1.5 rounded-full ${c.dot}`} />
      <span className={c.text}>{c.label}</span>
    </Badge>
  )
}

function getInitials(name: string): string {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
}

const multiColumnFilterFn: FilterFn<Receipt> = (row, _columnId, filterValue: string) => {
  const q = filterValue.toLowerCase()
  const r = row.original
  return !!(
    r.receipt_number?.toLowerCase().includes(q) ||
    r.supplier_name?.toLowerCase().includes(q) ||
    r.reference_number?.toLowerCase().includes(q) ||
    r.location_name?.toLowerCase().includes(q) ||
    r.created_by_name?.toLowerCase().includes(q) ||
    r.notes?.toLowerCase().includes(q)
  )
}

export default function ShipmentHistoryPage() {
  const tableId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const { user } = useCurrentUser()
  const router = useRouter()

  const [receipts, setReceipts] = React.useState<Receipt[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // Inspect user dialog
  const [inspectUser, setInspectUser] = React.useState<InspectUserData | null>(null)
  const [inspectUserOpen, setInspectUserOpen] = React.useState(false)

  // Filters
  const [filterDateFrom, setFilterDateFrom] = React.useState<Date | undefined>(undefined)
  const [filterDateTo, setFilterDateTo] = React.useState<Date | undefined>(undefined)
  const [filterStatus, setFilterStatus] = React.useState<string>("active")

  const prefs = useTablePreferences({ pageKey: "ws_shipment_history", defaultPageSize: 25 })

  // TanStack state
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 25 })

  // Drawer
  const [drawerReceiptId, setDrawerReceiptId] = React.useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = React.useState(false)

  // Delete dialog
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleteTarget, setDeleteTarget] = React.useState<Receipt | null>(null)

  // Archive dialog
  const [archiveDialogOpen, setArchiveDialogOpen] = React.useState(false)
  const [archiveTargets, setArchiveTargets] = React.useState<Receipt[]>([])

  // Row selection
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})

  // Print / PDF
  const [receiptDialogOpen, setReceiptDialogOpen] = React.useState(false)
  const [receiptDialogMode, setReceiptDialogMode] = React.useState<"pdf" | "print">("pdf")
  const [receiptDialogId, setReceiptDialogId] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (prefs.loaded) {
      setPagination(prev => ({ ...prev, pageSize: prefs.pageSize }))
      setColumnVisibility(prefs.columnVisibility)
    }
  }, [prefs.loaded, prefs.pageSize, prefs.columnVisibility])

  const fetchReceipts = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams({ limit: "500" })
      const res = await fetch(`/api/inventory-receipts?${params}`)
      if (res.ok) {
        const data = await res.json()
        let list: Receipt[] = data.receipts || []
        // Client-side date filtering
        if (filterDateFrom) {
          const from = filterDateFrom.toISOString().slice(0, 10)
          list = list.filter(r => r.received_at >= from)
        }
        if (filterDateTo) {
          const to = filterDateTo.toISOString().slice(0, 10) + "T23:59:59"
          list = list.filter(r => r.received_at <= to)
        }
        // Status filter
        if (filterStatus === "active") {
          list = list.filter(r => r.status !== "archived")
        } else if (filterStatus === "archived") {
          list = list.filter(r => r.status === "archived")
        }
        setReceipts(list)
      }
    } catch (err) {
      console.error("Failed to fetch receipts:", err)
    } finally {
      setIsLoading(false)
    }
  }, [filterDateFrom, filterDateTo, filterStatus])

  React.useEffect(() => { fetchReceipts() }, [fetchReceipts])

  const openDetail = (id: string) => {
    setDrawerReceiptId(id)
    setDrawerOpen(true)
  }

  const openDeleteDialog = (receipt: Receipt) => {
    setDeleteTarget(receipt)
    setDeleteDialogOpen(true)
  }

  const openArchiveDialog = (receipts: Receipt[]) => {
    setArchiveTargets(receipts)
    setArchiveDialogOpen(true)
  }

  const handleArchiveSuccess = () => {
    table.resetRowSelection()
    fetchReceipts()
  }

  const handleDeleteSuccess = () => {
    table.resetRowSelection()
    fetchReceipts()
  }

  const openReceiptDialog = (id: string, mode: "pdf" | "print") => {
    setReceiptDialogId(id)
    setReceiptDialogMode(mode)
    setReceiptDialogOpen(true)
  }

  const handleExportCsv = React.useCallback(() => {
    const rows = table.getFilteredRowModel().rows.map(r => r.original)
    if (rows.length === 0) { toast.error("No data to export"); return }

    const escape = (v: string | null | undefined) => {
      if (!v) return ""
      const s = String(v)
      return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s
    }

    const header = ["Receipt #", "Status", "Location", "Supplier", "Reference", "Items", "Total Qty", "Received At", "Received By"]
    const csvRows = rows.map(r => [
      escape(r.receipt_number),
      r.status,
      escape(r.location_name),
      escape(r.supplier_name),
      escape(r.reference_number),
      r.total_items,
      r.total_quantity,
      r.received_at ? format(new Date(r.received_at), "yyyy-MM-dd HH:mm") : "",
      escape(r.created_by_name || r.created_by_email),
    ].join(","))

    const csv = [header.join(","), ...csvRows].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `shipment-history-${format(new Date(), "yyyy-MM-dd")}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${rows.length} shipment${rows.length !== 1 ? "s" : ""} to CSV`)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Columns
  const columns = React.useMemo<ColumnDef<Receipt>[]>(() => [
    {
      id: "select",
      enableHiding: false,
      enableSorting: false,
      size: 38,
      header: ({ table }) => (
        <Checkbox
          aria-label="Select all"
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        />
      ),
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Checkbox
            aria-label="Select row"
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
          />
        </div>
      ),
    },
    {
      accessorKey: "receipt_number",
      header: "Receipt #", size: 120, enableHiding: false, filterFn: multiColumnFilterFn,
      cell: ({ row }) => (
        <button
          onClick={(e) => { e.stopPropagation(); openDetail(row.original.id) }}
          className="font-mono text-sm font-medium text-primary hover:underline"
        >
          {row.original.receipt_number || "—"}
        </button>
      ),
    },
    {
      accessorKey: "received_at",
      header: "Date", size: 140,
      cell: ({ row }) => (
        <span className="text-sm whitespace-nowrap">
          {format(new Date(row.original.received_at), "MMM d, yyyy")}
          <span className="text-muted-foreground ml-1.5 text-xs">
            {format(new Date(row.original.received_at), "HH:mm")}
          </span>
        </span>
      ),
    },
    {
      accessorKey: "location_name",
      header: "Location", size: 150,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="text-sm truncate">{row.original.location_name}</span>
        </div>
      ),
    },
    {
      accessorKey: "supplier_name",
      header: "Supplier", size: 160,
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.supplier_name || "—"}</span>
      ),
    },
    {
      accessorKey: "reference_number",
      header: "PO / Reference", size: 140,
      cell: ({ row }) => (
        <span className="text-sm font-mono text-muted-foreground">{row.original.reference_number || "—"}</span>
      ),
    },
    {
      id: "notes",
      accessorKey: "notes",
      header: "Notes", size: 50,
      cell: ({ row }) => {
        const notes = row.original.notes
        if (!notes) return <span className="text-muted-foreground">—</span>
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" className="flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors">
                <StickyNote className="size-3.5" />
                
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs whitespace-pre-wrap text-sm">
              {notes}
            </TooltipContent>
          </Tooltip>
        )
      },
    },
    {
      accessorKey: "total_items",
      header: "Items", size: 70,
      cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.total_items}</span>,
    },
    {
      accessorKey: "total_quantity",
      header: "Units", size: 70,
      cell: ({ row }) => <span className="text-sm tabular-nums font-medium">{row.original.total_quantity}</span>,
    },
    {
      accessorKey: "status",
      header: "Status", size: 120,
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "created_by",
      accessorFn: (row) => row.created_by_name || "System",
      header: "By", size: 180,
      cell: ({ row }) => {
        const r = row.original
        if (!r.created_by_name) return <span className="text-xs text-muted-foreground">System</span>
        return (
          <button
            type="button"
            className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={(e) => { e.stopPropagation(); setInspectUser({ name: r.created_by_name!, email: r.created_by_email, image: r.created_by_image, userId: r.created_by }); setInspectUserOpen(true) }}
          >
            <Avatar className="size-6">
              {r.created_by_image && <AvatarImage src={r.created_by_image} alt={r.created_by_name} />}
              <AvatarFallback className="text-[10px] font-medium bg-primary/10 text-primary">
                {getInitials(r.created_by_name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 text-left">
              <p className="text-xs font-medium truncate leading-tight">{r.created_by_name}</p>
              {r.created_by_email && (
                <p className="text-[10px] text-muted-foreground truncate leading-tight">{r.created_by_email}</p>
              )}
            </div>
          </button>
        )
      },
    },
    {
      id: "actions", enableHiding: false, enableSorting: false, size: 50,
      header: () => null,
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
              <EllipsisIcon className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => openDetail(row.original.id)}>
              <Eye className="mr-2 h-4 w-4" /> View details
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => openReceiptDialog(row.original.id, "print")}>
              <Printer className="mr-2 h-4 w-4" /> Print receipt
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openReceiptDialog(row.original.id, "pdf")}>
              <Download className="mr-2 h-4 w-4" /> Download PDF
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => openArchiveDialog([row.original])}>
              {row.original.status === "archived" ? (
                <><ArchiveRestore className="mr-2 h-4 w-4" /> Unarchive</>
              ) : (
                <><Archive className="mr-2 h-4 w-4" /> Archive</>
              )}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => openDeleteDialog(row.original)}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Delete shipment
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ], [])

  const table = useReactTable({
    data: receipts,
    columns,
    state: { sorting, columnFilters, columnVisibility, pagination, rowSelection },
    getRowId: (row) => row.id,
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: (updater) => { const next = typeof updater === "function" ? updater(columnVisibility) : updater; setColumnVisibility(next); prefs.onColumnVisibilityChange(next) },
    onPaginationChange: (updater) => { const next = typeof updater === "function" ? updater(pagination) : updater; setPagination(next); if (next.pageSize !== pagination.pageSize) prefs.onPageSizeChange(next.pageSize) },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const selectedRows = table.getSelectedRowModel().rows
  const searchValue = (table.getColumn("receipt_number")?.getFilterValue() as string) ?? ""
  const hasActiveFilters = !!searchValue || !!filterDateFrom || !!filterDateTo || filterStatus !== "active"

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("receipt_number")?.setFilterValue("")
    setFilterDateFrom(undefined)
    setFilterDateTo(undefined)
    setFilterStatus("active")
    if (inputRef.current) { inputRef.current.value = ""; inputRef.current.focus() }
  }

  if (isLoading && receipts.length === 0) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Shipments", href: "/inventory/receive" }, { label: "Shipment History" }]} />
        <PageLoader message="Loading shipments..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Shipments", href: "/inventory/receive" }, { label: "Shipment History" }]} />

      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Shipment History</h1>
            <p className="text-sm text-muted-foreground">
              View and inspect all received shipments. {receipts.length} total shipment{receipts.length !== 1 ? "s" : ""}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExportCsv}>
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
            <Button onClick={() => router.push("/inventory/receive")}>
              <Plus className="mr-2 h-4 w-4" />
              Receive Shipment
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          {/* Filters and Bulk Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Input
                ref={inputRef}
                value={searchValue}
                onChange={(e) => table.getColumn("receipt_number")?.setFilterValue(e.target.value)}
                placeholder="Search shipments..."
                className={cn("peer min-w-60 ps-9", Boolean(searchValue) && "pe-9")}
              />
              <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50">
                <ListFilterIcon aria-hidden="true" size={16} />
              </div>
              {Boolean(searchValue) && (
                <button
                  aria-label="Clear filter"
                  className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground"
                  onClick={() => { table.getColumn("receipt_number")?.setFilterValue(""); inputRef.current?.focus() }}
                  type="button"
                >
                  <CircleXIcon aria-hidden="true" size={16} />
                </button>
              )}
            </div>

            <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPagination(p => ({ ...p, pageIndex: 0 })) }}>
              <SelectTrigger className="w-[130px] h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
                <SelectItem value="all">All</SelectItem>
              </SelectContent>
            </Select>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-[150px] justify-start text-left font-normal h-9 text-sm", !filterDateFrom && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 size-4" />
                  {filterDateFrom ? format(filterDateFrom, "MM/dd/yyyy") : "From date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={filterDateFrom} onSelect={d => { setFilterDateFrom(d); setPagination(p => ({ ...p, pageIndex: 0 })) }} defaultMonth={filterDateFrom} />
                <div className="flex items-center justify-between border-t px-3 py-2">
                  <Button variant="ghost" size="sm" onClick={() => setFilterDateFrom(undefined)}>Clear</Button>
                  <Button variant="ghost" size="sm" onClick={() => setFilterDateFrom(new Date())}>Today</Button>
                </div>
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-[150px] justify-start text-left font-normal h-9 text-sm", !filterDateTo && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 size-4" />
                  {filterDateTo ? format(filterDateTo, "MM/dd/yyyy") : "To date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={filterDateTo} onSelect={d => { setFilterDateTo(d); setPagination(p => ({ ...p, pageIndex: 0 })) }} defaultMonth={filterDateTo} />
                <div className="flex items-center justify-between border-t px-3 py-2">
                  <Button variant="ghost" size="sm" onClick={() => setFilterDateTo(undefined)}>Clear</Button>
                  <Button variant="ghost" size="sm" onClick={() => setFilterDateTo(new Date())}>Today</Button>
                </div>
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline"><Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />View</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                {table.getAllColumns().filter(c => c.getCanHide() && !(c.columnDef.meta as any)?.hidden).map(column => (
                  <DropdownMenuCheckboxItem checked={column.getIsVisible()} className="capitalize" key={column.id} onCheckedChange={(v) => column.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>
                    {typeof column.columnDef.header === "string" ? column.columnDef.header : column.id.replace(/_/g, " ")}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="outline" onClick={handleClearFilters} disabled={!hasActiveFilters}>
              <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />Clear Filters
            </Button>

              <Button
                variant="outline"
                onClick={() => table.resetRowSelection()}
                disabled={selectedRows.length === 0}
              >
                <CircleXIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Clear Selection
              </Button>
            </div>

            {/* Bulk Actions */}
            <div className="flex items-center gap-3">
              {selectedRows.length > 0 && selectedRows.every(r => r.original.status !== "archived") && (
                <Button
                  variant="outline"
                  onClick={() => openArchiveDialog(selectedRows.map(r => r.original))}
                >
                  <Archive aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                  Archive
                  <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                    {selectedRows.length}
                  </span>
                </Button>
              )}
              {selectedRows.length > 0 && selectedRows.every(r => r.original.status === "archived") && (
                <Button
                  variant="outline"
                  onClick={() => openArchiveDialog(selectedRows.map(r => r.original))}
                >
                  <ArchiveRestore aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                  Unarchive
                  <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                    {selectedRows.length}
                  </span>
                </Button>
              )}
            </div>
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
                            <div className="flex h-full cursor-pointer select-none items-center justify-between gap-2 hover:bg-accent rounded-md transition-colors -m-1 p-1" onClick={header.column.getToggleSortingHandler()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); header.column.getToggleSortingHandler()?.(e) } }} tabIndex={0}>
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
                  table.getRowModel().rows.map(row => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map(cell => (
                          <TableCell className="last:py-0" key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell className="h-48 text-center" colSpan={columns.length}>
                      <div className="flex flex-col items-center justify-center gap-4">
                        <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                          <Truck className="size-8 text-muted-foreground/50" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">{hasActiveFilters ? "No shipments match your filters" : "No shipments yet"}</p>
                          <p className="text-sm text-muted-foreground">{hasActiveFilters ? "Try adjusting your filters." : "Receive your first shipment to see it here."}</p>
                        </div>
                        {hasActiveFilters ? (
                          <Button variant="outline" onClick={handleClearFilters}>Clear Filters</Button>
                        ) : (
                          <Button onClick={() => router.push("/inventory/receive")}>
                            <Plus className="mr-2 h-4 w-4" /> Receive Shipment
                          </Button>
                        )}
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
      </section>

      <ShipmentDetailDrawer
        receiptId={drawerReceiptId}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onArchived={fetchReceipts}
      />

      <DeleteShipmentDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        shipment={deleteTarget ? {
          id: deleteTarget.id,
          receipt_number: deleteTarget.receipt_number,
          total_items: deleteTarget.total_items,
          total_quantity: deleteTarget.total_quantity,
          location_name: deleteTarget.location_name,
        } : null}
        onSuccess={handleDeleteSuccess}
      />

      <ArchiveShipmentDialog
        open={archiveDialogOpen}
        onOpenChange={setArchiveDialogOpen}
        shipments={archiveTargets.map(r => ({
          id: r.id,
          receipt_number: r.receipt_number,
          status: r.status,
        }))}
        onSuccess={handleArchiveSuccess}
      />

      <ShipmentReceiptDialog
        open={receiptDialogOpen}
        onOpenChange={setReceiptDialogOpen}
        receiptId={receiptDialogId}
        mode={receiptDialogMode}
      />

      <UserInspectDialog open={inspectUserOpen} onOpenChange={setInspectUserOpen} user={inspectUser} />
    </div>
  )
}
