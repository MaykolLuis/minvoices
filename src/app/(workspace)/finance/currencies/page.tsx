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
import { Plus, MoreHorizontal, Pencil, Trash2, ChevronFirstIcon, ChevronLastIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon, ChevronDownIcon, Star, ListFilterIcon, Coins, Type, Hash, CircleXIcon, Columns3Icon, FilterIcon, Loader2, CircleAlertIcon, Power, PowerOff, ToggleLeft, ToggleRight, RotateCcwIcon, Sparkles } from "lucide-react"
import { PageHeader } from "@/components/page-header"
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
import { PageLoader } from "@/components/ui/page-loader"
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import { cn } from "@/lib/utils"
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

interface Currency {
  code: string
  name: string
  symbol: string
  decimal_places: number
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

// Filter functions
const multiColumnFilterFn: FilterFn<Currency> = (row, _columnId, filterValue) => {
  const content = `${row.original.code} ${row.original.name} ${row.original.symbol}`.toLowerCase()
  return content.includes((filterValue ?? "").toLowerCase().trim())
}

const statusFilterFn: FilterFn<Currency> = (row, columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  const status = row.original.is_active ? "active" : "inactive"
  return filterValue.includes(status)
}

export default function CurrenciesPage() {
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  
  const [currencies, setCurrencies] = React.useState<Currency[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  
  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_currencies", defaultPageSize: 10 })

  // TanStack Table state
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  // Sync from loaded preferences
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
  const [isSetDefaultDialogOpen, setIsSetDefaultDialogOpen] = React.useState(false)
  const [isToggleDialogOpen, setIsToggleDialogOpen] = React.useState(false)
  const [selectedCurrency, setSelectedCurrency] = React.useState<Currency | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)
  
  // Form state
  const [formData, setFormData] = React.useState({ code: "", name: "", symbol: "", decimalPlaces: 2 })
  
  // Error dialog state
  const [errorDialog, setErrorDialog] = React.useState({ open: false, message: "" })

  // Fetch currencies
  const fetchCurrencies = React.useCallback(async () => {
    try {
      const response = await fetch("/api/currencies?includeInactive=true")
      if (response.ok) {
        const data = await response.json()
        setCurrencies(data)
      }
    } catch (error) {
      console.error("Error fetching currencies:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchCurrencies()
  }, [fetchCurrencies])

  // Seed default currencies
  const seedCurrencies = async () => {
    try {
      const response = await fetch("/api/currencies/seed", { method: "POST" })
      if (response.ok) {
        await fetchCurrencies()
        toast.success("Default currencies seeded")
      }
    } catch (error) {
      console.error("Error seeding currencies:", error)
      toast.error("Failed to seed currencies")
    }
  }

  // TanStack Table columns
  const columns = React.useMemo<ColumnDef<Currency>[]>(() => [
    {
      id: "select",
      enableHiding: false,
      enableSorting: false,
      size: 38,
      header: ({ table }) => (
        <Checkbox aria-label="Select all" checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")} onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)} />
      ),
      cell: ({ row }) => <Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(value) => row.toggleSelected(!!value)} />,
    },
    {
      accessorKey: "code",
      header: "Code",
      filterFn: multiColumnFilterFn,
      enableHiding: false,
      size: 100,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{row.getValue("code")}</span>
          {Boolean(row.original.is_default) && <Badge variant="secondary" className="text-xs">Default</Badge>}
        </div>
      ),
    },
    { accessorKey: "name", header: "Name", size: 200, cell: ({ row }) => <span className="text-foreground">{row.getValue("name")}</span> },
    { accessorKey: "symbol", header: "Symbol", size: 80, cell: ({ row }) => <Badge variant="outline" className="font-mono">{row.getValue("symbol")}</Badge> },
    { accessorKey: "decimal_places", header: "Decimals", size: 100, cell: ({ row }) => <span className="text-muted-foreground">{row.getValue("decimal_places")}</span> },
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
        const currency = row.original
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8"><MoreHorizontal className="size-4" /><span className="sr-only">Actions</span></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openEditDialog(currency)}><Pencil className="mr-2 size-4" />Edit</DropdownMenuItem>
              {!currency.is_default && (
                <DropdownMenuItem onClick={() => handleSetDefault(currency)}><Star className="mr-2 size-4" />Set as Default</DropdownMenuItem>
              )}
              <DropdownMenuItem 
                onClick={() => !currency.is_default && handleToggle(currency)}
                disabled={currency.is_default && currency.is_active}
                title={currency.is_default && currency.is_active ? "Cannot deactivate default currency. Set another currency as default first." : undefined}
              >
                {currency.is_active ? (
                  <><ToggleLeft className="mr-2 size-4" />Deactivate</>
                ) : (
                  <><ToggleRight className="mr-2 size-4" />Activate</>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => !currency.is_default && openDeleteDialog(currency)} 
                variant="destructive"
                disabled={currency.is_default}
                title={currency.is_default ? "Cannot delete default currency. Set another currency as default first." : undefined}
              >
                <Trash2 className="mr-2 size-4" />Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    },
  ], [])

  // TanStack Table instance
  const table = useReactTable({
    data: currencies,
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
      if (next.pageSize !== pagination.pageSize) {
        prefs.onPageSizeChange(next.pageSize)
      }
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const searchValue = (table.getColumn("code")?.getFilterValue() as string) ?? ""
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
    table.getColumn("code")?.setFilterValue("")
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
  const deletableSelectedRows = selectedRows.filter(row => !row.original.is_default)

  // Bulk activate handler
  const handleBulkActivate = async () => {
    if (inactiveSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of inactiveSelectedRows) {
        await fetch(`/api/currencies/${row.original.code}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle" }),
        })
      }
      await fetchCurrencies()
      table.resetRowSelection()
      toast.success(`${inactiveSelectedRows.length} currenc${inactiveSelectedRows.length > 1 ? "ies" : "y"} activated`)
    } catch (error) {
      console.error("Error activating currencies:", error)
      toast.error("Failed to activate currencies")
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
        if (!row.original.is_default) {
          await fetch(`/api/currencies/${row.original.code}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "toggle" }),
          })
        }
      }
      await fetchCurrencies()
      table.resetRowSelection()
      toast.success(`${activeSelectedRows.length} currenc${activeSelectedRows.length > 1 ? "ies" : "y"} deactivated`)
    } catch (error) {
      console.error("Error deactivating currencies:", error)
      toast.error("Failed to deactivate currencies")
    } finally {
      setIsSaving(false)
    }
  }

  // Bulk delete handler
  const handleBulkDelete = async () => {
    if (deletableSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of deletableSelectedRows) {
        await fetch(`/api/currencies/${row.original.code}`, { method: "DELETE" })
      }
      await fetchCurrencies()
      table.resetRowSelection()
      toast.success(`${deletableSelectedRows.length} currenc${deletableSelectedRows.length > 1 ? "ies" : "y"} deleted`)
    } catch (error) {
      console.error("Error deleting currencies:", error)
      toast.error("Failed to delete currencies")
    } finally {
      setIsSaving(false)
    }
  }

  // Form handlers
  const handleAdd = async () => {
    if (!formData.code.trim() || !formData.name.trim() || !formData.symbol.trim()) return
    
    setIsSaving(true)
    try {
      const response = await fetch("/api/currencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })
      
      if (response.ok) {
        await fetchCurrencies()
        setIsAddDialogOpen(false)
        toast.success("Currency created", { description: `${formData.name} (${formData.code}) has been added` })
        setFormData({ code: "", name: "", symbol: "", decimalPlaces: 2 })
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to create currency" })
      }
    } catch (error) {
      console.error("Error creating currency:", error)
      setErrorDialog({ open: true, message: "Failed to create currency" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = async () => {
    if (!selectedCurrency || !formData.code.trim() || !formData.name.trim() || !formData.symbol.trim()) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/currencies/${selectedCurrency.code}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })
      
      if (response.ok) {
        await fetchCurrencies()
        setIsEditDialogOpen(false)
        toast.success("Currency updated", { description: `${formData.name} (${formData.code}) has been updated` })
        setSelectedCurrency(null)
        setFormData({ code: "", name: "", symbol: "", decimalPlaces: 2 })
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to update currency" })
      }
    } catch (error) {
      console.error("Error updating currency:", error)
      setErrorDialog({ open: true, message: "Failed to update currency" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedCurrency) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/currencies/${selectedCurrency.code}`, {
        method: "DELETE",
      })
      
      if (response.ok) {
        await fetchCurrencies()
        setIsDeleteDialogOpen(false)
        toast.success("Currency deleted", { description: `${selectedCurrency.name} has been removed` })
        setSelectedCurrency(null)
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to delete currency" })
      }
    } catch (error) {
      console.error("Error deleting currency:", error)
      setErrorDialog({ open: true, message: "Failed to delete currency" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleSetDefault = (currency: Currency) => {
    if (currency.is_default) return
    setSelectedCurrency(currency)
    setIsSetDefaultDialogOpen(true)
  }

  const handleToggle = (currency: Currency) => {
    setSelectedCurrency(currency)
    setIsToggleDialogOpen(true)
  }

  const confirmToggle = async () => {
    if (!selectedCurrency) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/currencies/${selectedCurrency.code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle" }),
      })
      
      if (response.ok) {
        await fetchCurrencies()
        setIsToggleDialogOpen(false)
        toast.success(selectedCurrency.is_active ? "Currency deactivated" : "Currency activated", { description: selectedCurrency.name })
        setSelectedCurrency(null)
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || `Failed to ${selectedCurrency.is_active ? "deactivate" : "activate"} currency` })
      }
    } catch (error) {
      console.error("Error toggling currency:", error)
      setErrorDialog({ open: true, message: `Failed to ${selectedCurrency.is_active ? "deactivate" : "activate"} currency` })
    } finally {
      setIsSaving(false)
    }
  }

  const confirmSetDefault = async () => {
    if (!selectedCurrency) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/currencies/${selectedCurrency.code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setDefault" }),
      })
      
      if (response.ok) {
        await fetchCurrencies()
        setIsSetDefaultDialogOpen(false)
        toast.success("Default currency set", { description: `${selectedCurrency.name} is now the default currency` })
        setSelectedCurrency(null)
      } else {
        const error = await response.json()
        toast.error("Failed to set default currency", { description: error.error })
        console.error("Failed to set default currency:", error.error)
      }
    } catch (error) {
      console.error("Error setting default currency:", error)
    } finally {
      setIsSaving(false)
    }
  }

  const openEditDialog = (currency: Currency) => {
    setSelectedCurrency(currency)
    setFormData({ 
      code: currency.code, 
      name: currency.name, 
      symbol: currency.symbol,
      decimalPlaces: currency.decimal_places
    })
    setIsEditDialogOpen(true)
  }

  const openDeleteDialog = (currency: Currency) => {
    setSelectedCurrency(currency)
    setIsDeleteDialogOpen(true)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Tax & Currency", href: "/finance/currencies" },
            { label: "Currencies" },
          ]}
        />
        <PageLoader message="Loading currencies..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "Tax & Currency", href: "/finance/currencies" },
          { label: "Currencies" },
        ]}
      />

      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Currencies</h1>
            <p className="text-sm text-muted-foreground">
              Manage currencies for your invoices and financial documents.
            </p>
          </div>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add Currency
          </Button>
        </div>

        <div className="space-y-4">
          {/* Filters and View Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Input ref={inputRef} value={searchValue} onChange={(event) => table.getColumn("code")?.setFilterValue(event.target.value)} placeholder="Filter by code or name..." className={cn("peer min-w-60 ps-9", Boolean(table.getColumn("code")?.getFilterValue()) && "pe-9")} />
                <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50"><ListFilterIcon aria-hidden="true" size={16} /></div>
                {Boolean(table.getColumn("code")?.getFilterValue()) && (
                  <button aria-label="Clear filter" className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { table.getColumn("code")?.setFilterValue(""); inputRef.current?.focus() }} type="button"><CircleXIcon aria-hidden="true" size={16} /></button>
                )}
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline"><FilterIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />Status{selectedStatuses.length > 0 && <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">{selectedStatuses.length}</span>}</Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto min-w-36 p-3">
                  <div className="space-y-3">
                    <div className="font-medium text-muted-foreground text-xs">Filters</div>
                    <div className="space-y-3">
                      {uniqueStatuses.map((value, i) => (
                        <div className="flex items-center gap-2" key={value}>
                          <Checkbox checked={selectedStatuses.includes(value)} id={`${id}-status-${i}`} onCheckedChange={(checked: boolean) => handleStatusChange(checked, value)} />
                          <Label className="flex grow justify-between gap-2 font-normal capitalize" htmlFor={`${id}-status-${i}`}>{value}<span className="ms-2 text-muted-foreground text-xs">{currencies.filter((item) => (item.is_active ? "active" : "inactive") === value).length}</span></Label>
                        </div>
                      ))}
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline"><Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />View</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                  {table.getAllColumns().filter((column) => column.getCanHide()).map((column) => (<DropdownMenuCheckboxItem checked={column.getIsVisible()} className="capitalize" key={column.id} onCheckedChange={(value) => column.toggleVisibility(!!value)} onSelect={(event) => event.preventDefault()}>{column.id}</DropdownMenuCheckboxItem>))}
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
                            <AlertDialogTitle>Activate currencies?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will activate {inactiveSelectedRows.length} {inactiveSelectedRows.length === 1 ? "currency" : "currencies"}.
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
                  {activeSelectedRows.filter(r => !r.original.is_default).length > 0 && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" disabled={isSaving}>
                          <PowerOff aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                          Deactivate
                          <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                            {activeSelectedRows.filter(r => !r.original.is_default).length}
                          </span>
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                          <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50">
                            <PowerOff className="text-amber-600 opacity-80" size={16} />
                          </div>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Deactivate currencies?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will deactivate {activeSelectedRows.filter(r => !r.original.is_default).length} {activeSelectedRows.filter(r => !r.original.is_default).length === 1 ? "currency" : "currencies"}. Default currency cannot be deactivated.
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
                  {deletableSelectedRows.length > 0 && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" disabled={isSaving}>
                          <Trash2 aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                          Delete
                          <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                            {deletableSelectedRows.length}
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
                              This action cannot be undone. This will permanently delete {deletableSelectedRows.length} {deletableSelectedRows.length === 1 ? "currency" : "currencies"}.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                        </div>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={handleBulkDelete} className="px-4 bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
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
                      {row.getVisibleCells().map((cell) => (<TableCell className="last:py-0" key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell className="h-48 text-center" colSpan={columns.length}>
                      {searchValue ? (
                        <div className="flex flex-col items-center justify-center gap-4">
                          <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                            <Coins className="size-8 text-muted-foreground/50" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">No currencies match your search</p>
                            <p className="text-sm text-muted-foreground">Try adjusting your search terms.</p>
                          </div>
                          <Button variant="outline" onClick={() => {
                            table.getColumn("code")?.setFilterValue("")
                            inputRef.current?.focus()
                          }}>
                            Clear Search
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-4">
                          <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                            <Coins className="size-8 text-muted-foreground/50" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">No currencies found</p>
                            <p className="text-sm text-muted-foreground">Add your first currency to get started.</p>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" onClick={seedCurrencies}>
                              <Sparkles className="mr-2 size-4" />
                              Seed Defaults
                            </Button>
                            <Button onClick={() => setIsAddDialogOpen(true)}>
                              <Plus className="mr-2 size-4" />
                              Add Currency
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

        {/* Add Currency Dialog */}
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add Currency</DialogTitle>
              <DialogDescription>
                Create a new currency for invoices
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="code">Currency Code</Label>
                <InputWithIcon
                  icon={Type}
                  id="code"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  placeholder="Enter currency code (e.g., USD)"
                  maxLength={3}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="name">Name</Label>
                <InputWithIcon
                  icon={Coins}
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter currency name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="symbol">Symbol</Label>
                <InputWithIcon
                  icon={Hash}
                  id="symbol"
                  value={formData.symbol}
                  onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  placeholder="Enter currency symbol (e.g., $)"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="decimalPlaces">Decimal Places</Label>
                <SelectWithIcon
                  icon={Type}
                  placeholder="Select decimal places"
                  value={String(formData.decimalPlaces)}
                  onValueChange={(value) => setFormData({ ...formData, decimalPlaces: Number(value) })}
                >
                  <SelectContent>
                    <SelectItem value="0">0</SelectItem>
                    <SelectItem value="2">2</SelectItem>
                    <SelectItem value="3">3</SelectItem>
                  </SelectContent>
                </SelectWithIcon>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAdd} disabled={!formData.code.trim() || !formData.name.trim() || !formData.symbol.trim() || isSaving}>
                {isSaving ? "Adding..." : "Add Currency"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Currency Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Edit Currency</DialogTitle>
              <DialogDescription>
                Update currency details
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-code">Currency Code</Label>
                <InputWithIcon
                  icon={Type}
                  id="edit-code"
                  value={formData.code}
                  disabled
                  className="bg-muted"
                  placeholder="Currency code (cannot be changed)"
                  maxLength={3}
                />
                <p className="text-xs text-muted-foreground">
                  Currency code cannot be changed after creation
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-name">Name</Label>
                <InputWithIcon
                  icon={Coins}
                  id="edit-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter currency name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-symbol">Symbol</Label>
                <InputWithIcon
                  icon={Hash}
                  id="edit-symbol"
                  value={formData.symbol}
                  onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  placeholder="Enter currency symbol (e.g., $)"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-decimalPlaces">Decimal Places</Label>
                <SelectWithIcon
                  icon={Type}
                  placeholder="Select decimal places"
                  value={String(formData.decimalPlaces)}
                  onValueChange={(value) => setFormData({ ...formData, decimalPlaces: Number(value) })}
                >
                  <SelectContent>
                    <SelectItem value="0">0</SelectItem>
                    <SelectItem value="2">2</SelectItem>
                    <SelectItem value="3">3</SelectItem>
                  </SelectContent>
                </SelectWithIcon>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleEdit} disabled={!formData.code.trim() || !formData.name.trim() || !formData.symbol.trim() || isSaving}>
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Currency</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{selectedCurrency?.name}"? 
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

        {/* Toggle Active Status Dialog */}
        <AlertDialog open={isToggleDialogOpen} onOpenChange={setIsToggleDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {selectedCurrency?.is_active ? "Deactivate" : "Activate"} Currency
              </AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to {selectedCurrency?.is_active ? "deactivate" : "activate"} "{selectedCurrency?.name}" ({selectedCurrency?.code})?
                {selectedCurrency?.is_active 
                  ? " Deactivated currencies will not be available for selection in new invoices."
                  : " This currency will become available for selection in invoices."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={confirmToggle} 
                disabled={isSaving}
                className={selectedCurrency?.is_active ? "px-4 bg-amber-600 hover:bg-amber-700" : "px-4 bg-emerald-600 hover:bg-emerald-700"}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {selectedCurrency?.is_active ? "Deactivating..." : "Activating..."}
                  </>
                ) : (
                  selectedCurrency?.is_active ? "Deactivate" : "Activate"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Set Default Confirmation Dialog */}
        <AlertDialog open={isSetDefaultDialogOpen} onOpenChange={setIsSetDefaultDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Set as Default Currency</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to set "{selectedCurrency?.name}" ({selectedCurrency?.code}) as the default currency? 
                This will be used as the default currency for new invoices.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={confirmSetDefault} 
                disabled={isSaving}
                className="px-4"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Setting...
                  </>
                ) : (
                  "Set as Default"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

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
