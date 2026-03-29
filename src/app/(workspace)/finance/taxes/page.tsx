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
import { Plus, MoreHorizontal, Pencil, Trash2, ChevronFirstIcon, ChevronLastIcon, ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon, ChevronDownIcon, Star, ListFilterIcon, FileText, Percent, Globe, CircleXIcon, Columns3Icon, FilterIcon, Loader2, CircleAlertIcon, Power, PowerOff, ToggleLeft, ToggleRight, RotateCcwIcon, Sparkles } from "lucide-react"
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import { cn } from "@/lib/utils"
import { CountrySelector } from "@/components/ui/country-selector"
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

interface TaxRate {
  id: string
  name: string
  rate: number
  description: string | null
  country: string
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

// Filter functions
const multiColumnFilterFn: FilterFn<TaxRate> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.description ?? ""} ${row.original.country}`.toLowerCase()
  return content.includes((filterValue ?? "").toLowerCase().trim())
}

const statusFilterFn: FilterFn<TaxRate> = (row, columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  const status = row.original.is_active ? "active" : "inactive"
  return filterValue.includes(status)
}

export default function TaxRatesPage() {
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  
  const [taxRates, setTaxRates] = React.useState<TaxRate[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  
  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_tax_rates", defaultPageSize: 10 })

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
  const [isSetDefaultDialogOpen, setIsSetDefaultDialogOpen] = React.useState(false)
  const [isToggleDialogOpen, setIsToggleDialogOpen] = React.useState(false)
  const [selectedTaxRate, setSelectedTaxRate] = React.useState<TaxRate | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)
  
  // Form state
  const [formData, setFormData] = React.useState({ name: "", rate: "", description: "", country: "CZ" })
  
  // Error dialog state
  const [errorDialog, setErrorDialog] = React.useState({ open: false, message: "" })
  
  // Countries state
  const [countries, setCountries] = React.useState<Array<{ code: string; name: string; is_default?: boolean }>>([])
  
  // Add new country dialog state
  const [isAddCountryDialogOpen, setIsAddCountryDialogOpen] = React.useState(false)
  const [newCountryCode, setNewCountryCode] = React.useState("")
  const [newCountryName, setNewCountryName] = React.useState("")
  const [isAddingCountry, setIsAddingCountry] = React.useState(false)

  // Fetch countries
  const fetchCountries = React.useCallback(async () => {
    try {
      const response = await fetch("/api/countries")
      if (response.ok) {
        const data = await response.json()
        setCountries(data)
        // Set default country in form if one exists
        const defaultCountry = data.find((c: { is_default?: boolean }) => c.is_default)
        if (defaultCountry) {
          setFormData(prev => ({ ...prev, country: defaultCountry.code }))
        }
      }
    } catch (error) {
      console.error("Error fetching countries:", error)
    }
  }, [])

  // Fetch tax rates
  const fetchTaxRates = React.useCallback(async () => {
    try {
      const response = await fetch("/api/tax-rates?includeInactive=true")
      if (response.ok) {
        const data = await response.json()
        setTaxRates(data)
      }
    } catch (error) {
      console.error("Error fetching tax rates:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchTaxRates()
    fetchCountries()
  }, [fetchTaxRates, fetchCountries])

  // Seed default tax rates
  const seedTaxRates = async () => {
    try {
      const response = await fetch("/api/tax-rates/seed", { method: "POST" })
      if (response.ok) {
        await fetchTaxRates()
        toast.success("Default tax rates seeded")
      }
    } catch (error) {
      console.error("Error seeding tax rates:", error)
      toast.error("Failed to seed tax rates")
    }
  }

  // Handle adding a new country
  const handleAddCountry = async () => {
    if (!newCountryCode.trim() || !newCountryName.trim()) return
    
    setIsAddingCountry(true)
    try {
      const response = await fetch("/api/countries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCountryCode.trim().toUpperCase(),
          name: newCountryName.trim(),
        }),
      })
      
      if (response.ok) {
        const newCountry = await response.json()
        setCountries((prev) => [...prev, newCountry])
        setFormData((prev) => ({ ...prev, country: newCountry.code }))
        setIsAddCountryDialogOpen(false)
        setNewCountryCode("")
        setNewCountryName("")
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to create country" })
      }
    } catch (err) {
      console.error("Error creating country:", err)
      setErrorDialog({ open: true, message: "Failed to create country" })
    } finally {
      setIsAddingCountry(false)
    }
  }

  // TanStack Table columns
  const columns = React.useMemo<ColumnDef<TaxRate>[]>(() => [
    {
      id: "select",
      enableHiding: false,
      enableSorting: false,
      size: 38,
      header: ({ table }) => <Checkbox aria-label="Select all" checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")} onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)} />,
      cell: ({ row }) => <Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(value) => row.toggleSelected(!!value)} />,
    },
    {
      accessorKey: "name",
      header: "Tax Rate",
      filterFn: multiColumnFilterFn,
      enableHiding: false,
      size: 180,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span className="font-medium">{row.getValue("name")}</span>
          {Boolean(row.original.is_default) && <Badge variant="secondary" className="text-xs">Default</Badge>}
        </div>
      ),
    },
    { accessorKey: "rate", header: "Rate", size: 100, cell: ({ row }) => <Badge variant="outline" className="font-mono">{row.getValue("rate")}%</Badge> },
    { accessorKey: "description", header: "Description", size: 200, cell: ({ row }) => <span className="text-muted-foreground">{row.getValue("description") || "—"}</span> },
    { accessorKey: "country", header: "Country", size: 100, cell: ({ row }) => <span className="text-muted-foreground">{row.getValue("country")}</span> },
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
        const taxRate = row.original
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-8"><MoreHorizontal className="size-4" /><span className="sr-only">Actions</span></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openEditDialog(taxRate)}><Pencil className="mr-2 size-4" />Edit</DropdownMenuItem>
              {!taxRate.is_default && <DropdownMenuItem onClick={() => handleSetDefault(taxRate)}><Star className="mr-2 size-4" />Set as Default</DropdownMenuItem>}
              <DropdownMenuItem 
                onClick={() => !(taxRate.is_default && taxRate.is_active) && handleToggle(taxRate)}
                disabled={taxRate.is_default && taxRate.is_active}
                title={taxRate.is_default && taxRate.is_active ? "Cannot deactivate default tax rate. Set another tax rate as default first." : undefined}
              >
                {taxRate.is_active ? (
                  <><ToggleLeft className="mr-2 size-4" />Deactivate</>
                ) : (
                  <><ToggleRight className="mr-2 size-4" />Activate</>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => !taxRate.is_default && openDeleteDialog(taxRate)} 
                variant="destructive"
                disabled={taxRate.is_default}
                title={taxRate.is_default ? "Cannot delete default tax rate. Set another tax rate as default first." : undefined}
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
    data: taxRates,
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
  const deletableSelectedRows = selectedRows.filter(row => !row.original.is_default)

  // Bulk activate handler
  const handleBulkActivate = async () => {
    if (inactiveSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of inactiveSelectedRows) {
        await fetch(`/api/tax-rates/${row.original.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle" }),
        })
      }
      await fetchTaxRates()
      table.resetRowSelection()
      toast.success(`${inactiveSelectedRows.length} tax rate${inactiveSelectedRows.length > 1 ? "s" : ""} activated`)
    } catch (error) {
      console.error("Error activating tax rates:", error)
      toast.error("Failed to activate tax rates")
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
          await fetch(`/api/tax-rates/${row.original.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "toggle" }),
          })
        }
      }
      await fetchTaxRates()
      table.resetRowSelection()
      toast.success(`${activeSelectedRows.length} tax rate${activeSelectedRows.length > 1 ? "s" : ""} deactivated`)
    } catch (error) {
      console.error("Error deactivating tax rates:", error)
      toast.error("Failed to deactivate tax rates")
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
        await fetch(`/api/tax-rates/${row.original.id}`, { method: "DELETE" })
      }
      await fetchTaxRates()
      table.resetRowSelection()
      toast.success(`${deletableSelectedRows.length} tax rate${deletableSelectedRows.length > 1 ? "s" : ""} deleted`)
    } catch (error) {
      console.error("Error deleting tax rates:", error)
      toast.error("Failed to delete tax rates")
    } finally {
      setIsSaving(false)
    }
  }

  // Form handlers
  const handleAdd = async () => {
    if (!formData.name.trim() || formData.rate === "") return
    
    const rate = parseFloat(formData.rate)
    if (isNaN(rate) || rate < 0 || rate > 100) {
      setErrorDialog({ open: true, message: "Rate must be a number between 0 and 100" })
      return
    }
    
    setIsSaving(true)
    try {
      const response = await fetch("/api/tax-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          rate: rate
        }),
      })
      
      if (response.ok) {
        await fetchTaxRates()
        setIsAddDialogOpen(false)
        toast.success("Tax rate created", { description: `${formData.name} (${formData.rate}%) has been added` })
        setFormData({ name: "", rate: "", description: "", country: "CZ" })
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to create tax rate" })
      }
    } catch (error) {
      console.error("Error creating tax rate:", error)
      setErrorDialog({ open: true, message: "Failed to create tax rate" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = async () => {
    if (!selectedTaxRate || !formData.name.trim() || formData.rate === "") return
    
    const rate = parseFloat(formData.rate)
    if (isNaN(rate) || rate < 0 || rate > 100) {
      setErrorDialog({ open: true, message: "Rate must be a number between 0 and 100" })
      return
    }
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/tax-rates/${selectedTaxRate.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          rate: rate
        }),
      })
      
      if (response.ok) {
        await fetchTaxRates()
        setIsEditDialogOpen(false)
        toast.success("Tax rate updated", { description: `${formData.name} has been updated` })
        setSelectedTaxRate(null)
        setFormData({ name: "", rate: "", description: "", country: "CZ" })
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to update tax rate" })
      }
    } catch (error) {
      console.error("Error updating tax rate:", error)
      setErrorDialog({ open: true, message: "Failed to update tax rate" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedTaxRate) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/tax-rates/${selectedTaxRate.id}`, {
        method: "DELETE",
      })
      
      if (response.ok) {
        await fetchTaxRates()
        setIsDeleteDialogOpen(false)
        toast.success("Tax rate deleted", { description: `${selectedTaxRate.name} has been removed` })
        setSelectedTaxRate(null)
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || "Failed to delete tax rate" })
      }
    } catch (error) {
      console.error("Error deleting tax rate:", error)
      setErrorDialog({ open: true, message: "Failed to delete tax rate" })
    } finally {
      setIsSaving(false)
    }
  }

  const handleSetDefault = (taxRate: TaxRate) => {
    if (taxRate.is_default) return
    setSelectedTaxRate(taxRate)
    setIsSetDefaultDialogOpen(true)
  }

  const handleToggle = (taxRate: TaxRate) => {
    setSelectedTaxRate(taxRate)
    setIsToggleDialogOpen(true)
  }

  const confirmToggle = async () => {
    if (!selectedTaxRate) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/tax-rates/${selectedTaxRate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle" }),
      })
      
      if (response.ok) {
        await fetchTaxRates()
        setIsToggleDialogOpen(false)
        toast.success(selectedTaxRate.is_active ? "Tax rate deactivated" : "Tax rate activated", { description: selectedTaxRate.name })
        setSelectedTaxRate(null)
      } else {
        const error = await response.json()
        setErrorDialog({ open: true, message: error.error || `Failed to ${selectedTaxRate.is_active ? "deactivate" : "activate"} tax rate` })
      }
    } catch (error) {
      console.error("Error toggling tax rate:", error)
      setErrorDialog({ open: true, message: `Failed to ${selectedTaxRate.is_active ? "deactivate" : "activate"} tax rate` })
    } finally {
      setIsSaving(false)
    }
  }

  const confirmSetDefault = async () => {
    if (!selectedTaxRate) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/tax-rates/${selectedTaxRate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setDefault" }),
      })
      
      if (response.ok) {
        await fetchTaxRates()
        setIsSetDefaultDialogOpen(false)
        toast.success("Default tax rate set", { description: `${selectedTaxRate.name} is now the default` })
        setSelectedTaxRate(null)
      } else {
        const error = await response.json()
        toast.error("Failed to set default tax rate", { description: error.error })
        console.error("Failed to set default tax rate:", error.error)
      }
    } catch (error) {
      console.error("Error setting default tax rate:", error)
    } finally {
      setIsSaving(false)
    }
  }

  const openEditDialog = (taxRate: TaxRate) => {
    setSelectedTaxRate(taxRate)
    setFormData({ 
      name: taxRate.name, 
      rate: taxRate.rate.toString(), 
      description: taxRate.description || "",
      country: taxRate.country
    })
    setIsEditDialogOpen(true)
  }

  const openDeleteDialog = (taxRate: TaxRate) => {
    setSelectedTaxRate(taxRate)
    setIsDeleteDialogOpen(true)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Tax & Currency", href: "/finance/currencies" },
            { label: "Tax Rates" },
          ]}
        />
        <PageLoader message="Loading tax rates..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "Tax & Currency", href: "/finance/currencies" },
          { label: "Tax Rates" },
        ]}
      />

      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Tax Rates</h1>
            <p className="text-sm text-muted-foreground">
              Manage tax rates for your invoices and financial documents.
            </p>
          </div>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add Tax Rate
          </Button>
        </div>

        <div className="space-y-4">
          {/* Filters and View Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Input ref={inputRef} value={searchValue} onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)} placeholder="Filter by name or description..." className={cn("peer min-w-60 ps-9", Boolean(table.getColumn("name")?.getFilterValue()) && "pe-9")} />
                <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50"><ListFilterIcon aria-hidden="true" size={16} /></div>
                {Boolean(table.getColumn("name")?.getFilterValue()) && (
                  <button aria-label="Clear filter" className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { table.getColumn("name")?.setFilterValue(""); inputRef.current?.focus() }} type="button"><CircleXIcon aria-hidden="true" size={16} /></button>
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
                          <Label className="flex grow justify-between gap-2 font-normal capitalize" htmlFor={`${id}-status-${i}`}>{value}<span className="ms-2 text-muted-foreground text-xs">{taxRates.filter((item) => (item.is_active ? "active" : "inactive") === value).length}</span></Label>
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
                            <AlertDialogTitle>Activate tax rates?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will activate {inactiveSelectedRows.length} {inactiveSelectedRows.length === 1 ? "tax rate" : "tax rates"}.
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
                            <AlertDialogTitle>Deactivate tax rates?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will deactivate {activeSelectedRows.filter(r => !r.original.is_default).length} {activeSelectedRows.filter(r => !r.original.is_default).length === 1 ? "tax rate" : "tax rates"}. Default tax rate cannot be deactivated.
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
                              This action cannot be undone. This will permanently delete {deletableSelectedRows.length} {deletableSelectedRows.length === 1 ? "tax rate" : "tax rates"}.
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
                            <Percent className="size-8 text-muted-foreground/50" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">No tax rates match your search</p>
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
                            <Percent className="size-8 text-muted-foreground/50" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">No tax rates found</p>
                            <p className="text-sm text-muted-foreground">Add your first tax rate to get started.</p>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" onClick={seedTaxRates}>
                              <Sparkles className="mr-2 size-4" />
                              Seed Defaults
                            </Button>
                            <Button onClick={() => setIsAddDialogOpen(true)}>
                              <Plus className="mr-2 size-4" />
                              Add Tax Rate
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

        {/* Add Tax Rate Dialog */}
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add Tax Rate</DialogTitle>
              <DialogDescription>
                Create a new tax rate for invoices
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
                  placeholder="Enter tax rate name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="rate">Rate (%)</Label>
                <InputWithIcon
                  icon={Percent}
                  id="rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={formData.rate}
                  onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                  placeholder="Enter tax rate percentage"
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
              <CountrySelector
                countries={countries}
                value={formData.country}
                onValueChange={(value) => setFormData({ ...formData, country: value })}
                onAddNewCountry={() => setIsAddCountryDialogOpen(true)}
                required
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAdd} disabled={!formData.name.trim() || !formData.rate.trim() || !formData.country || isSaving}>
                {isSaving ? "Adding..." : "Add Tax Rate"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Tax Rate Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Edit Tax Rate</DialogTitle>
              <DialogDescription>
                Update tax rate details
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
                  placeholder="Enter tax rate name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-rate">Rate (%)</Label>
                <InputWithIcon
                  icon={Percent}
                  id="edit-rate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={formData.rate}
                  onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                  placeholder="Enter tax rate percentage"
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
              <CountrySelector
                countries={countries}
                value={formData.country}
                onValueChange={(value) => setFormData({ ...formData, country: value })}
                onAddNewCountry={() => setIsAddCountryDialogOpen(true)}
                required
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleEdit} disabled={!formData.name.trim() || !formData.rate.trim() || !formData.country || isSaving}>
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Tax Rate</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{selectedTaxRate?.name}"? 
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
                {selectedTaxRate?.is_active ? "Deactivate" : "Activate"} Tax Rate
              </AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to {selectedTaxRate?.is_active ? "deactivate" : "activate"} "{selectedTaxRate?.name}" ({selectedTaxRate?.rate}%)?
                {selectedTaxRate?.is_active 
                  ? " Deactivated tax rates will not be available for selection in new invoices."
                  : " This tax rate will become available for selection in invoices."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
              <AlertDialogAction 
                onClick={confirmToggle} 
                disabled={isSaving}
                className={selectedTaxRate?.is_active ? "bg-amber-600 hover:bg-amber-700" : "bg-emerald-600 hover:bg-emerald-700"}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {selectedTaxRate?.is_active ? "Deactivating..." : "Activating..."}
                  </>
                ) : (
                  selectedTaxRate?.is_active ? "Deactivate" : "Activate"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Set Default Confirmation Dialog */}
        <AlertDialog open={isSetDefaultDialogOpen} onOpenChange={setIsSetDefaultDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Set as Default Tax Rate</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to set "{selectedTaxRate?.name}" ({selectedTaxRate?.rate}%) as the default tax rate? 
                This will be used as the default tax rate for new invoices.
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

        {/* Add New Country Dialog */}
        <Dialog open={isAddCountryDialogOpen} onOpenChange={setIsAddCountryDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>New Country</DialogTitle>
              <DialogDescription>
                Add a new country for tax rates and regional settings
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="country-code">Country Code</Label>
                <InputWithIcon
                  icon={Globe}
                  id="country-code"
                  value={newCountryCode}
                  onChange={(e) => setNewCountryCode(e.target.value.toUpperCase())}
                  placeholder="e.g. US, GB, FR"
                  maxLength={3}
                />
                <p className="text-xs text-muted-foreground">2-3 letter ISO country code</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="country-name">Country Name</Label>
                <InputWithIcon
                  icon={FileText}
                  id="country-name"
                  value={newCountryName}
                  onChange={(e) => setNewCountryName(e.target.value)}
                  placeholder="e.g. United States"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddCountryDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleAddCountry} 
                disabled={isAddingCountry || !newCountryCode.trim() || !newCountryName.trim()}
              >
                {isAddingCountry ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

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
