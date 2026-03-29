"use client"

import * as React from "react"
import { toast } from "sonner"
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
import { 
  Plus, 
  MoreHorizontal, 
  Pencil, 
  Trash2, 
  ChevronFirstIcon, 
  ChevronLastIcon, 
  ChevronLeftIcon, 
  ChevronRightIcon,
  ChevronUpIcon,
  ChevronDownIcon, 
  FileText, 
  ToggleLeft, 
  ToggleRight, 
  ListFilterIcon, 
  Palette, 
  Loader2,
  CircleXIcon,
  Columns3Icon,
  FilterIcon,
  CircleAlertIcon,
  Power,
  PowerOff,
  RotateCcwIcon,
  Sparkles,
} from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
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
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { StatusInvoicesSheet } from "@/components/invoices/status-invoices-sheet"
import { ErrorAlertDialog } from "@/components/ui/error-alert-dialog"
import { useTablePreferences } from "@/hooks/use-table-preferences"

// Helper component for input with icon
const InputWithIcon = ({ icon: Icon, ...props }: React.ComponentProps<typeof Input> & { icon: any }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Input {...props} className="pl-10" />
  </div>
)

// Helper component for select with icon
const SelectWithIcon = ({ icon: Icon, children, placeholder, ...props }: React.ComponentProps<typeof Select> & { icon: any, children: React.ReactNode, placeholder?: string }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
    <Select {...props}>
      <SelectTrigger className="pl-10">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {children}
      </SelectContent>
    </Select>
  </div>
)

interface InvoiceStatus {
  id: string
  name: string
  description: string | null
  color: string
  is_active: boolean
  created_at: string
  updated_at: string
  invoiceCount?: number
}

const defaultColors = [
  { value: "#10B981", label: "Green", color: "bg-green-500" },
  { value: "#F59E0B", label: "Amber", color: "bg-amber-500" },
  { value: "#EF4444", label: "Red", color: "bg-red-500" },
  { value: "#6B7280", label: "Gray", color: "bg-gray-500" },
  { value: "#DC2626", label: "Dark Red", color: "bg-red-600" },
  { value: "#7C3AED", label: "Purple", color: "bg-purple-600" },
  { value: "#0891B2", label: "Cyan", color: "bg-cyan-600" },
  { value: "#8B5CF6", label: "Violet", color: "bg-violet-500" },
  { value: "custom", label: "Custom Color", color: "bg-gradient-to-r from-red-500 via-yellow-500 to-blue-500" },
]

// Filter function for multi-column search
const multiColumnFilterFn: FilterFn<InvoiceStatus> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.description ?? ""}`.toLowerCase()
  const query = (filterValue ?? "").toLowerCase().trim()
  return content.includes(query)
}

// Filter function for status
const statusFilterFn: FilterFn<InvoiceStatus> = (row, columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  const status = row.original.is_active ? "active" : "inactive"
  return filterValue.includes(status)
}

export default function InvoiceStatusPage() {
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  
  const [invoiceStatuses, setInvoiceStatuses] = React.useState<InvoiceStatus[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  
  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_invoice_status", defaultPageSize: 10 })

  // TanStack Table state
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  React.useEffect(() => {
    if (prefs.loaded) {
      setPagination(prev => ({ ...prev, pageSize: prefs.pageSize }))
      setColumnVisibility(prefs.columnVisibility)
    }
  }, [prefs.loaded, prefs.pageSize, prefs.columnVisibility])
  
  // Dialog states
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false)
  const [isToggleDialogOpen, setIsToggleDialogOpen] = React.useState(false)
  const [isInvoicesSheetOpen, setIsInvoicesSheetOpen] = React.useState(false)
  const [selectedInvoiceStatus, setSelectedInvoiceStatus] = React.useState<InvoiceStatus | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)
  
  // Form state
  const [formData, setFormData] = React.useState({ name: "", description: "", color: "#6B7280" })
  const [customColor, setCustomColor] = React.useState("#6B7280")
  
  // Error dialog state
  const [errorDialog, setErrorDialog] = React.useState({ open: false, message: "" })

  // Fetch invoice statuses
  const fetchInvoiceStatuses = React.useCallback(async () => {
    try {
      const response = await fetch("/api/invoice-status?includeInactive=true&includeCount=true")
      if (response.ok) {
        const data = await response.json()
        setInvoiceStatuses(Array.isArray(data) ? data : data.statuses || [])
      }
    } catch (error) {
      console.error("Error fetching invoice statuses:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Open invoices sheet
  const openInvoicesSheet = (invoiceStatus: InvoiceStatus) => {
    setSelectedInvoiceStatus(invoiceStatus)
    setIsInvoicesSheetOpen(true)
  }

  React.useEffect(() => {
    fetchInvoiceStatuses()
  }, [fetchInvoiceStatuses])

  // Seed default invoice statuses
  const seedInvoiceStatuses = async () => {
    try {
      const response = await fetch("/api/invoice-statuses/seed", { method: "POST" })
      if (response.ok) {
        await fetchInvoiceStatuses()
        toast.success("Default invoice statuses seeded")
      }
    } catch (error) {
      console.error("Error seeding invoice statuses:", error)
      toast.error("Failed to seed invoice statuses")
    }
  }

  // TanStack Table columns definition
  const columns = React.useMemo<ColumnDef<InvoiceStatus>[]>(
    () => [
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
          <Checkbox
            aria-label="Select row"
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
          />
        ),
      },
      {
        accessorKey: "name",
        header: "Invoice Status",
        filterFn: multiColumnFilterFn,
        enableHiding: false,
        size: 180,
        cell: ({ row }) => <span className="font-medium text-foreground">{row.getValue("name")}</span>,
      },
      {
        accessorKey: "description",
        header: "Description",
        size: 280,
        cell: ({ row }) => <span className="text-muted-foreground">{row.getValue("description") || "—"}</span>,
      },
      {
        accessorKey: "color",
        header: "Color",
        size: 100,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <div className="size-4 rounded-full border" style={{ backgroundColor: row.original.color }} />
          </div>
        ),
      },
      {
        accessorKey: "invoiceCount",
        header: "Invoices",
        size: 100,
        cell: ({ row }) => {
          const count = row.original.invoiceCount ?? 0
          const invoiceStatus = row.original
          
          if (count === 0) {
            return (
              <Badge variant="outline" className="font-mono">
                {count}
              </Badge>
            )
          }
          
          return (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge 
                    variant="secondary" 
                    className="font-mono cursor-pointer hover:bg-secondary/80"
                    onClick={() => openInvoicesSheet(invoiceStatus)}
                  >
                    {count}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Click to view invoices</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )
        },
      },
      {
        id: "status",
        accessorFn: (row) => row.is_active ? "active" : "inactive",
        header: "Status",
        filterFn: statusFilterFn,
        size: 120,
        cell: ({ row }) => <StatusBadge status={row.original.is_active ? "active" : "inactive"} />,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        size: 60,
        cell: ({ row }) => {
          const invoiceStatus = row.original
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8">
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openInvoicesSheet(invoiceStatus)}>
                  <FileText className="mr-2 size-4" />
                  View Invoices
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openEditDialog(invoiceStatus)}>
                  <Pencil className="mr-2 size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleToggle(invoiceStatus)}>
                  {invoiceStatus.is_active ? (
                    <><ToggleLeft className="mr-2 size-4" />Deactivate</>
                  ) : (
                    <><ToggleRight className="mr-2 size-4" />Activate</>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openDeleteDialog(invoiceStatus)} variant="destructive">
                  <Trash2 className="mr-2 size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
    ],
    []
  )

  // TanStack Table instance
  const table = useReactTable({
    data: invoiceStatuses,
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
  const selectedStatuses = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
  const uniqueStatuses = React.useMemo(() => ["active", "inactive"], [])
  const hasActiveFilters = columnFilters.length > 0

  const handleStatusChange = (checked: boolean, value: string) => {
    const current = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
    const next = checked ? [...current, value] : current.filter((item) => item !== value)
    table.getColumn("status")?.setFilterValue(next.length ? next : undefined)
  }

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("name")?.setFilterValue("")
    table.getColumn("status")?.setFilterValue(undefined)
    if (inputRef.current) {
      inputRef.current.value = ""
      inputRef.current.focus()
    }
  }

  const handleClearSelection = () => {
    table.resetRowSelection()
  }

  // Get selected rows for bulk actions
  const selectedRows = table.getSelectedRowModel().rows
  const activeSelectedRows = selectedRows.filter(row => row.original.is_active)
  const inactiveSelectedRows = selectedRows.filter(row => !row.original.is_active)

  // Bulk activate handler
  const handleBulkActivate = async () => {
    if (inactiveSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of inactiveSelectedRows) {
        await fetch(`/api/invoice-status/${row.original.id}`, { method: "PATCH" })
      }
      await fetchInvoiceStatuses()
      table.resetRowSelection()
      toast.success(`${inactiveSelectedRows.length} invoice status${inactiveSelectedRows.length > 1 ? "es" : ""} activated`)
    } catch (error) {
      console.error("Error activating invoice statuses:", error)
      toast.error("Failed to activate invoice statuses")
    } finally {
      setIsSaving(false)
    }
  }

  // Bulk deactivate handler
  const handleBulkDeactivate = async () => {
    if (activeSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of activeSelectedRows) {
        await fetch(`/api/invoice-status/${row.original.id}`, { method: "PATCH" })
      }
      await fetchInvoiceStatuses()
      table.resetRowSelection()
      toast.success(`${activeSelectedRows.length} invoice status${activeSelectedRows.length > 1 ? "es" : ""} deactivated`)
    } catch (error) {
      console.error("Error deactivating invoice statuses:", error)
      toast.error("Failed to deactivate invoice statuses")
    } finally {
      setIsSaving(false)
    }
  }

  // Bulk delete handler
  const handleBulkDelete = async () => {
    if (selectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of selectedRows) {
        await fetch(`/api/invoice-status/${row.original.id}`, { method: "DELETE" })
      }
      await fetchInvoiceStatuses()
      table.resetRowSelection()
      toast.success(`${selectedRows.length} invoice status${selectedRows.length > 1 ? "es" : ""} deleted`)
    } catch (error) {
      console.error("Error deleting invoice statuses:", error)
      toast.error("Failed to delete invoice statuses")
    } finally {
      setIsSaving(false)
    }
  }

  // Form handlers
  const handleAdd = async () => {
    if (!formData.name.trim()) return
    
    setIsSaving(true)
    try {
      const colorToUse = formData.color === "custom" ? customColor : formData.color
      const dataToSend = { ...formData, color: colorToUse }
      
      const response = await fetch("/api/invoice-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dataToSend),
      })
      
      if (response.ok) {
        await fetchInvoiceStatuses()
        window.dispatchEvent(new CustomEvent("invoice-status-changed"))
        setIsAddDialogOpen(false)
        toast.success("Invoice status created", { description: `${formData.name} has been added` })
        setFormData({ name: "", description: "", color: "#6B7280" })
        setCustomColor("#6B7280")
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to create invoice status" })
      }
    } catch (error) {
      console.error("Error creating invoice status:", error)
      setErrorDialog({ open: true, message: "Failed to create invoice status" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = async () => {
    if (!selectedInvoiceStatus || !formData.name.trim()) return
    
    setIsSaving(true)
    try {
      const colorToUse = formData.color === "custom" ? customColor : formData.color
      const dataToSend = { ...formData, color: colorToUse }
      
      const response = await fetch(`/api/invoice-status/${selectedInvoiceStatus.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dataToSend),
      })
      
      if (response.ok) {
        await fetchInvoiceStatuses()
        window.dispatchEvent(new CustomEvent("invoice-status-changed"))
        setIsEditDialogOpen(false)
        toast.success("Invoice status updated", { description: `${formData.name} has been updated` })
        setSelectedInvoiceStatus(null)
        setFormData({ name: "", description: "", color: "#6B7280" })
        setCustomColor("#6B7280")
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to update invoice status" })
      }
    } catch (error) {
      console.error("Error updating invoice status:", error)
      setErrorDialog({ open: true, message: "Failed to update invoice status" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggle = (invoiceStatus: InvoiceStatus) => {
    setSelectedInvoiceStatus(invoiceStatus)
    setIsToggleDialogOpen(true)
  }

  const confirmToggle = async () => {
    if (!selectedInvoiceStatus) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/invoice-status/${selectedInvoiceStatus.id}`, {
        method: "PATCH",
      })
      
      if (response.ok) {
        await fetchInvoiceStatuses()
        window.dispatchEvent(new CustomEvent("invoice-status-changed"))
        setIsToggleDialogOpen(false)
        toast.success(selectedInvoiceStatus.is_active ? "Invoice status deactivated" : "Invoice status activated", { description: selectedInvoiceStatus.name })
        setSelectedInvoiceStatus(null)
      } else {
        const error = await response.json()
        toast.error("Failed to toggle invoice status", { description: error.error })
        console.error("Failed to toggle invoice status:", error.error)
      }
    } catch (error) {
      console.error("Error toggling invoice status:", error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedInvoiceStatus) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/invoice-status/${selectedInvoiceStatus.id}`, {
        method: "DELETE",
      })
      
      if (response.ok) {
        await fetchInvoiceStatuses()
        window.dispatchEvent(new CustomEvent("invoice-status-changed"))
        setIsDeleteDialogOpen(false)
        toast.success("Invoice status deleted", { description: `${selectedInvoiceStatus.name} has been removed` })
        setSelectedInvoiceStatus(null)
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to delete invoice status" })
      }
    } catch (error) {
      console.error("Error deleting invoice status:", error)
      setErrorDialog({ open: true, message: "Failed to delete invoice status" })
    } finally {
      setIsSaving(false)
    }
  }

  const openEditDialog = (invoiceStatus: InvoiceStatus) => {
    setSelectedInvoiceStatus(invoiceStatus)
    setFormData({ 
      name: invoiceStatus.name, 
      description: invoiceStatus.description || "", 
      color: invoiceStatus.color 
    })
    setCustomColor(invoiceStatus.color)
    setIsEditDialogOpen(true)
  }

  const openDeleteDialog = (invoiceStatus: InvoiceStatus) => {
    setSelectedInvoiceStatus(invoiceStatus)
    setIsDeleteDialogOpen(true)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Invoice Settings", href: "/finance/invoice-settings" },
            { label: "Invoice Status" },
          ]}
        />
        <PageLoader message="Loading invoice statuses..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "Invoice Settings", href: "/finance/invoice-settings" },
          { label: "Invoice Status" },
        ]}
      />

      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Invoice Status</h1>
            <p className="text-sm text-muted-foreground">
              Manage invoice statuses for tracking payment progress.
            </p>
          </div>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add Invoice Status
          </Button>
        </div>

        <div className="space-y-4">
          {/* Filters and View Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Input
                  ref={inputRef}
                  value={searchValue}
                  onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)}
                  placeholder="Filter by name or description..."
                  className={cn("peer min-w-60 ps-9", Boolean(table.getColumn("name")?.getFilterValue()) && "pe-9")}
                />
                <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50">
                  <ListFilterIcon aria-hidden="true" size={16} />
                </div>
                {Boolean(table.getColumn("name")?.getFilterValue()) && (
                  <button
                    aria-label="Clear filter"
                    className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    onClick={() => { table.getColumn("name")?.setFilterValue(""); inputRef.current?.focus() }}
                    type="button"
                  >
                    <CircleXIcon aria-hidden="true" size={16} />
                  </button>
                )}
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <FilterIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                    Status
                    {selectedStatuses.length > 0 && (
                      <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">{selectedStatuses.length}</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto min-w-36 p-3">
                  <div className="space-y-3">
                    <div className="font-medium text-muted-foreground text-xs">Filters</div>
                    <div className="space-y-3">
                      {uniqueStatuses.map((value, i) => (
                        <div className="flex items-center gap-2" key={value}>
                          <Checkbox checked={selectedStatuses.includes(value)} id={`${id}-status-${i}`} onCheckedChange={(checked: boolean) => handleStatusChange(checked, value)} />
                          <Label className="flex grow justify-between gap-2 font-normal capitalize" htmlFor={`${id}-status-${i}`}>
                            {value}
                            <span className="ms-2 text-muted-foreground text-xs">{invoiceStatuses.filter((item) => (item.is_active ? "active" : "inactive") === value).length}</span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline"><Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />View</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                  {table.getAllColumns().filter((column) => column.getCanHide()).map((column) => (
                    <DropdownMenuCheckboxItem checked={column.getIsVisible()} className="capitalize" key={column.id} onCheckedChange={(value) => column.toggleVisibility(!!value)} onSelect={(event) => event.preventDefault()}>{column.id}</DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                variant="outline"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
              >
                <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Clear Filters
              </Button>

              <Button
                variant="outline"
                onClick={handleClearSelection}
                disabled={table.getSelectedRowModel().rows.length === 0}
              >
                <CircleXIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Clear Selection
              </Button>
            </div>

            {/* Bulk Actions */}
            <div className="flex items-center gap-3">
              {selectedRows.length > 0 && (
                <>
                  {/* Bulk Activate Button */}
                  {inactiveSelectedRows.length > 0 && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" disabled={isSaving}>
                          <Power aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                          Activate
                          <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                            {inactiveSelectedRows.length}
                          </span>
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                          <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50">
                            <Power className="text-emerald-600 opacity-80" size={16} />
                          </div>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Activate invoice statuses?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will activate {inactiveSelectedRows.length} {inactiveSelectedRows.length === 1 ? "invoice status" : "invoice statuses"}.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                        </div>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={handleBulkActivate} className="px-4 bg-emerald-600 hover:bg-emerald-700">Activate</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}

                  {/* Bulk Deactivate Button */}
                  {activeSelectedRows.length > 0 && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" disabled={isSaving}>
                          <PowerOff aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                          Deactivate
                          <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                            {activeSelectedRows.length}
                          </span>
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                          <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50">
                            <PowerOff className="text-amber-600 opacity-80" size={16} />
                          </div>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Deactivate invoice statuses?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will deactivate {activeSelectedRows.length} {activeSelectedRows.length === 1 ? "invoice status" : "invoice statuses"}.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                        </div>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={handleBulkDeactivate} className="px-4 bg-amber-600 hover:bg-amber-700">Deactivate</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}

                  {/* Bulk Delete Button */}
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" disabled={isSaving}>
                        <Trash2 aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                        Delete
                        <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                          {selectedRows.length}
                        </span>
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                        <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
                          <CircleAlertIcon className="text-destructive opacity-80" size={16} />
                        </div>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete {selectedRows.length} {selectedRows.length === 1 ? "invoice status" : "invoice statuses"}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                      </div>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleBulkDelete} className="px-4 bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              )}
            </div>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-md border bg-background">
            <Table className="table-fixed">
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow className="hover:bg-transparent" key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead className="h-11" key={header.id} style={{ width: `${header.getSize()}px` }}>
                        {header.isPlaceholder ? null : header.column.getCanSort() ? (
                          <div className={cn(header.column.getCanSort() && "flex h-full cursor-pointer select-none items-center justify-between gap-2 hover:bg-accent rounded-md transition-colors -m-1 p-1")} onClick={header.column.getToggleSortingHandler()} onKeyDown={(e) => { if (header.column.getCanSort() && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); header.column.getToggleSortingHandler()?.(e) } }} tabIndex={header.column.getCanSort() ? 0 : undefined}>
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {{ asc: <ChevronUpIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} />, desc: <ChevronDownIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} /> }[header.column.getIsSorted() as string] ?? null}
                          </div>
                        ) : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow data-state={row.getIsSelected() && "selected"} key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell className="last:py-0" key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell className="h-48 text-center" colSpan={columns.length}>
                      {searchValue ? (
                        <div className="flex flex-col items-center justify-center gap-4">
                          <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                            <FileText className="size-8 text-muted-foreground/50" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">No invoice statuses match your search</p>
                            <p className="text-sm text-muted-foreground">Try adjusting your search terms.</p>
                          </div>
                          <Button variant="outline" onClick={() => {
                            table.getColumn("name")?.setFilterValue("")
                            inputRef.current?.focus()
                          }}>
                            Clear Search
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-4">
                          <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                            <FileText className="size-8 text-muted-foreground/50" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">No invoice statuses found</p>
                            <p className="text-sm text-muted-foreground">Add your first invoice status to get started.</p>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" onClick={seedInvoiceStatuses}>
                              <Sparkles className="mr-2 size-4" />
                              Seed Defaults
                            </Button>
                            <Button onClick={() => setIsAddDialogOpen(true)}>
                              <Plus className="mr-2 size-4" />
                              Add Invoice Status
                            </Button>
                          </div>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-3">
              <Label className="max-sm:sr-only" htmlFor={id}>Rows per page</Label>
              <Select onValueChange={(value) => table.setPageSize(Number(value))} value={table.getState().pagination.pageSize.toString()}>
                <SelectTrigger className="w-fit whitespace-nowrap" id={id}><SelectValue placeholder="Select number of results" /></SelectTrigger>
                <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
                  {[5, 10, 25, 50].map((pageSize) => (<SelectItem key={pageSize} value={pageSize.toString()}>{pageSize}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
              <p aria-live="polite" className="whitespace-nowrap text-muted-foreground text-sm">
                <span className="text-foreground">{table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}-{Math.min(Math.max(table.getState().pagination.pageIndex * table.getState().pagination.pageSize + table.getState().pagination.pageSize, 0), table.getRowCount())}</span> of <span className="text-foreground">{table.getRowCount().toString()}</span>
              </p>
            </div>
            <div>
              <Pagination>
                <PaginationContent>
                  <PaginationItem><Button aria-label="Go to first page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.firstPage()} size="icon" variant="outline"><ChevronFirstIcon aria-hidden="true" size={16} /></Button></PaginationItem>
                  <PaginationItem><Button aria-label="Go to previous page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} size="icon" variant="outline"><ChevronLeftIcon aria-hidden="true" size={16} /></Button></PaginationItem>
                  <PaginationItem><Button aria-label="Go to next page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} size="icon" variant="outline"><ChevronRightIcon aria-hidden="true" size={16} /></Button></PaginationItem>
                  <PaginationItem><Button aria-label="Go to last page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.lastPage()} size="icon" variant="outline"><ChevronLastIcon aria-hidden="true" size={16} /></Button></PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </div>
        </div>

        {/* Add Invoice Status Dialog */}
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add Invoice Status</DialogTitle>
              <DialogDescription>
                Create a new invoice status for tracking payment progress
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Name</Label>
                <InputWithIcon
                  icon={FileText}
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter status name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <InputWithIcon
                  icon={FileText}
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter description (optional)"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="color">Color</Label>
                <SelectWithIcon
                  icon={Palette}
                  placeholder="Select a color"
                  value={formData.color}
                  onValueChange={(value) => setFormData({ ...formData, color: value })}
                >
                  <SelectContent>
                    {defaultColors.map((color) => (
                      <SelectItem key={color.value} value={color.value}>
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-4 h-4 rounded-full border"
                            style={{ backgroundColor: color.value === "custom" ? customColor : color.value }}
                          />
                          <span>{color.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </SelectWithIcon>
                {formData.color === "custom" && (
                  <div className="flex items-center gap-2 mt-2">
                    <Label htmlFor="custom-color" className="text-sm">Custom Color:</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="custom-color"
                        type="color"
                        value={customColor}
                        onChange={(e) => {
                          setCustomColor(e.target.value)
                        }}
                        className="w-12 h-8 p-1 border rounded cursor-pointer"
                      />
                      <Input
                        value={customColor}
                        onChange={(e) => setCustomColor(e.target.value)}
                        placeholder="#000000"
                        className="w-24 h-8 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAdd} disabled={!formData.name.trim() || isSaving}>
                {isSaving ? "Adding..." : "Add Invoice Status"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Invoice Status Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Edit Invoice Status</DialogTitle>
              <DialogDescription>
                Update invoice status details
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name">Name</Label>
                <InputWithIcon
                  icon={FileText}
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter status name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-description">Description</Label>
                <InputWithIcon
                  icon={FileText}
                  id="edit-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter description (optional)"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-color">Color</Label>
                <SelectWithIcon
                  icon={Palette}
                  placeholder="Select a color"
                  value={formData.color}
                  onValueChange={(value) => setFormData({ ...formData, color: value })}
                >
                  <SelectContent>
                    {defaultColors.map((color) => (
                      <SelectItem key={color.value} value={color.value}>
                        <div className="flex items-center gap-2">
                          <div className={`w-4 h-4 rounded-full ${color.color}`} />
                          <span>{color.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </SelectWithIcon>
                {formData.color === "custom" && (
                  <div className="flex items-center gap-2 mt-2">
                    <Label htmlFor="edit-custom-color" className="text-sm">Custom Color:</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="edit-custom-color"
                        type="color"
                        value={customColor}
                        onChange={(e) => {
                          setCustomColor(e.target.value)
                        }}
                        className="w-12 h-8 p-1 border rounded cursor-pointer"
                      />
                      <Input
                        value={customColor}
                        onChange={(e) => setCustomColor(e.target.value)}
                        placeholder="#000000"
                        className="w-24 h-8 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleEdit} disabled={!formData.name.trim() || isSaving}>
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Invoice Status</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{selectedInvoiceStatus?.name}"? 
                This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={handleDelete} 
                className="w-auto px-4 bg-destructive hover:bg-destructive/90"
                disabled={isSaving}
              >
                {isSaving ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Toggle Confirmation Dialog */}
        <AlertDialog open={isToggleDialogOpen} onOpenChange={setIsToggleDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {selectedInvoiceStatus?.is_active ? "Deactivate Invoice Status" : "Activate Invoice Status"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to {selectedInvoiceStatus?.is_active ? "deactivate" : "activate"} "{selectedInvoiceStatus?.name}"? 
                {selectedInvoiceStatus?.is_active 
                  ? " This will make it unavailable for new invoices."
                  : " This will make it available for new invoices."
                }
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={confirmToggle} 
                disabled={isSaving}
                className={selectedInvoiceStatus?.is_active ? "px-4 bg-orange-600 hover:bg-orange-700" : "px-4 bg-emerald-600 hover:bg-emerald-700"}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {selectedInvoiceStatus?.is_active ? "Deactivating..." : "Activating..."}
                  </>
                ) : (
                  selectedInvoiceStatus?.is_active ? "Deactivate" : "Activate"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Status Invoices Sheet */}
        <StatusInvoicesSheet
          open={isInvoicesSheetOpen}
          onOpenChange={setIsInvoicesSheetOpen}
          statusId={selectedInvoiceStatus?.id || null}
          statusName={selectedInvoiceStatus?.name || null}
          statusColor={selectedInvoiceStatus?.color || null}
        />

        {/* Error Alert Dialog */}
        <ErrorAlertDialog
          open={errorDialog.open}
          onOpenChange={(open) => setErrorDialog({ ...errorDialog, open })}
          title="Error"
          description={errorDialog.message}
        />
      </section>
    </div>
  )
}
