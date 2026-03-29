"use client"

import React, { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  Package,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  MoreHorizontal,
  Eye,
  ShoppingCart,
  Wrench,
  Download,
  Receipt,
  Layers,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { StatusBadge } from "@/components/ui/status-badge"
import { StockBadge } from "@/components/ui/stock-badge"
import { ProductTypeBadge } from "@/components/ui/product-type-badge"
import { ProductCategoryBadge } from "@/components/ui/product-category-badge"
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
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { cn } from "@/lib/utils"

const getTypeIconConfig = (type: string) => {
  switch (type) {
    case 'physical':
    case 'product':
      return { icon: Package, bg: 'bg-blue-500/10', text: 'text-blue-600 dark:text-blue-400' }
    case 'service':
      return { icon: Wrench, bg: 'bg-purple-500/10', text: 'text-purple-600 dark:text-purple-400' }
    case 'digital':
      return { icon: Download, bg: 'bg-cyan-500/10', text: 'text-cyan-600 dark:text-cyan-400' }
    case 'fee':
      return { icon: Receipt, bg: 'bg-amber-500/10', text: 'text-amber-600 dark:text-amber-400' }
    default:
      return { icon: Package, bg: 'bg-muted', text: 'text-muted-foreground' }
  }
}

interface Bundle {
  id: string
  name: string
  code?: string | null
  description?: string | null
  pricing_mode: 'fixed_total' | 'components_plus_labor'
  computed_price: number | null
  currency_code: string
  status: 'active' | 'archived'
  components: any[]
  tax_rate?: number | null
  tax_rate_name?: string | null
  effective_tax_rate?: number | null
  created_at?: string
}

type ProductOrBundle = (Product & { itemType: 'product' }) | (Bundle & { itemType: 'bundle' })

interface Product {
  id: string
  name: string
  description?: string | null
  default_unit_price: number
  currency_code: string
  type: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  thumbnail_path?: string | null
  image_path?: string | null
  stock_on_hand?: number | null
  category_name?: string | null
  category_id?: string | null
  sku?: string | null
  unit_name?: string | null
  is_active?: number
  status?: "active" | "inactive" | "archived"
  created_at?: string
  tax_rate?: number | null
  track_inventory?: boolean | number
  low_stock_threshold?: number | null
  low_stock_enabled?: number
  reorder_quantity?: number | null
}

interface ProductsTableViewProps {
  products: ProductOrBundle[]
  onRefresh?: () => void
  pageSize?: number
  selectedIds?: Set<string>
  onSelectionChange?: (ids: Set<string>) => void
}

type SortField = "name" | "price" | "type" | "category" | "stock"
type SortDir = "asc" | "desc"

const PAGE_SIZE = 20

const formatPrice = (price: number, currency: string) => {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(price)
  } catch {
    return `${currency} ${price.toFixed(2)}`
  }
}

export function ProductsTableView({ products, pageSize = PAGE_SIZE, selectedIds, onSelectionChange }: ProductsTableViewProps) {
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<SortField>("name")
  const [sortDir, setSortDir] = useState<SortDir>("asc")
  const [internalSelected, setInternalSelected] = useState<Set<string>>(new Set())

  const selected = selectedIds ?? internalSelected
  const setSelected = onSelectionChange ?? setInternalSelected

  React.useEffect(() => { setPage(1) }, [products])

  const sorted = useMemo(() => {
    return [...products].sort((a, b) => {
      let cmp = 0
      switch (sortField) {
        case "name": 
          cmp = (a.name || "").localeCompare(b.name || "")
          break
        case "price": 
          const priceA = a.itemType === 'bundle' ? (a.computed_price ?? 0) : a.default_unit_price
          const priceB = b.itemType === 'bundle' ? (b.computed_price ?? 0) : b.default_unit_price
          cmp = priceA - priceB
          break
        case "type": 
          const typeA = a.itemType === 'bundle' ? 'bundle' : a.type
          const typeB = b.itemType === 'bundle' ? 'bundle' : b.type
          cmp = (typeA || "").localeCompare(typeB || "")
          break
        case "category": 
          const catA = a.itemType === 'product' ? (a.category_name || "") : ""
          const catB = b.itemType === 'product' ? (b.category_name || "") : ""
          cmp = catA.localeCompare(catB)
          break
        case "stock": 
          const stockA = a.itemType === 'product' ? (a.stock_on_hand ?? 0) : 0
          const stockB = b.itemType === 'product' ? (b.stock_on_hand ?? 0) : 0
          cmp = stockA - stockB
          break
      }
      return sortDir === "asc" ? cmp : -cmp
    })
  }, [products, sortField, sortDir])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize
    return sorted.slice(start, start + pageSize)
  }, [sorted, page, pageSize])

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDir("asc")
    }
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null
    return sortDir === "asc"
      ? <ChevronUp className="size-3.5 shrink-0 opacity-60" />
      : <ChevronDown className="size-3.5 shrink-0 opacity-60" />
  }

  const allPageSelected = paginated.length > 0 && paginated.every(p => selected.has(p.id))
  const somePageSelected = paginated.some(p => selected.has(p.id))

  const toggleAll = () => {
    const next = new Set(selected)
    if (allPageSelected) {
      paginated.forEach(p => next.delete(p.id))
    } else {
      paginated.forEach(p => next.add(p.id))
    }
    setSelected(next)
  }

  const toggleOne = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  if (products.length === 0) return null

  return (
    <div className="space-y-4 pb-16">
      <div className="overflow-hidden rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[38px]">
                <Checkbox
                  checked={allPageSelected || (somePageSelected && "indeterminate")}
                  onCheckedChange={toggleAll}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead className="w-[280px]">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded" onClick={() => toggleSort("name")}>
                  Product <SortIcon field="name" />
                </button>
              </TableHead>
              <TableHead className="w-[100px]">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded" onClick={() => toggleSort("type")}>
                  Type <SortIcon field="type" />
                </button>
              </TableHead>
              <TableHead className="w-[140px]">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded" onClick={() => toggleSort("category")}>
                  Category <SortIcon field="category" />
                </button>
              </TableHead>
              <TableHead className="w-[120px] text-right">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded ml-auto" onClick={() => toggleSort("price")}>
                  Price <SortIcon field="price" />
                </button>
              </TableHead>
              <TableHead className="w-[100px] text-right">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded ml-auto" onClick={() => toggleSort("stock")}>
                  Stock <SortIcon field="stock" />
                </button>
              </TableHead>
              <TableHead className="w-[80px]">Status</TableHead>
              <TableHead className="w-[60px]">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.map(item => {
              const isBundle = item.itemType === 'bundle'
              const hasImage = !isBundle && item.itemType === 'product' && !!(item.thumbnail_path || item.image_path)
              const isTrackable = !isBundle && item.itemType === 'product' && (item.type === 'physical' || item.type === 'product')
              const stock = !isBundle && item.itemType === 'product' ? (item.stock_on_hand ?? 0) : 0
              const isSelected = selected.has(item.id)

              return (
                <TableRow
                  key={item.id}
                  className="group cursor-pointer"
                  data-state={isSelected && "selected"}
                  onClick={() => toggleOne(item.id)}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleOne(item.id)}
                      aria-label={`Select ${item.name}`}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {hasImage && item.itemType === 'product' ? (
                        <img
                          src={item.thumbnail_path || item.image_path || ""}
                          alt={item.name}
                          className="size-9 rounded-md object-cover shrink-0 bg-muted"
                        />
                      ) : (
                        (() => {
                          if (isBundle) {
                            return (
                              <div className={cn("size-9 rounded-md flex items-center justify-center shrink-0", "bg-indigo-500/10")}>
                                <Layers className={cn("size-4", "text-indigo-600 dark:text-indigo-400")} />
                              </div>
                            )
                          }
                          const cfg = item.itemType === 'product' ? getTypeIconConfig(item.type) : getTypeIconConfig('product')
                          const TypeIcon = cfg.icon
                          return (
                            <div className={cn("size-9 rounded-md flex items-center justify-center shrink-0", cfg.bg)}>
                              <TypeIcon className={cn("size-4", cfg.text)} />
                            </div>
                          )
                        })()
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{item.name}</p>
                        {isBundle && item.code && (
                          <p className="text-xs text-muted-foreground truncate">Code: {item.code}</p>
                        )}
                        {!isBundle && item.itemType === 'product' && item.sku && (
                          <p className="text-xs text-muted-foreground truncate">SKU: {item.sku}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {isBundle ? (
                      <Badge variant="outline" className="text-xs">
                        <Layers className="size-3 mr-1" />
                        Bundle
                      </Badge>
                    ) : (
                      item.itemType === 'product' && <ProductTypeBadge type={item.type as "physical" | "product" | "service" | "digital" | "fee"} />
                    )}
                  </TableCell>
                  <TableCell>
                    {!isBundle && item.itemType === 'product' ? (
                      <ProductCategoryBadge
                        categoryName={item.category_name || null}
                        parentCategoryName={null}
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">{isBundle ? `${item.components.length} items` : '—'}</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className="text-sm font-medium tabular-nums">
                      {isBundle 
                        ? formatPrice(item.computed_price ?? 0, item.currency_code)
                        : (item.itemType === 'product' ? formatPrice(item.default_unit_price, item.currency_code) : '—')
                      }
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    {!isBundle && item.itemType === 'product' ? (
                      <StockBadge
                        trackInventory={isTrackable}
                        stockOnHand={stock}
                        lowStockThreshold={item.low_stock_threshold}
                        lowStockEnabled={item.low_stock_enabled === 1}
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={isBundle ? (item.status === 'active' ? "active" : "inactive") : (item.itemType === 'product' && item.is_active === 1 ? "active" : "inactive")}
                      className="text-[10px] px-1.5 py-0"
                    />
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8">
                          <MoreHorizontal className="size-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem asChild>
                          <Link href={isBundle ? `/products/bundles/${item.id}` : `/products/${item.id}`}>
                            <Eye className="mr-2 size-4" /> View details
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                          <Link href={isBundle ? `/invoices/new?bundleIds=${item.id}` : `/invoices/new?productIds=${item.id}`}>
                            <ShoppingCart className="mr-2 size-4" /> Add to invoice
                          </Link>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Sticky footer bar */}
      {products.length > 0 && (
        <div className="fixed bottom-0 right-0 z-40 flex items-center justify-between px-6 py-3 border-t bg-background/95 backdrop-blur-sm shadow-[0_-2px_10px_rgba(0,0,0,0.05)]" style={{ left: 'var(--sidebar-width, 16rem)' }}>
          <div className="flex items-center gap-3">
            <p className="text-xs text-muted-foreground">
              {products.length} product{products.length !== 1 ? "s" : ""}
              {totalPages > 1 && <> · Page {page} of {totalPages}</>}
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="size-7" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>
                  <ChevronLeft className="size-3.5" />
                </Button>
                {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                  let pageNum: number
                  if (totalPages <= 7) {
                    pageNum = i + 1
                  } else if (page <= 4) {
                    pageNum = i + 1
                  } else if (page >= totalPages - 3) {
                    pageNum = totalPages - 6 + i
                  } else {
                    pageNum = page - 3 + i
                  }
                  return (
                    <Button
                      key={pageNum}
                      variant={pageNum === page ? "default" : "outline"}
                      size="icon"
                      className="size-7 text-xs"
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  )
                })}
                <Button variant="outline" size="icon" className="size-7" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            )}
          </div>

          {/* Right: selection + action */}
          <div className="flex items-center gap-3">
            {selected.size > 0 && (
              <>
                <div className="flex items-center gap-1.5">
                  <ShoppingCart className="size-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium">{selected.size} selected</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())} className="h-7 gap-1 text-xs">
                  Clear
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    // Separate products and bundles
                    const selectedItems = products.filter(p => selected.has(p.id))
                    const productIds = selectedItems.filter(p => p.itemType === 'product').map(p => p.id)
                    const bundleIds = selectedItems.filter(p => p.itemType === 'bundle').map(p => p.id)
                    
                    const params = new URLSearchParams()
                    if (productIds.length > 0) {
                      params.set("productIds", productIds.join(","))
                    }
                    if (bundleIds.length > 0) {
                      params.set("bundleIds", bundleIds.join(","))
                    }
                    router.push(`/invoices/new?${params.toString()}`)
                  }}
                  className="gap-1.5"
                >
                  Create invoice with {selected.size} item{selected.size !== 1 ? "s" : ""}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
