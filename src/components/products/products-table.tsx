"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useMemo, useRef, useState, useCallback } from "react"

import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table"

declare module "@tanstack/react-table" {
  interface ColumnMeta<TData, TValue> {
    headerClassName?: string
    cellClassName?: string
  }
}
import {
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  CircleXIcon,
  Columns3Icon,
  EllipsisIcon,
  EyeIcon,
  ListFilterIcon,
  Package,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  TrashIcon,
  Box,
  Wrench,
  FileDown,
  Receipt,
  CheckCircle2Icon,
  XCircleIcon,
  ArchiveXIcon,
  ImageIcon,
  ImagePlus,
  CopyIcon,
  StickyNote,
  MapPin,
  Bell,
  PackageCheck,
  PackageX,
  PackageMinus,
  SlidersHorizontal,
  Activity,
  ExternalLink,
  FileText,
} from "lucide-react"
import { toast } from "sonner"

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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination"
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
import { cn } from "@/lib/utils"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { ProductEditDrawer } from "./product-edit-drawer"
import { ProductAddDrawer } from "./product-add-drawer"
import { ProductViewDrawer } from "./product-view-drawer"
import { ProductImageManagerDialog } from "./product-image-manager-dialog"
import { ProductNotesDialog } from "./product-notes-dialog"
import { DuplicateProductDialog } from "./duplicate-product-dialog"
import { ToggleProductDialog } from "./toggle-product-dialog"
import { DeleteProductDialog } from "./delete-product-dialog"
import { BulkToggleProductsDialog } from "./bulk-toggle-products-dialog"
import { StockHistoryDrawer } from "./stock-history-drawer"
import { ProductPurchaseHistoryDrawer } from "./product-purchase-history-drawer"
import { ProductTypeBadge } from "@/components/ui/product-type-badge"
import { ProductCategoryBadge } from "@/components/ui/product-category-badge"
import { StockBadge } from "@/components/ui/stock-badge"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  ProductAdvancedFiltersSheet,
  type ProductAdvancedFilters,
  isEmptyProductFilters,
  countActiveProductFilters,
  getProductFilterChips,
} from "@/components/ui/product-advanced-filters-sheet"

type Product = {
  id: string
  business_id: string
  type: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  name: string
  description: string | null
  sku: string | null
  category_id: string | null
  unit_id: string | null
  default_unit_price: number
  currency_code: string
  cost_price: number | null
  tax_rate_id: string | null
  track_inventory: number
  stock_on_hand: number
  file_path: string | null
  image_path: string | null
  thumbnail_path?: string | null
  is_active: number
  is_bundle?: number
  low_stock_threshold?: number | null
  low_stock_enabled?: number
  reorder_quantity?: number | null
  created_at: string
  updated_at: string
  category_name?: string | null
  parent_category_name?: string | null
  unit_name?: string | null
  unit_abbreviation?: string | null
  tax_rate_name?: string | null
  tax_rate?: number | null
}

type TableProduct = {
  id: string
  type: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  name: string
  description: string | null
  sku: string | null
  category_name: string | null
  parent_category_name: string | null
  unit_abbreviation: string | null
  default_unit_price: number
  currency_code: string
  tax_rate: number | null
  track_inventory: boolean
  stock_on_hand: number
  image_path: string | null
  thumbnail_path: string | null
  is_active: boolean
  location_names: string[]
  low_stock_threshold: number | null
  low_stock_enabled: boolean
  reorder_quantity: number | null
}

type Subcategory = {
  id: string
  name: string
  parent_id: string | null
  is_active: number
}

type ProductsTableProps = {
  products: Product[]
  userRole: string
  showTypeFilter?: boolean
  subcategories?: Subcategory[]
  currentCategoryId?: string | null
  onRefresh?: () => void
}

const multiColumnFilterFn: FilterFn<TableProduct> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.sku || ""} ${row.original.description || ""}`.toLowerCase()
  const query = (filterValue ?? "").toLowerCase().trim()
  return content.includes(query)
}

const getTypeIcon = (type: string) => {
  switch (type) {
    case 'product': return <Box className="h-4 w-4" />
    case 'service': return <Wrench className="h-4 w-4" />
    case 'digital': return <FileDown className="h-4 w-4" />
    case 'fee': return <Receipt className="h-4 w-4" />
    default: return <Package className="h-4 w-4" />
  }
}

const getTypeLabel = (type: string) => {
  switch (type) {
    case 'product': return 'Product'
    case 'service': return 'Service'
    case 'digital': return 'Digital'
    case 'fee': return 'Fee'
    default: return type
  }
}

const getTypeBadgeColor = (type: string) => {
  switch (type) {
    case 'physical':
    case 'product': return 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
    case 'service': return 'bg-purple-500/10 text-purple-600 dark:text-purple-400'
    case 'digital': return 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400'
    case 'fee': return 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
    default: return 'bg-muted text-muted-foreground'
  }
}

export function ProductsTable({
  products,
  userRole,
  showTypeFilter = true,
  subcategories = [],
  currentCategoryId,
  onRefresh,
}: ProductsTableProps) {
  const id = useId()
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)

  // Fetch storage location balances for all products
  const [productLocations, setProductLocations] = useState<Record<string, string[]>>({})
  useEffect(() => {
    const fetchLocations = async () => {
      try {
        const res = await fetch("/api/inventory-stock")
        if (res.ok) {
          const data = await res.json()
          const balances = data.balances || []
          const map: Record<string, string[]> = {}
          for (const b of balances) {
            if (b.quantity > 0) {
              if (!map[b.product_id]) map[b.product_id] = []
              const name = b.location_name || "Unknown"
              if (!map[b.product_id].includes(name)) map[b.product_id].push(name)
            }
          }
          setProductLocations(map)
        }
      } catch { /* ignore */ }
    }
    fetchLocations()
  }, [products])

  const mappedProducts = useMemo<TableProduct[]>(
    () =>
      products.map((product) => ({
        id: product.id,
        type: product.type,
        name: product.name,
        description: product.description,
        sku: product.sku,
        category_name: product.category_name || null,
        parent_category_name: product.parent_category_name || null,
        unit_abbreviation: product.unit_abbreviation || null,
        default_unit_price: product.default_unit_price,
        currency_code: product.currency_code,
        tax_rate: product.tax_rate ?? null,
        track_inventory: product.track_inventory === 1,
        stock_on_hand: product.stock_on_hand,
        image_path: product.image_path || null,
        thumbnail_path: product.thumbnail_path || null,
        is_active: product.is_active === 1,
        location_names: productLocations[product.id] || [],
        low_stock_threshold: product.low_stock_threshold ?? null,
        low_stock_enabled: product.low_stock_enabled === 1,
        reorder_quantity: product.reorder_quantity ?? null,
      })),
    [products, productLocations],
  )

  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_products", defaultPageSize: 10 })

  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })
  const [stockFilter, setStockFilter] = useState<string>("all")

  // Advanced filters
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState<ProductAdvancedFilters>({})
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [currencies, setCurrencies] = useState<{ code: string; name: string; symbol: string }[]>([])

  useEffect(() => {
    fetch("/api/product-categories")
      .then(res => res.ok ? res.json() : { categories: [] })
      .then(data => setCategories(data.categories || []))
      .catch(() => {})
    fetch("/api/currencies")
      .then(res => res.ok ? res.json() : [])
      .then(data => setCurrencies(Array.isArray(data) ? data : (data.currencies || [])))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (prefs.loaded) {
      setPagination(prev => ({ ...prev, pageSize: prefs.pageSize }))
      setColumnVisibility(prefs.columnVisibility)
    }
  }, [prefs.loaded, prefs.pageSize, prefs.columnVisibility])
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false)
  const [bulkToggleDialogOpen, setBulkToggleDialogOpen] = useState(false)
  const [bulkToggleAction, setBulkToggleAction] = useState<"activate" | "deactivate">("activate")

  const canManageProducts = userRole === "owner" || userRole === "admin"

  const handleSuccess = useCallback(() => {
    if (onRefresh) {
      onRefresh()
    } else {
      router.refresh()
    }
  }, [onRefresh, router])

  const columns = useMemo<ColumnDef<TableProduct>[]>(
    () => [
      {
        id: "select",
        enableHiding: false,
        enableSorting: false,
        size: 38,
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all"
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && table.getRowModel().rows.length > 0)
            }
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
        header: "Name",
        cell: ({ row }) => {
          const name = row.getValue("name") as string
          const sku = row.original.sku
          const type = row.original.type
          const isActive = row.original.is_active
          const imagePath = row.original.image_path
          const thumbnailPath = row.original.thumbnail_path
          // Use gallery thumbnail_path first, then fallback to legacy image_path
          const displayImage = thumbnailPath || imagePath
          
          return (
            <div className="flex items-center gap-3">
              {displayImage ? (
                <div className="size-10 rounded-lg overflow-hidden border bg-muted flex-shrink-0">
                  <img
                    src={displayImage}
                    alt={name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      // Fallback to original image if thumbnail doesn't exist
                      const target = e.target as HTMLImageElement
                      if (imagePath && target.src !== imagePath) {
                        target.src = imagePath
                      }
                    }}
                  />
                </div>
              ) : (
                <div className={cn(
                  "flex size-10 items-center justify-center rounded-lg flex-shrink-0",
                  getTypeBadgeColor(type)
                )}>
                  {getTypeIcon(type)}
                </div>
              )}
              <div>
                <span className={cn("font-medium", !isActive && "text-muted-foreground line-through")}>{name}</span>
                {sku && (
                  <div className="text-xs text-muted-foreground font-mono">SKU: {sku}</div>
                )}
              </div>
            </div>
          )
        },
        filterFn: multiColumnFilterFn,
        enableHiding: false,
        size: 300,
      },
      {
        accessorKey: "type",
        header: "Type",
        size: 110,
        filterFn: (row, _columnId, filterValue) => {
          if (!filterValue || filterValue === "all") return true
          return row.getValue("type") === filterValue
        },
        cell: ({ row }) => {
          const type = row.getValue("type") as "physical" | "product" | "service" | "digital" | "fee"
          return <ProductTypeBadge type={type} />
        },
      },
      {
        accessorKey: "category_name",
        header: "Category",
        size: 160,
        cell: ({ row }) => {
          const category = row.getValue("category_name") as string | null
          const parentCategory = row.original.parent_category_name
          return (
            <ProductCategoryBadge 
              categoryName={category} 
              parentCategoryName={parentCategory}
            />
          )
        },
      },
      {
        accessorKey: "default_unit_price",
        header: () => <div className="text-right">Price</div>,
        size: 120,
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right",
        },
        cell: ({ row }) => {
          const price = row.getValue("default_unit_price") as number
          const currency = row.original.currency_code
          const unit = row.original.unit_abbreviation
          return (
            <div className="text-right">
              <div className="font-medium">
                {new Intl.NumberFormat('en-US', {
                  style: 'currency',
                  currency: currency,
                }).format(price)}
              </div>
              {unit && (
                <div className="text-xs text-muted-foreground">per {unit}</div>
              )}
            </div>
          )
        },
      },
      {
        id: "location",
        header: "Location",
        size: 140,
        cell: ({ row }) => {
          const locs = row.original.location_names
          if (!row.original.track_inventory || locs.length === 0) {
            return <span className="text-muted-foreground text-xs">—</span>
          }
          if (locs.length === 1) {
            return (
              <div className="flex items-center gap-1.5 text-xs">
                <MapPin className="size-3 text-muted-foreground shrink-0" />
                <span className="truncate">{locs[0]}</span>
              </div>
            )
          }
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-1.5 text-xs cursor-default">
                  <MapPin className="size-3 text-muted-foreground shrink-0" />
                  <span className="truncate">{locs[0]}</span>
                  <Badge variant="outline" className="h-4 px-1 text-[10px] shrink-0">+{locs.length - 1}</Badge>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-60">
                <div className="space-y-0.5">
                  {locs.map((l, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <MapPin className="size-2.5 shrink-0" />
                      <span>{l}</span>
                    </div>
                  ))}
                </div>
              </TooltipContent>
            </Tooltip>
          )
        },
      },
      {
        accessorKey: "stock_on_hand",
        header: "Stock",
        size: 80,
        cell: ({ row }) => {
          const trackInventory = row.original.track_inventory
          const stock = row.getValue("stock_on_hand") as number
          return (
            <StockBadge 
              trackInventory={trackInventory} 
              stockOnHand={stock}
              lowStockThreshold={row.original.low_stock_threshold}
              lowStockEnabled={row.original.low_stock_enabled}
            />
          )
        },
      },
      {
        id: "status",
        header: "Status",
        size: 90,
        cell: ({ row }) => {
          const isActive = row.original.is_active
          return <StatusBadge status={isActive ? "active" : "inactive"} />
        },
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        size: 60,
        cell: ({ row }) => (
          <RowActions
            row={row}
            products={products}
            canManageProducts={canManageProducts}
            onRefresh={onRefresh}
          />
        ),
      },
    ],
    [products, canManageProducts, onRefresh],
  )

  const tableData = useMemo(() => {
    let result = mappedProducts
    // Stock filter
    if (stockFilter === "in_stock") {
      result = result.filter(p => !p.track_inventory || p.stock_on_hand > 0)
    } else if (stockFilter === "low_stock") {
      result = result.filter(p =>
        p.track_inventory &&
        p.low_stock_enabled &&
        p.low_stock_threshold != null &&
        p.stock_on_hand <= p.low_stock_threshold
      )
    } else if (stockFilter === "out_of_stock") {
      result = result.filter(p => p.track_inventory && p.stock_on_hand <= 0)
    }
    // Advanced filters
    if (advancedFilters.status) {
      result = result.filter(p => (p.is_active ? "active" : "inactive") === advancedFilters.status)
    }
    if (advancedFilters.type) {
      result = result.filter(p => p.type === advancedFilters.type)
    }
    if (advancedFilters.categoryId) {
      result = result.filter(p => p.category_name != null)
    }
    if (advancedFilters.currencyCode) {
      result = result.filter(p => p.currency_code === advancedFilters.currencyCode)
    }
    if (advancedFilters.priceMin) {
      const min = parseFloat(advancedFilters.priceMin)
      if (!isNaN(min)) result = result.filter(p => p.default_unit_price >= min)
    }
    if (advancedFilters.priceMax) {
      const max = parseFloat(advancedFilters.priceMax)
      if (!isNaN(max)) result = result.filter(p => p.default_unit_price <= max)
    }
    if (advancedFilters.hasSku === "yes") {
      result = result.filter(p => p.sku && p.sku.trim().length > 0)
    } else if (advancedFilters.hasSku === "no") {
      result = result.filter(p => !p.sku || p.sku.trim().length === 0)
    }
    if (advancedFilters.hasTaxRate === "yes") {
      result = result.filter(p => p.tax_rate != null && p.tax_rate > 0)
    } else if (advancedFilters.hasTaxRate === "no") {
      result = result.filter(p => p.tax_rate == null || p.tax_rate === 0)
    }
    return result
  }, [mappedProducts, stockFilter, advancedFilters])

  const lowStockCount = useMemo(() =>
    mappedProducts.filter(p =>
      p.track_inventory &&
      p.low_stock_enabled &&
      p.low_stock_threshold != null &&
      p.stock_on_hand <= p.low_stock_threshold
    ).length,
    [mappedProducts]
  )

  const table = useReactTable({
    data: tableData,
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
  const hasActiveFilters = columnFilters.length > 0 || stockFilter !== "all" || !isEmptyProductFilters(advancedFilters)
  const advancedFilterCount = countActiveProductFilters(advancedFilters)
  const advancedChips = getProductFilterChips(advancedFilters, { categories, currencies })

  const handleClearFilters = () => {
    setColumnFilters([])
    setStockFilter("all")
    setAdvancedFilters({})
    table.getColumn("name")?.setFilterValue("")
    table.getColumn("type")?.setFilterValue("")
    if (inputRef.current) {
      inputRef.current.value = ""
      inputRef.current.focus()
    }
  }

  const handleRemoveAdvancedChip = (key: keyof ProductAdvancedFilters) => {
    const paired: Record<string, (keyof ProductAdvancedFilters)[]> = {
      priceMin: ["priceMin", "priceMax"],
    }
    const keysToRemove = paired[key] || [key]
    const next = { ...advancedFilters }
    for (const k of keysToRemove) delete next[k]
    setAdvancedFilters(next)
  }

  const handleClearSelection = () => {
    table.resetRowSelection()
  }

  const deleteableRows = table.getSelectedRowModel().rows

  const handleDeleteRows = async () => {
    if (deleteableRows.length === 0) return

    let deleted = 0
    for (const row of deleteableRows) {
      try {
        const res = await fetch(`/api/products/${row.original.id}`, { method: "DELETE" })
        if (res.ok) deleted++
      } catch (error) {
        console.error("Failed to delete product:", error)
      }
    }
    if (deleted > 0) toast.success(`${deleted} product${deleted > 1 ? "s" : ""} deleted`)
    table.resetRowSelection()
    onRefresh?.()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Input
              ref={inputRef}
              value={searchValue}
              onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)}
              placeholder="Filter by name or SKU..."
              className={cn(
                "peer min-w-60 ps-9",
                Boolean(table.getColumn("name")?.getFilterValue()) && "pe-9",
              )}
            />
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50">
              <ListFilterIcon aria-hidden="true" size={16} />
            </div>
            {Boolean(table.getColumn("name")?.getFilterValue()) && (
              <button
                aria-label="Clear filter"
                className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  table.getColumn("name")?.setFilterValue("")
                  if (inputRef.current) {
                    inputRef.current.focus()
                  }
                }}
                type="button"
              >
                <CircleXIcon aria-hidden="true" size={16} />
              </button>
            )}
          </div>

          {showTypeFilter && (
            <Select
              value={(table.getColumn("type")?.getFilterValue() as string) ?? "all"}
              onValueChange={(value) => table.getColumn("type")?.setFilterValue(value === "all" ? "" : value)}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="physical">Physical</SelectItem>
                <SelectItem value="service">Services</SelectItem>
                <SelectItem value="digital">Digital</SelectItem>
                <SelectItem value="fee">Fees</SelectItem>
              </SelectContent>
            </Select>
          )}

          {/* Subcategory filter when viewing a parent category */}
          {currentCategoryId && subcategories.length > 0 && (
            <Select
              value={(table.getColumn("category_name")?.getFilterValue() as string) ?? "all"}
              onValueChange={(value) => table.getColumn("category_name")?.setFilterValue(value === "all" ? "" : value)}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Subcategory" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subcategories</SelectItem>
                {subcategories.map((sub) => (
                  <SelectItem key={sub.id} value={sub.name}>{sub.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={stockFilter} onValueChange={setStockFilter}>
            <SelectTrigger className={cn(
              "w-[170px]",
              stockFilter !== "all" && "border-primary/50 bg-primary/5"
            )}>
              <SelectValue placeholder="Stock Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stock</SelectItem>
              <SelectItem value="in_stock">
                <span className="flex items-center gap-2">
                  <PackageCheck className="size-3.5 text-green-600" />
                  In Stock
                </span>
              </SelectItem>
              <SelectItem value="low_stock">
                <span className="flex items-center gap-2">
                  <PackageMinus className="size-3.5 text-amber-600" />
                  Low Stock
                  {lowStockCount > 0 && (
                    <Badge variant="secondary" className="ml-1 min-w-5 px-1 h-4 text-[10px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                      {lowStockCount}
                    </Badge>
                  )}
                </span>
              </SelectItem>
              <SelectItem value="out_of_stock">
                <span className="flex items-center gap-2">
                  <PackageX className="size-3.5 text-red-600" />
                  Out of Stock
                </span>
              </SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setAdvancedFiltersOpen(true)}
            className={cn(advancedFilterCount > 0 && "border-primary/50 bg-primary/5")}
          >
            <SlidersHorizontal aria-hidden="true" className="-ms-1 opacity-60" size={16} />
            Advanced
            {advancedFilterCount > 0 && (
              <Badge className="ml-1 min-w-5 px-1 h-5 bg-primary text-primary-foreground">
                {advancedFilterCount}
              </Badge>
            )}
          </Button>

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

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Columns3Icon
                  aria-hidden="true"
                  className="-ms-1 opacity-60"
                  size={16}
                />
                View
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <Label className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Toggle columns</Label>
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => {
                  return (
                    <DropdownMenuCheckboxItem
                      checked={column.getIsVisible()}
                      className="capitalize"
                      key={column.id}
                      onCheckedChange={(value) => column.toggleVisibility(!!value)}
                      onSelect={(event) => event.preventDefault()}
                    >
                      {column.id}
                    </DropdownMenuCheckboxItem>
                  )
                })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex items-center gap-3">
          {table.getSelectedRowModel().rows.length > 0 && canManageProducts && (
            <>
              {/* Show Activate if all selected are inactive, otherwise show Deactivate */}
              {table.getSelectedRowModel().rows.every(r => !r.original.is_active) ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setBulkToggleAction("activate")
                    setBulkToggleDialogOpen(true)
                  }}
                  className="text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-950"
                >
                  <CheckCircle2Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                  Activate
                  <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                    {table.getSelectedRowModel().rows.length}
                  </span>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setBulkToggleAction("deactivate")
                    setBulkToggleDialogOpen(true)
                  }}
                  className="text-orange-600 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-950"
                >
                  <XCircleIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                  Deactivate
                  <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                    {table.getSelectedRowModel().rows.filter(r => r.original.is_active).length}
                  </span>
                </Button>
              )}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline">
                    <TrashIcon
                      aria-hidden="true"
                      className="-ms-1 opacity-60"
                      size={16}
                    />
                    Delete
                    <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                      {deleteableRows.length}
                    </span>
                  </Button>
                </AlertDialogTrigger>
              <AlertDialogContent>
                <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                  <div
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10"
                  >
                    <CircleAlertIcon className="text-destructive opacity-80" size={16} />
                  </div>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Are you absolutely sure?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete{" "}
                      {deleteableRows.length}{" "}
                      {deleteableRows.length === 1 ? "product" : "products"}.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteRows} className="px-4 bg-destructive hover:bg-destructive/90">
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            </>
          )}
        </div>
      </div>

      {/* Advanced filter chips */}
      {advancedChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {advancedChips.map(chip => (
            <Badge key={chip.key} variant="secondary" className="gap-1 pr-1">
              {chip.label}
              <button
                type="button"
                onClick={() => handleRemoveAdvancedChip(chip.key)}
                className="ml-0.5 rounded-full hover:bg-black/10 p-0.5"
              >
                <CircleXIcon className="size-3" />
              </button>
            </Badge>
          ))}
          <button
            type="button"
            onClick={() => setAdvancedFilters({})}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Clear all
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-md border bg-background">
        <Table className="table-fixed">
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow className="hover:bg-transparent" key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead
                      className={cn("h-11", header.column.columnDef.meta?.headerClassName)}
                      key={header.id}
                      style={{ width: `${header.getSize()}px` }}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <div
                          className={cn(
                            "flex h-full cursor-pointer select-none items-center gap-2",
                            header.column.columnDef.meta?.headerClassName === "text-right" 
                              ? "justify-end" 
                              : "justify-between"
                          )}
                          onClick={header.column.getToggleSortingHandler()}
                          onKeyDown={(e) => {
                            if (
                              header.column.getCanSort() &&
                              (e.key === "Enter" || e.key === " ")
                            ) {
                              e.preventDefault()
                              header.column.getToggleSortingHandler()?.(e)
                            }
                          }}
                          tabIndex={header.column.getCanSort() ? 0 : undefined}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          {{
                            asc: (
                              <ChevronUpIcon
                                aria-hidden="true"
                                className="shrink-0 opacity-60"
                                size={16}
                              />
                            ),
                            desc: (
                              <ChevronDownIcon
                                aria-hidden="true"
                                className="shrink-0 opacity-60"
                                size={16}
                              />
                            ),
                          }[header.column.getIsSorted() as string] ?? null}
                        </div>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  data-state={row.getIsSelected() && "selected"}
                  key={row.id}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell 
                      className={cn(
                        "last:py-0",
                        cell.column.columnDef.meta?.cellClassName
                      )} 
                      key={cell.id}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  className="h-48 text-center"
                  colSpan={columns.length}
                >
                  {searchValue ? (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full bg-muted">
                        <Package className="size-8 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">No products match your search</p>
                        <p className="text-sm text-muted-foreground">Try adjusting your search terms.</p>
                      </div>
                      <Button variant="outline" onClick={() => table.getColumn("name")?.setFilterValue("")}>
                        Clear Search
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                        <Package className="size-8 text-muted-foreground/50" />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-lg font-semibold text-foreground">No products found</h3>
                        <p className="text-sm text-muted-foreground max-w-sm">
                          Get started by adding your first product, service, or fee.
                        </p>
                      </div>
                      {canManageProducts && (
                        <Button onClick={() => setIsAddDrawerOpen(true)} className="mt-2">
                          <PlusIcon className="mr-2 h-4 w-4" />
                          Add Product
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

      <div className="flex items-center justify-between gap-8">
        <div className="flex items-center gap-3">
          <Label className="max-sm:sr-only" htmlFor={id}>
            Rows per page
          </Label>
          <Select
            onValueChange={(value) => {
              table.setPageSize(Number(value))
            }}
            value={table.getState().pagination.pageSize.toString()}
          >
            <SelectTrigger className="w-fit whitespace-nowrap" id={id}>
              <SelectValue placeholder="Select number of results" />
            </SelectTrigger>
            <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
              {[5, 10, 25, 50].map((pageSize) => (
                <SelectItem key={pageSize} value={pageSize.toString()}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
          <p
            aria-live="polite"
            className="whitespace-nowrap text-muted-foreground text-sm"
          >
            <span className="text-foreground">
              {table.getState().pagination.pageIndex *
                table.getState().pagination.pageSize +
                1}
              -
              {Math.min(
                Math.max(
                  table.getState().pagination.pageIndex *
                    table.getState().pagination.pageSize +
                    table.getState().pagination.pageSize,
                  0,
                ),
                table.getRowCount(),
              )}
            </span>{" "}
            of{" "}
            <span className="text-foreground">
              {table.getRowCount().toString()}
            </span>
          </p>
        </div>

        <div>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <Button
                  aria-label="Go to first page"
                  className="disabled:pointer-events-none disabled:opacity-50"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.firstPage()}
                  size="icon"
                  variant="outline"
                >
                  <ChevronFirstIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button
                  aria-label="Go to previous page"
                  className="disabled:pointer-events-none disabled:opacity-50"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.previousPage()}
                  size="icon"
                  variant="outline"
                >
                  <ChevronLeftIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button
                  aria-label="Go to next page"
                  className="disabled:pointer-events-none disabled:opacity-50"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.nextPage()}
                  size="icon"
                  variant="outline"
                >
                  <ChevronRightIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button
                  aria-label="Go to last page"
                  className="disabled:pointer-events-none disabled:opacity-50"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.lastPage()}
                  size="icon"
                  variant="outline"
                >
                  <ChevronLastIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>

      {canManageProducts && (
        <ProductAddDrawer
          open={isAddDrawerOpen}
          onOpenChange={setIsAddDrawerOpen}
          onSuccess={handleSuccess}
        />
      )}

      <BulkToggleProductsDialog
        open={bulkToggleDialogOpen}
        onOpenChange={setBulkToggleDialogOpen}
        productIds={table.getSelectedRowModel().rows.map(row => row.original.id)}
        action={bulkToggleAction}
        onSuccess={() => {
          setRowSelection({})
          handleSuccess()
        }}
      />

      <ProductAdvancedFiltersSheet
        open={advancedFiltersOpen}
        onOpenChange={setAdvancedFiltersOpen}
        filters={advancedFilters}
        onApply={setAdvancedFilters}
        categories={categories}
        currencies={currencies}
      />
    </div>
  )
}

function RowActions({
  row,
  products,
  canManageProducts,
  onRefresh,
}: {
  row: Row<TableProduct>
  products: Product[]
  canManageProducts: boolean
  onRefresh?: () => void
}) {
  const product = products.find((p) => p.id === row.original.id)

  const [isViewDrawerOpen, setIsViewDrawerOpen] = useState(false)
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false)
  const [isImageManagerOpen, setIsImageManagerOpen] = useState(false)
  const [isNotesDialogOpen, setIsNotesDialogOpen] = useState(false)
  const [isDuplicateDialogOpen, setIsDuplicateDialogOpen] = useState(false)
  const [isToggleDialogOpen, setIsToggleDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isStockHistoryOpen, setIsStockHistoryOpen] = useState(false)
  const [isPurchaseHistoryOpen, setIsPurchaseHistoryOpen] = useState(false)

  const handleSuccess = () => {
    onRefresh?.()
  }

  const handleViewToEdit = () => {
    setIsViewDrawerOpen(false)
    setIsEditDrawerOpen(true)
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <div className="flex justify-end">
            <Button aria-label="Row actions" variant="ghost" size="icon">
              <EllipsisIcon className="h-4 w-4" />
            </Button>
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setIsViewDrawerOpen(true)}>
              <EyeIcon className="mr-2 h-4 w-4" />
              View details
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/products/${row.original.id}`}>
                <ExternalLink className="mr-2 h-4 w-4" />
                Open product page
              </Link>
            </DropdownMenuItem>
            {!!row.original.track_inventory && (
              <DropdownMenuItem onClick={() => setIsStockHistoryOpen(true)}>
                <Activity className="mr-2 h-4 w-4" />
                View stock history
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setIsPurchaseHistoryOpen(true)}>
              <FileText className="mr-2 h-4 w-4" />
              Purchase history
            </DropdownMenuItem>
          </DropdownMenuGroup>
          
          {canManageProducts && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setIsEditDrawerOpen(true)}>
                  <PencilIcon className="mr-2 h-4 w-4" />
                  Edit product
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsImageManagerOpen(true)}>
                  <ImageIcon className="mr-2 h-4 w-4" />
                  Manage images
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsNotesDialogOpen(true)}>
                  <StickyNote className="mr-2 h-4 w-4" />
                  Internal notes
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsDuplicateDialogOpen(true)}>
                  <CopyIcon className="mr-2 h-4 w-4" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsToggleDialogOpen(true)}>
                  {row.original.is_active ? (
                    <>
                      <CircleXIcon className="mr-2 h-4 w-4" />
                      Deactivate
                    </>
                  ) : (
                    <>
                      <EyeIcon className="mr-2 h-4 w-4" />
                      Activate
                    </>
                  )}
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setIsDeleteDialogOpen(true)}
              >
                <TrashIcon className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ProductViewDrawer
        open={isViewDrawerOpen}
        onOpenChange={setIsViewDrawerOpen}
        product={product || null}
        onEdit={canManageProducts ? handleViewToEdit : undefined}
        onManageImages={canManageProducts ? () => setIsImageManagerOpen(true) : undefined}
      />

      <ProductEditDrawer
        open={isEditDrawerOpen}
        onOpenChange={setIsEditDrawerOpen}
        product={product || null}
        onSuccess={handleSuccess}
      />

      <ProductImageManagerDialog
        open={isImageManagerOpen}
        onOpenChange={setIsImageManagerOpen}
        productId={row.original.id}
        productName={row.original.name}
        onSuccess={handleSuccess}
      />

      <DuplicateProductDialog
        open={isDuplicateDialogOpen}
        onOpenChange={setIsDuplicateDialogOpen}
        product={product || null}
        onSuccess={handleSuccess}
        redirectToNew={false}
      />

      <ToggleProductDialog
        open={isToggleDialogOpen}
        onOpenChange={setIsToggleDialogOpen}
        product={product ? { id: product.id, name: product.name, is_active: product.is_active } : null}
        onSuccess={handleSuccess}
      />

      <DeleteProductDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        product={product ? { id: product.id, name: product.name } : null}
        onSuccess={handleSuccess}
      />

      <ProductNotesDialog
        open={isNotesDialogOpen}
        onOpenChange={setIsNotesDialogOpen}
        product={product ? { id: product.id, name: product.name } : null}
        canManage={canManageProducts}
      />

      <StockHistoryDrawer
        open={isStockHistoryOpen}
        onOpenChange={setIsStockHistoryOpen}
        productId={row.original.id}
        productName={row.original.name}
      />

      <ProductPurchaseHistoryDrawer
        open={isPurchaseHistoryOpen}
        onOpenChange={setIsPurchaseHistoryOpen}
        productId={row.original.id}
        productName={row.original.name}
      />
    </>
  )
}
