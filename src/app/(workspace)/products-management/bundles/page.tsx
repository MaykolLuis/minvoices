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
import { useRouter, useSearchParams } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useBusinessContext } from "@/contexts/business-context"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { StatusBadge } from "@/components/ui/status-badge"
import { TaxRateSelector } from "@/components/ui/tax-rate-selector"
import { CurrencySelector } from "@/components/ui/currency-selector"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Trash2,
  Archive,
  ArchiveRestore,
  Layers,
  Package,
  Loader2,
  X,
  GripVertical,
  Info,
  Eye,
  ListFilterIcon,
  CircleXIcon,
  Columns3Icon,
  FilterIcon,
  RotateCcwIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  AlertCircle,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { bundlePriceInclTax, priceInclTax } from "@/lib/vat"

// ---------- Types ----------

interface BundleComponent {
  product_id: string
  quantity: number
  sort_order: number
  allow_missing?: boolean
  product_name?: string
  product_sku?: string | null
  product_type?: string
  product_price?: number
  product_cost_price?: number | null
  product_currency?: string
  product_track_inventory?: number
  product_stock_on_hand?: number
  product_is_active?: number
  product_thumbnail_path?: string | null
  product_tax_rate?: number | null
}

interface Bundle {
  id: string
  name: string
  code: string | null
  description: string | null
  pricing_mode: "fixed_total" | "components_plus_labor"
  fixed_total_price: number | null
  labor_price: number
  tax_rate_id: string | null
  currency_code: string
  status: "active" | "archived"
  created_at: string
  updated_at: string
  components: BundleComponent[]
  tax_rate?: number | null
  tax_rate_name?: string | null
  components_cost_total?: number
  components_sell_total?: number
  components_tax_total?: number
  labor_tax?: number
  computed_price?: number
  effective_tax_rate?: number
}

interface ProductOption {
  id: string
  name: string
  sku: string | null
  type: string
  default_unit_price: number
  currency_code: string
  thumbnail_path?: string | null
  track_inventory?: number
  stock_on_hand?: number
}

interface TaxRateOption {
  id: string
  name: string
  rate: number
  description: string | null
}

interface CurrencyOption {
  code: string
  name: string
  symbol: string
}

const defaultFormValues = {
  name: "",
  code: "",
  description: "",
  pricing_mode: "fixed_total" as "fixed_total" | "components_plus_labor",
  fixed_total_price: "",
  labor_price: "",
  tax_rate_id: "",
  currency_code: "CZK",
}

// ---------- Filter functions ----------

const multiColumnFilterFn: FilterFn<Bundle> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.code ?? ""} ${row.original.description ?? ""}`.toLowerCase()
  return content.includes((filterValue ?? "").toLowerCase().trim())
}

const statusFilterFn: FilterFn<Bundle> = (row, _columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  return filterValue.includes(row.original.status)
}

const pricingFilterFn: FilterFn<Bundle> = (row, _columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  return filterValue.includes(row.original.pricing_mode)
}

// ---------- Helpers ----------

const formatPrice = (price: number, currency: string) => {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(price)
  } catch {
    return `${currency} ${price.toFixed(2)}`
  }
}

// ---------- Page component ----------

export default function BundlesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)

  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_bundles", defaultPageSize: 10 })

  const [allBundles, setAllBundles] = React.useState<Bundle[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // TanStack table state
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

  // Sheet (drawer) state
  const [isSheetOpen, setIsSheetOpen] = React.useState(false)
  const [editingBundle, setEditingBundle] = React.useState<Bundle | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)
  const [formValues, setFormValues] = React.useState(defaultFormValues)
  const [components, setComponents] = React.useState<BundleComponent[]>([])

  // View drawer state
  const [viewBundle, setViewBundle] = React.useState<Bundle | null>(null)

  // Delete / Archive dialogs
  const [deleteTarget, setDeleteTarget] = React.useState<Bundle | null>(null)
  const [archiveTarget, setArchiveTarget] = React.useState<Bundle | null>(null)

  // Products list for component picker
  const [products, setProducts] = React.useState<ProductOption[]>([])
  const [taxRates, setTaxRates] = React.useState<TaxRateOption[]>([])
  const [currencies, setCurrencies] = React.useState<CurrencyOption[]>([])
  const [componentSearch, setComponentSearch] = React.useState("")

  const canManage = user?.role === "owner" || user?.role === "admin"

  // Fetch ALL bundles (including archived) — filtering is done client-side by TanStack
  const fetchBundles = React.useCallback(async () => {
    try {
      const response = await fetch("/api/bundles?includeArchived=true")
      if (response.ok) {
        const data = await response.json()
        setAllBundles(data.bundles || [])
      }
    } catch (error) {
      console.error("Error fetching bundles:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchBundles()
  }, [fetchBundles, activeBusiness])

  // Handle ?edit= query param from details page
  React.useEffect(() => {
    const editId = searchParams.get("edit")
    if (editId && allBundles.length > 0 && !isLoading) {
      const target = allBundles.find((b) => b.id === editId)
      if (target) {
        openEditSheet(target)
        // Clean the URL without triggering navigation
        router.replace("/products-management/bundles", { scroll: false })
      }
    }
  }, [searchParams, allBundles, isLoading])

  // Fetch products + tax rates + currencies for the component picker when sheet opens
  React.useEffect(() => {
    if (!isSheetOpen) return
    fetch("/api/products")
      .then((r) => r.json())
      .then((data) => setProducts(data.products || []))
      .catch(() => {})
    fetch("/api/tax-rates")
      .then((r) => r.json())
      .then((data) => setTaxRates(Array.isArray(data) ? data : (data.taxRates || [])))
      .catch(() => {})
    fetch("/api/currencies")
      .then((r) => r.json())
      .then((data) => setCurrencies(Array.isArray(data) ? data : (data.currencies || [])))
      .catch(() => {})
  }, [isSheetOpen])

  // ---------- Column definitions ----------

  const columns = React.useMemo<ColumnDef<Bundle>[]>(() => [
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
      header: "Bundle",
      filterFn: multiColumnFilterFn,
      enableHiding: false,
      size: 260,
      cell: ({ row }) => {
        const bundle = row.original
        return (
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-md bg-indigo-500/10 flex items-center justify-center shrink-0">
              <Layers className="size-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{bundle.name}</p>
              {bundle.code && (
                <p className="text-xs text-muted-foreground font-mono truncate">{bundle.code}</p>
              )}
            </div>
          </div>
        )
      },
    },
    {
      id: "components",
      accessorFn: (row) => row.components.length,
      header: "Components",
      size: 120,
      cell: ({ row }) => {
        const bundle = row.original
        return (
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className="inline-flex">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant="secondary" className="text-xs cursor-pointer hover:bg-secondary/80 transition-colors">
                      {bundle.components.length} item{bundle.components.length !== 1 ? "s" : ""}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent side="top"><p className="text-xs">View components</p></TooltipContent>
                </Tooltip>
              </button>
            </PopoverTrigger>
            <PopoverContent side="bottom" align="start" className="w-72 p-0">
              <div className="px-3 py-2 border-b">
                <p className="text-xs font-semibold">Components ({bundle.components.length})</p>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y">
                {bundle.components.map((comp) => (
                  <div key={comp.product_id} className="flex items-center gap-2.5 px-3 py-2">
                    {comp.product_thumbnail_path ? (
                      <img src={comp.product_thumbnail_path} alt="" className="size-7 rounded object-cover border shrink-0" />
                    ) : (
                      <div className="size-7 rounded bg-muted flex items-center justify-center border shrink-0">
                        <Package className="size-3.5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{comp.product_name}</p>
                      {comp.product_sku && <p className="text-[10px] text-muted-foreground font-mono">SKU: {comp.product_sku}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-medium tabular-nums">×{comp.quantity}</span>
                    </div>
                  </div>
                ))}
              </div>
              {bundle.components.length > 0 && (
                <div className="px-3 py-2 border-t bg-muted/30 flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground">Total qty</span>
                  <span className="text-xs font-medium tabular-nums">{bundle.components.reduce((s, c) => s + c.quantity, 0)}</span>
                </div>
              )}
            </PopoverContent>
          </Popover>
        )
      },
    },
    {
      id: "pricing",
      accessorFn: (row) => row.pricing_mode,
      header: "Pricing",
      filterFn: pricingFilterFn,
      size: 140,
      cell: ({ row }) => (
        <Badge variant="outline" className="text-xs">
          {row.original.pricing_mode === "fixed_total" ? "Fixed" : "Comp. + Labor"}
        </Badge>
      ),
    },
    {
      id: "price",
      accessorFn: (row) => row.computed_price ?? 0,
      header: () => <span className="w-full text-right">Price</span>,
      size: 140,
      cell: ({ row }) => {
        const bundle = row.original
        return (
          <div className="text-right">
            <span className="text-sm font-medium tabular-nums">
              {bundle.computed_price != null ? formatPrice(bundle.computed_price, bundle.currency_code) : "—"}
            </span>
            {bundle.pricing_mode === "components_plus_labor" && (bundle.effective_tax_rate ?? 0) > 0 && bundle.computed_price != null ? (
              <p className="text-[10px] text-muted-foreground tabular-nums">
                incl. VAT {formatPrice(bundlePriceInclTax(bundle), bundle.currency_code)}
              </p>
            ) : bundle.tax_rate_name ? (
              <p className="text-[10px] text-muted-foreground">incl. {bundle.tax_rate_name}</p>
            ) : null}
          </div>
        )
      },
    },
    {
      id: "stock_availability",
      header: "Stock",
      size: 100,
      cell: ({ row }) => {
        const bundle = row.original
        const trackedComponents = bundle.components.filter(c => {
          const isPhysical = c.product_type === "physical" || c.product_type === "product"
          return isPhysical && c.product_track_inventory === 1
        })
        
        if (trackedComponents.length === 0) {
          return <span className="text-xs text-muted-foreground">N/A</span>
        }
        
        const insufficientStock = trackedComponents.filter(c => {
          const available = c.product_stock_on_hand ?? 0
          return c.quantity > available
        })
        
        if (insufficientStock.length > 0) {
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="text-xs cursor-help bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800">
                  Low Stock
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <p className="text-xs font-semibold mb-1">Insufficient stock:</p>
                {insufficientStock.map(c => (
                  <p key={c.product_id} className="text-xs">
                    {c.product_name}: need {c.quantity}, have {c.product_stock_on_hand ?? 0}
                  </p>
                ))}
              </TooltipContent>
            </Tooltip>
          )
        }
        
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="outline" className="text-xs cursor-help border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400">
                In Stock
              </Badge>
            </TooltipTrigger>
            <TooltipContent side="top">
              <p className="text-xs">All components available</p>
            </TooltipContent>
          </Tooltip>
        )
      },
    },
    {
      id: "status",
      accessorFn: (row) => row.status,
      header: "Status",
      filterFn: statusFilterFn,
      size: 100,
      cell: ({ row }) => (
        <StatusBadge status={row.original.status === "active" ? "active" : "inactive"} />
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      enableSorting: false,
      size: 60,
      cell: ({ row }) => {
        const bundle = row.original
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <MoreHorizontal className="size-4" />
                <span className="sr-only">Actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={() => setViewBundle(bundle)}>
                <Eye className="size-4 mr-2" />
                View
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(`/products-management/bundles/${bundle.id}`)}>
                <Layers className="size-4 mr-2" />
                Details
              </DropdownMenuItem>
              {canManage && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => openEditSheet(bundle)}>
                    <Pencil className="size-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setArchiveTarget(bundle)}>
                    {bundle.status === "active" ? (
                      <><Archive className="size-4 mr-2" /> Archive</>
                    ) : (
                      <><ArchiveRestore className="size-4 mr-2" /> Restore</>
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(bundle)}>
                    <Trash2 className="size-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    },
  ], [canManage, router])

  // ---------- TanStack Table ----------

  const table = useReactTable({
    data: allBundles,
    columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection, pagination },
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater
      setColumnVisibility(next)
      prefs.onColumnVisibilityChange(next)
    },
    onRowSelectionChange: setRowSelection,
    onPaginationChange: (updater) => {
      const next = typeof updater === "function" ? updater(pagination) : updater
      setPagination(next)
      if (next.pageSize !== pagination.pageSize) prefs.onPageSizeChange(next.pageSize)
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  // Derived filter state
  const searchValue = (table.getColumn("name")?.getFilterValue() as string) ?? ""
  const selectedStatuses = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
  const selectedPricing = (table.getColumn("pricing")?.getFilterValue() as string[]) ?? []
  const hasActiveFilters = columnFilters.length > 0

  const handleStatusChange = (checked: boolean, value: string) => {
    const current = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
    const next = checked ? [...current, value] : current.filter((item) => item !== value)
    table.getColumn("status")?.setFilterValue(next.length ? next : undefined)
  }

  const handlePricingChange = (checked: boolean, value: string) => {
    const current = (table.getColumn("pricing")?.getFilterValue() as string[]) ?? []
    const next = checked ? [...current, value] : current.filter((item) => item !== value)
    table.getColumn("pricing")?.setFilterValue(next.length ? next : undefined)
  }

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("name")?.setFilterValue("")
    table.getColumn("status")?.setFilterValue(undefined)
    table.getColumn("pricing")?.setFilterValue(undefined)
    if (inputRef.current) { inputRef.current.value = ""; inputRef.current.focus() }
  }

  const handleClearSelection = () => { table.resetRowSelection() }

  // ---------- CRUD handlers ----------

  const openAddSheet = () => {
    setEditingBundle(null)
    setFormValues(defaultFormValues)
    setComponents([])
    setIsSheetOpen(true)
  }

  const openEditSheet = (bundle: Bundle) => {
    setEditingBundle(bundle)
    setFormValues({
      name: bundle.name,
      code: bundle.code || "",
      description: bundle.description || "",
      pricing_mode: bundle.pricing_mode,
      fixed_total_price: bundle.fixed_total_price?.toString() || "",
      labor_price: bundle.labor_price?.toString() || "",
      tax_rate_id: bundle.tax_rate_id || "",
      currency_code: bundle.currency_code || "CZK",
    })
    setComponents(
      bundle.components.map((c) => ({
        product_id: c.product_id,
        quantity: c.quantity,
        sort_order: c.sort_order,
        allow_missing: !!c.allow_missing,
        product_name: c.product_name,
        product_sku: c.product_sku,
        product_type: c.product_type,
        product_price: c.product_price,
        product_thumbnail_path: c.product_thumbnail_path,
        product_stock_on_hand: c.product_stock_on_hand,
        product_track_inventory: c.product_track_inventory,
      }))
    )
    setIsSheetOpen(true)
  }

  const handleSave = async () => {
    if (!formValues.name.trim()) { toast.error("Bundle name is required"); return }
    if (components.length === 0) { toast.error("At least one component is required"); return }

    // B2: SKU uniqueness validation
    if (formValues.code.trim()) {
      const duplicate = allBundles.find(
        (b) => b.code && b.code.toLowerCase() === formValues.code.trim().toLowerCase() && b.id !== editingBundle?.id
      )
      if (duplicate) {
        toast.error("Duplicate Code / SKU", { description: `The code "${formValues.code.trim()}" is already used by bundle "${duplicate.name}".` })
        return
      }
    }

    setIsSaving(true)
    try {
      const payload = {
        name: formValues.name.trim(),
        code: formValues.code.trim() || null,
        description: formValues.description.trim() || null,
        pricing_mode: formValues.pricing_mode,
        fixed_total_price: formValues.pricing_mode === "fixed_total" && formValues.fixed_total_price ? parseFloat(formValues.fixed_total_price) : null,
        labor_price: formValues.pricing_mode === "components_plus_labor" && formValues.labor_price ? parseFloat(formValues.labor_price) : 0,
        tax_rate_id: formValues.tax_rate_id || null,
        currency_code: formValues.currency_code || "CZK",
        components: components.map((c, i) => ({
          product_id: c.product_id,
          quantity: c.quantity,
          sort_order: i,
          allow_missing: c.allow_missing || false,
        })),
      }

      const url = editingBundle ? `/api/bundles/${editingBundle.id}` : "/api/bundles"
      const method = editingBundle ? "PUT" : "POST"
      const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })

      if (response.ok) {
        toast.success(editingBundle ? "Bundle updated" : "Bundle created")
        setIsSheetOpen(false)
        await fetchBundles()
        window.dispatchEvent(new CustomEvent("bundles-changed"))
      } else {
        const err = await response.json()
        toast.error(err.error || "Failed to save bundle")
      }
    } catch {
      toast.error("Failed to save bundle")
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const response = await fetch(`/api/bundles/${deleteTarget.id}`, { method: "DELETE" })
      if (response.ok) {
        toast.success("Bundle deleted")
        await fetchBundles()
        window.dispatchEvent(new CustomEvent("bundles-changed"))
      } else {
        toast.error("Failed to delete bundle")
      }
    } catch {
      toast.error("Failed to delete bundle")
    } finally {
      setDeleteTarget(null)
    }
  }

  const handleToggleArchive = async () => {
    if (!archiveTarget) return
    try {
      const newStatus = archiveTarget.status === "active" ? "archived" : "active"
      const response = await fetch(`/api/bundles/${archiveTarget.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })
      if (response.ok) {
        toast.success(newStatus === "archived" ? "Bundle archived" : "Bundle restored")
        await fetchBundles()
        window.dispatchEvent(new CustomEvent("bundles-changed"))
      }
    } catch {
      toast.error("Failed to update bundle")
    } finally {
      setArchiveTarget(null)
    }
  }

  // ---------- Component management ----------

  const addComponent = (product: ProductOption) => {
    if (components.some((c) => c.product_id === product.id)) { toast.error("Product already in bundle"); return }
    setComponents((prev) => [
      ...prev,
      {
        product_id: product.id, quantity: 1, sort_order: prev.length,
        product_name: product.name, product_sku: product.sku, product_type: product.type,
        product_price: product.default_unit_price, product_thumbnail_path: product.thumbnail_path,
        product_stock_on_hand: product.stock_on_hand, product_track_inventory: product.track_inventory,
      },
    ])
    setComponentSearch("")
  }

  const removeComponent = (productId: string) => {
    setComponents((prev) => prev.filter((c) => c.product_id !== productId))
  }

  const updateComponentQty = (productId: string, qty: number) => {
    setComponents((prev) =>
      prev.map((c) => (c.product_id === productId ? { ...c, quantity: Math.max(0.01, qty) } : c))
    )
  }

  const filteredProducts = React.useMemo(() => {
    if (!componentSearch.trim()) return []
    const q = componentSearch.toLowerCase()
    return products
      .filter((p) => !components.some((c) => c.product_id === p.id) && (p.name.toLowerCase().includes(q) || (p.sku && p.sku.toLowerCase().includes(q))))
      .slice(0, 8)
  }, [componentSearch, products, components])

  const fmtPrice = (price: number | null | undefined, currency?: string) => {
    if (price == null) return "—"
    const cur = currency || formValues.currency_code
    try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(price) }
    catch { return `${cur} ${price.toFixed(2)}` }
  }

  const componentsTotalSell = components.reduce((sum, c) => sum + (c.product_price || 0) * c.quantity, 0)

  // ---------- Render ----------

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Product Management", href: "/products-management/products" }, { label: "Bundles / Kits" }]} />
        <PageLoader message="Loading bundles..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Product Management", href: "/products-management/products" }, { label: "Bundles / Kits" }]} />

      <section className="space-y-6 p-6">

      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-foreground">Bundles / Kits</h1>
          <p className="text-sm text-muted-foreground">
            Group multiple products together and sell them as a single item on invoices.
          </p>
        </div>
        {canManage && (
          <Button onClick={openAddSheet}>
            <Plus className="size-4 mr-2" />
            New Bundle
          </Button>
        )}
      </div>

      {/* Filters and View Controls — matches units-table pattern */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Input
                ref={inputRef}
                value={searchValue}
                onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)}
                placeholder="Filter by name..."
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

            {/* Status Filter Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">
                  <FilterIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                  Status
                  {selectedStatuses.length > 0 && (
                    <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                      {selectedStatuses.length}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-auto min-w-36 p-3">
                <div className="space-y-3">
                  <div className="font-medium text-muted-foreground text-xs">Status</div>
                  <div className="space-y-3">
                    {(["active", "archived"] as const).map((value, i) => (
                      <div className="flex items-center gap-2" key={value}>
                        <Checkbox
                          checked={selectedStatuses.includes(value)}
                          id={`${id}-status-${i}`}
                          onCheckedChange={(checked: boolean) => handleStatusChange(checked, value)}
                        />
                        <Label className="flex grow justify-between gap-2 font-normal capitalize" htmlFor={`${id}-status-${i}`}>
                          {value}
                          <span className="ms-2 text-muted-foreground text-xs">
                            {allBundles.filter((b) => b.status === value).length}
                          </span>
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* Pricing Filter Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">
                  <FilterIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                  Pricing
                  {selectedPricing.length > 0 && (
                    <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                      {selectedPricing.length}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-auto min-w-44 p-3">
                <div className="space-y-3">
                  <div className="font-medium text-muted-foreground text-xs">Pricing Mode</div>
                  <div className="space-y-3">
                    {([{ value: "fixed_total", label: "Fixed Price" }, { value: "components_plus_labor", label: "Comp. + Labor" }] as const).map((opt, i) => (
                      <div className="flex items-center gap-2" key={opt.value}>
                        <Checkbox
                          checked={selectedPricing.includes(opt.value)}
                          id={`${id}-pricing-${i}`}
                          onCheckedChange={(checked: boolean) => handlePricingChange(checked, opt.value)}
                        />
                        <Label className="flex grow justify-between gap-2 font-normal" htmlFor={`${id}-pricing-${i}`}>
                          {opt.label}
                          <span className="ms-2 text-muted-foreground text-xs">
                            {allBundles.filter((b) => b.pricing_mode === opt.value).length}
                          </span>
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* View Columns */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                  View
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                {table.getAllColumns().filter((column) => column.getCanHide()).map((column) => (
                  <DropdownMenuCheckboxItem
                    checked={column.getIsVisible()}
                    className="capitalize"
                    key={column.id}
                    onCheckedChange={(value) => column.toggleVisibility(!!value)}
                    onSelect={(event) => event.preventDefault()}
                  >
                    {column.id}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Clear Filters */}
            <Button variant="outline" onClick={handleClearFilters} disabled={!hasActiveFilters}>
              <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
              Clear Filters
            </Button>

            {/* Clear Selection */}
            <Button variant="outline" onClick={handleClearSelection} disabled={table.getSelectedRowModel().rows.length === 0}>
              <CircleXIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
              Clear Selection
            </Button>
          </div>

          {/* Bulk Actions */}
          {table.getSelectedRowModel().rows.length > 0 && canManage && (
            <div className="flex items-center gap-3">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline">
                    <Trash2 aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                    Delete
                    <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                      {table.getSelectedRowModel().rows.length}
                    </span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                    <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
                      <CircleAlertIcon className="text-destructive opacity-80" size={16} />
                    </div>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete bundles?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete {table.getSelectedRowModel().rows.length} selected bundle(s).
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="px-4 bg-destructive hover:bg-destructive/90"
                      onClick={async () => {
                        for (const row of table.getSelectedRowModel().rows) {
                          await fetch(`/api/bundles/${row.original.id}`, { method: "DELETE" })
                        }
                        toast.success(`${table.getSelectedRowModel().rows.length} bundle(s) deleted`)
                        table.resetRowSelection()
                        await fetchBundles()
                        window.dispatchEvent(new CustomEvent("bundles-changed"))
                      }}
                    >
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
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
                        <div
                          className={cn(header.column.getCanSort() && "flex h-full cursor-pointer select-none items-center justify-between gap-2")}
                          onClick={header.column.getToggleSortingHandler()}
                          onKeyDown={(e) => { if (header.column.getCanSort() && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); header.column.getToggleSortingHandler()?.(e) } }}
                          tabIndex={header.column.getCanSort() ? 0 : undefined}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {{
                            asc: <ChevronUpIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} />,
                            desc: <ChevronDownIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} />,
                          }[header.column.getIsSorted() as string] ?? null}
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
                  <TableRow data-state={row.getIsSelected() && "selected"} key={row.id} className={cn(row.original.status === "archived" && "opacity-60")}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell className="last:py-0" key={cell.id}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-32 text-center">
                    {searchValue || hasActiveFilters ? (
                      <div className="flex flex-col items-center justify-center gap-4">
                        <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                          <Layers className="size-8 text-muted-foreground/50" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">No bundles match your filters</p>
                          <p className="text-sm text-muted-foreground">Try adjusting your search or filter criteria.</p>
                        </div>
                        <Button variant="outline" onClick={handleClearFilters}>Clear Filters</Button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-4">
                        <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                          <Layers className="size-8 text-muted-foreground/50" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">No bundles yet</p>
                          <p className="text-sm text-muted-foreground">Bundles let you group products together and sell them as one item.</p>
                        </div>
                        {canManage && (
                          <Button onClick={openAddSheet}>
                            <Plus className="mr-2 size-4" />
                            Create your first bundle
                          </Button>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination — matches units-table pattern */}
        <div className="flex items-center justify-between gap-8">
          <div className="flex items-center gap-3">
            <Label className="max-sm:sr-only" htmlFor={id}>Rows per page</Label>
            <Select onValueChange={(value) => { table.setPageSize(Number(value)) }} value={table.getState().pagination.pageSize.toString()}>
              <SelectTrigger className="w-fit whitespace-nowrap" id={id}>
                <SelectValue placeholder="Select number of results" />
              </SelectTrigger>
              <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
                {[5, 10, 25, 50].map((pageSize) => (
                  <SelectItem key={pageSize} value={pageSize.toString()}>{pageSize}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
            <p aria-live="polite" className="whitespace-nowrap text-muted-foreground text-sm">
              <span className="text-foreground">
                {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}-
                {Math.min(Math.max(table.getState().pagination.pageIndex * table.getState().pagination.pageSize + table.getState().pagination.pageSize, 0), table.getRowCount())}
              </span>{" "}
              of <span className="text-foreground">{table.getRowCount().toString()}</span>
            </p>
          </div>
          <div>
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <Button aria-label="Go to first page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.firstPage()} size="icon" variant="outline">
                    <ChevronFirstIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to previous page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} size="icon" variant="outline">
                    <ChevronLeftIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to next page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} size="icon" variant="outline">
                    <ChevronRightIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to last page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.lastPage()} size="icon" variant="outline">
                    <ChevronLastIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      </div>

      </section>

      {/* Add/Edit Sheet */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetContent className="sm:max-w-xl w-full flex flex-col p-0 gap-0">
          {/* Header */}
          <div className="shrink-0 px-6 py-5 border-b">
            <SheetTitle>{editingBundle ? "Edit Bundle" : "New Bundle"}</SheetTitle>
            <SheetDescription>
              {editingBundle ? "Update bundle details and components." : "Define a new product bundle with components."}
            </SheetDescription>
          </div>

          {/* Scrollable body */}
          <ScrollArea className="flex-1 min-h-0">
            <div className="px-6 py-5 space-y-6">
              {/* Basic info */}
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="bundleName">Name *</Label>
                  <Input
                    id="bundleName"
                    value={formValues.name}
                    onChange={(e) => setFormValues((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Starter Kit"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="bundleCode">Code / SKU</Label>
                    <Input
                      id="bundleCode"
                      value={formValues.code}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, code: e.target.value }))}
                      placeholder="BDL-001"
                    />
                  </div>
                  <CurrencySelector
                    currencies={currencies}
                    value={formValues.currency_code}
                    onValueChange={(v) => setFormValues((prev) => ({ ...prev, currency_code: v }))}
                    onAddNewCurrency={(c) => setCurrencies(prev => [...prev, c])}
                    label="Currency"
                  />
                </div>
              </div>

              <Separator />

              {/* Pricing — mode + price/labor on one row */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-medium">Pricing</h4>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button type="button" className="text-muted-foreground hover:text-foreground transition-colors">
                        <Info className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-xs">
                      <p><strong>Fixed Total Price:</strong> Set a single price for the entire bundle.</p>
                      <p className="mt-1"><strong>Components + Labor:</strong> Price is auto-calculated from component prices plus an optional labor/markup fee.</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label>Pricing Mode</Label>
                    <Select
                      value={formValues.pricing_mode}
                      onValueChange={(v: "fixed_total" | "components_plus_labor") =>
                        setFormValues((prev) => ({ ...prev, pricing_mode: v }))
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fixed_total">Fixed Total Price</SelectItem>
                        <SelectItem value="components_plus_labor">Components + Labor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {formValues.pricing_mode === "fixed_total" ? (
                    <div className="grid gap-2">
                      <Label htmlFor="fixedPrice">Fixed Price</Label>
                      <Input
                        id="fixedPrice"
                        type="number"
                        min={0}
                        step={0.01}
                        value={formValues.fixed_total_price}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, fixed_total_price: e.target.value }))}
                        placeholder="0.00"
                      />
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      <Label htmlFor="laborPrice">Labor / Markup</Label>
                      <Input
                        id="laborPrice"
                        type="number"
                        min={0}
                        step={0.01}
                        value={formValues.labor_price}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, labor_price: e.target.value }))}
                        placeholder="0.00"
                      />
                    </div>
                  )}
                </div>
                {formValues.pricing_mode === "components_plus_labor" && (
                  <p className="text-xs text-muted-foreground">
                    Total = sum of component prices ({fmtPrice(componentsTotalSell)}) + labor
                  </p>
                )}
                <TaxRateSelector
                  taxRates={taxRates}
                  value={formValues.tax_rate_id}
                  onValueChange={(v) => setFormValues((prev) => ({ ...prev, tax_rate_id: v }))}
                  onAddNewTaxRate={(tr) => setTaxRates(prev => [...prev, tr])}
                  placeholder="No tax"
                  label="Tax Rate"
                />
              </div>

              <Separator />

              {/* Components — search is above the list */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium">Components ({components.length})</h4>
                </div>

                {/* Component search/add */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Search products to add..."
                    value={componentSearch}
                    onChange={(e) => setComponentSearch(e.target.value)}
                    className="pl-9"
                  />
                  {filteredProducts.length > 0 && (
                    <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-popover border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {filteredProducts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-accent/50 transition-colors text-sm"
                          onClick={() => addComponent(p)}
                        >
                          {p.thumbnail_path ? (
                            <img src={p.thumbnail_path} alt="" className="size-7 rounded object-cover border" />
                          ) : (
                            <div className="size-7 rounded bg-muted flex items-center justify-center border">
                              <Package className="size-3.5 text-muted-foreground" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="font-medium truncate">{p.name}</div>
                            {p.sku && <div className="text-[10px] text-muted-foreground font-mono">SKU: {p.sku}</div>}
                          </div>
                          <span className="text-xs text-muted-foreground tabular-nums">{fmtPrice(p.default_unit_price, p.currency_code)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Component list */}
                {components.length === 0 ? (
                  <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                    No components added yet. Search for products above.
                  </div>
                ) : (
                  <div className="rounded-lg border divide-y">
                    {components.map((comp) => (
                      <div key={comp.product_id} className="flex items-center gap-2 px-3 py-2">
                        <GripVertical className="size-4 text-muted-foreground/40 shrink-0" />
                        {comp.product_thumbnail_path ? (
                          <img src={comp.product_thumbnail_path} alt="" className="size-8 rounded object-cover border shrink-0" />
                        ) : (
                          <div className="size-8 rounded bg-muted flex items-center justify-center border shrink-0">
                            <Package className="size-3.5 text-muted-foreground" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{comp.product_name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {fmtPrice(comp.product_price)} each
                            {comp.product_track_inventory ? ` · ${comp.product_stock_on_hand ?? 0} in stock` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Input
                            type="number"
                            min={0.01}
                            step={1}
                            value={comp.quantity}
                            onChange={(e) => updateComponentQty(comp.product_id, parseFloat(e.target.value) || 1)}
                            className="w-16 h-8 text-center text-sm"
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            onClick={() => removeComponent(comp.product_id)}
                          >
                            <X className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    <div className="px-3 py-2 bg-muted/30 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Components total</span>
                      <span className="font-medium tabular-nums">{fmtPrice(componentsTotalSell)}</span>
                    </div>
                  </div>
                )}
              </div>

              <Separator />

              {/* Description — moved below components */}
              <div className="grid gap-2">
                <Label htmlFor="bundleDesc">Description (optional)</Label>
                <Textarea
                  id="bundleDesc"
                  value={formValues.description}
                  onChange={(e) => setFormValues((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Optional description..."
                  rows={2}
                />
              </div>
            </div>
          </ScrollArea>

          {/* Footer */}
          <div className="shrink-0 flex items-center justify-end gap-2 px-6 py-4 border-t bg-background">
            <Button variant="outline" onClick={() => setIsSheetOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving && <Loader2 className="size-4 mr-1.5 animate-spin" />}
              {editingBundle ? "Update Bundle" : "Create Bundle"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* View Bundle Sheet */}
      <Sheet open={!!viewBundle} onOpenChange={(open) => !open && setViewBundle(null)}>
        <SheetContent className="sm:max-w-lg w-full flex flex-col p-0 gap-0">
          <div className="shrink-0 px-6 py-5 border-b">
            <div className="flex items-center gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border bg-indigo-500/10">
                <Layers className="size-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <SheetTitle className="text-lg font-semibold truncate">{viewBundle?.name ?? "Bundle"}</SheetTitle>
                  {viewBundle && <StatusBadge status={viewBundle.status === "active" ? "active" : "inactive"} />}
                </div>
                <SheetDescription className="text-sm text-muted-foreground">
                  {viewBundle?.code && <span className="font-mono">SKU: {viewBundle.code}</span>}
                </SheetDescription>
              </div>
            </div>
          </div>
          <ScrollArea className="flex-1 min-h-0">
            {viewBundle && (
              <div className="px-6 py-5 space-y-5">
                {/* Description */}
                {viewBundle.description && (
                  <p className="text-sm text-muted-foreground">{viewBundle.description}</p>
                )}

                <Separator />

                {/* Pricing */}
                <div className="space-y-2">
                  <h4 className="text-sm font-medium">Pricing</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Mode</span>
                      <p className="font-medium">{viewBundle.pricing_mode === "fixed_total" ? "Fixed Total Price" : "Components + Labor"}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Price (net)</span>
                      <p className="font-medium tabular-nums">
                        {viewBundle.computed_price != null ? formatPrice(viewBundle.computed_price, viewBundle.currency_code) : "—"}
                      </p>
                    </div>
                    {viewBundle.pricing_mode === "components_plus_labor" && (
                      <div>
                        <span className="text-muted-foreground">Labor / Markup</span>
                        <p className="font-medium tabular-nums">{formatPrice(viewBundle.labor_price, viewBundle.currency_code)}</p>
                      </div>
                    )}
                    {viewBundle.pricing_mode === "components_plus_labor" && viewBundle.tax_rate_name && (
                      <div>
                        <span className="text-muted-foreground">Labor Tax</span>
                        <p className="font-medium">{viewBundle.tax_rate_name} ({viewBundle.tax_rate}%)</p>
                      </div>
                    )}
                    {viewBundle.pricing_mode === "fixed_total" && viewBundle.tax_rate_name && (
                      <div>
                        <span className="text-muted-foreground">Tax</span>
                        <p className="font-medium">{viewBundle.tax_rate_name}</p>
                      </div>
                    )}
                    {/* Price incl. VAT */}
                    {viewBundle.computed_price != null && (
                      viewBundle.pricing_mode === "components_plus_labor" && (viewBundle.effective_tax_rate ?? 0) > 0 ? (
                        <div className="col-span-2 rounded-md bg-muted/40 px-3 py-2">
                          <span className="text-muted-foreground">Price (incl. VAT)</span>
                          <p className="font-semibold tabular-nums text-base">
                            {formatPrice(bundlePriceInclTax(viewBundle), viewBundle.currency_code)}
                          </p>
                        </div>
                      ) : viewBundle.pricing_mode === "fixed_total" && (viewBundle.tax_rate ?? 0) > 0 ? (
                        <div className="col-span-2 rounded-md bg-muted/40 px-3 py-2">
                          <span className="text-muted-foreground">Price (incl. VAT)</span>
                          <p className="font-semibold tabular-nums text-base">
                            {formatPrice(priceInclTax(viewBundle.computed_price, viewBundle.tax_rate), viewBundle.currency_code)}
                          </p>
                        </div>
                      ) : null
                    )}
                  </div>
                  {viewBundle.pricing_mode === "components_plus_labor" && (viewBundle.effective_tax_rate ?? 0) > 0 && (
                    <div className="rounded-md bg-muted/50 px-3 py-2 text-xs space-y-1">
                      <p className="text-muted-foreground">
                        <span className="font-medium text-foreground">Tax breakdown:</span> Components are taxed at their individual product tax rates. The bundle&apos;s tax rate ({viewBundle.tax_rate ?? 0}%) applies only to the labor portion.
                      </p>
                      <p className="tabular-nums">
                        Effective blended rate: <span className="font-semibold">{(viewBundle.effective_tax_rate ?? 0).toFixed(2)}%</span>
                      </p>
                    </div>
                  )}
                  {viewBundle.pricing_mode === "fixed_total" && viewBundle.computed_price != null && (viewBundle.components_sell_total ?? 0) > viewBundle.computed_price && (
                    <div className="flex items-start gap-2 p-2.5 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs">
                      <AlertCircle className="size-3.5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                      <div className="text-amber-900 dark:text-amber-100">
                        <p className="font-medium">Price below component value</p>
                        <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                          The fixed price ({formatPrice(viewBundle.computed_price, viewBundle.currency_code)}) is less than the component sell total ({formatPrice(viewBundle.components_sell_total ?? 0, viewBundle.currency_code)}). This will result in a loss.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                {/* Components */}
                <div className="space-y-3">
                  <h4 className="text-sm font-medium">Components ({viewBundle.components.length})</h4>
                  {viewBundle.components.length > 0 ? (
                    <div className="rounded-lg border divide-y">
                      {viewBundle.components.map((comp) => {
                        const compSubtotal = (comp.product_price || 0) * comp.quantity
                        const compTaxRate = comp.product_tax_rate || 0
                        const compTaxAmt = compSubtotal * (compTaxRate / 100)
                        return (
                          <div key={comp.product_id} className="flex items-center gap-3 px-3 py-2">
                            {comp.product_thumbnail_path ? (
                              <img src={comp.product_thumbnail_path} alt="" className="size-8 rounded object-cover border shrink-0" />
                            ) : (
                              <div className="size-8 rounded bg-muted flex items-center justify-center border shrink-0">
                                <Package className="size-3.5 text-muted-foreground" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium truncate">{comp.product_name}</div>
                              {comp.product_sku && <div className="text-[10px] text-muted-foreground font-mono">SKU: {comp.product_sku}</div>}
                            </div>
                            <div className="text-right shrink-0 space-y-0.5">
                              <div className="text-sm font-medium tabular-nums">×{comp.quantity}</div>
                              {viewBundle.pricing_mode === "fixed_total" ? (
                                <div className="text-[10px] text-muted-foreground">
                                  Included in bundle
                                </div>
                              ) : (
                                <>
                                  <div className="text-[10px] text-muted-foreground tabular-nums">
                                    {comp.product_price != null ? formatPrice(compSubtotal, viewBundle.currency_code) : "—"}
                                  </div>
                                  {compTaxRate > 0 && (
                                    <div className="text-[10px] text-muted-foreground tabular-nums">
                                      +{compTaxRate}% = {formatPrice(compSubtotal + compTaxAmt, viewBundle.currency_code)}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No components.</p>
                  )}
                </div>
              </div>
            )}
          </ScrollArea>
          <div className="shrink-0 flex items-center justify-between gap-2 px-6 py-4 border-t bg-background">
            {canManage && viewBundle && (
              <Button variant="outline" onClick={() => { setViewBundle(null); openEditSheet(viewBundle) }}>
                <Pencil className="size-4 mr-2" />
                Edit
              </Button>
            )}
            <div className="flex items-center gap-2 ml-auto">
              {viewBundle && (
                <Button variant="outline" onClick={() => { setViewBundle(null); router.push(`/products-management/bundles/${viewBundle.id}`) }}>
                  <Layers className="size-4 mr-2" />
                  Full Details
                </Button>
              )}
              <Button variant="outline" onClick={() => setViewBundle(null)}>Close</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
            <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
              <CircleAlertIcon className="text-destructive opacity-80" size={16} />
            </div>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Bundle</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to permanently delete &quot;{deleteTarget?.name}&quot;? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="px-4 bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Archive / Restore Confirmation */}
      <AlertDialog open={!!archiveTarget} onOpenChange={(open) => !open && setArchiveTarget(null)}>
        <AlertDialogContent>
          <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
            <div aria-hidden="true" className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full border",
              archiveTarget?.status === "active"
                ? "border-amber-500/20 bg-amber-500/10"
                : "border-emerald-500/20 bg-emerald-500/10"
            )}>
              {archiveTarget?.status === "active"
                ? <Archive className="text-amber-600 opacity-80" size={16} />
                : <ArchiveRestore className="text-emerald-600 opacity-80" size={16} />
              }
            </div>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {archiveTarget?.status === "active" ? "Archive Bundle" : "Restore Bundle"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {archiveTarget?.status === "active"
                  ? <>Are you sure you want to archive &quot;{archiveTarget?.name}&quot;? Archived bundles won&apos;t appear in product picker or invoices.</>
                  : <>Are you sure you want to restore &quot;{archiveTarget?.name}&quot;? It will become active and available for invoices again.</>
                }
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleToggleArchive}
              className={cn("px-4", archiveTarget?.status === "active"
                ? "bg-amber-600 hover:bg-amber-700"
                : "bg-emerald-600 hover:bg-emerald-700"
              )}
            >
              {archiveTarget?.status === "active" ? "Archive" : "Restore"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
