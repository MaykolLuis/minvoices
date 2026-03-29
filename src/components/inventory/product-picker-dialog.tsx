"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { PageLoader } from "@/components/ui/page-loader"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import {
  Search,
  Package,
  Loader2,
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  X,
  ShoppingCart,
} from "lucide-react"

export interface PickableProduct {
  id: string
  name: string
  sku: string | null
  stock_on_hand: number
  image_path: string | null
  thumbnail_path: string | null
  unit_abbreviation: string | null
  type: string
  category_name?: string | null
  low_stock_threshold?: number | null
  low_stock_enabled?: number | null
}

function getStockLevel(product: PickableProduct): "out" | "low" | "healthy" {
  if (product.stock_on_hand <= 0) return "out"
  if (
    product.low_stock_enabled === 1 &&
    product.low_stock_threshold != null &&
    product.stock_on_hand <= product.low_stock_threshold
  ) return "low"
  if (product.stock_on_hand <= 5) return "low"
  return "healthy"
}

const stockStyles = {
  out: { dot: "bg-red-500", text: "text-red-600 dark:text-red-400", badge: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400" },
  low: { dot: "bg-amber-500", text: "text-amber-600 dark:text-amber-400", badge: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-400" },
  healthy: { dot: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400", badge: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400" },
}

interface ProductPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (products: PickableProduct[]) => void
  excludeIds?: string[]
}

const PAGE_SIZE = 20

export function ProductPickerDialog({
  open,
  onOpenChange,
  onSelect,
  excludeIds = [],
}: ProductPickerDialogProps) {
  const [search, setSearch] = React.useState("")
  const [products, setProducts] = React.useState<PickableProduct[]>([])
  const [loading, setLoading] = React.useState(false)
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("list")
  const [page, setPage] = React.useState(1)

  React.useEffect(() => {
    if (open) {
      setSelected(new Set())
      setSearch("")
      setCategoryFilter("all")
      setPage(1)
      fetchProducts()
    }
  }, [open])

  React.useEffect(() => {
    setPage(1)
  }, [search, categoryFilter])

  const fetchProducts = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ trackInventoryOnly: "true" })
      const res = await fetch(`/api/products?${params}`)
      if (res.ok) {
        const data = await res.json()
        setProducts(
          (data.products || []).filter(
            (p: any) =>
              p.track_inventory === 1 &&
              (p.type === "physical" || p.type === "product") &&
              !excludeIds.includes(p.id)
          )
        )
      }
    } catch (err) {
      console.error("Failed to fetch products:", err)
    } finally {
      setLoading(false)
    }
  }

  const categories = React.useMemo(() => {
    const cats = new Set<string>()
    products.forEach(p => { if (p.category_name) cats.add(p.category_name) })
    return Array.from(cats).sort()
  }, [products])

  const filtered = React.useMemo(() => {
    let result = products
    if (categoryFilter !== "all") {
      result = result.filter(p => p.category_name === categoryFilter)
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(
        p =>
          p.name.toLowerCase().includes(q) ||
          (p.sku && p.sku.toLowerCase().includes(q)) ||
          (p.category_name && p.category_name.toLowerCase().includes(q))
      )
    }
    return result
  }, [products, search, categoryFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginatedProducts = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const toggleProduct = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleConfirm = () => {
    const picked = products.filter(p => selected.has(p.id))
    onSelect(picked)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        variant="fullscreen"
        showCloseButton={false}
        className="p-0 gap-0"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b">
          <div>
            <DialogTitle className="text-lg">Add Products</DialogTitle>
            <DialogDescription className="text-sm">
              Select products to add to this shipment. Only tracked physical products are shown.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button variant="ghost" size="icon" className="size-8">
              <X className="size-4" />
              <span className="sr-only">Close</span>
            </Button>
          </DialogClose>
        </div>

        {/* Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Sidebar - Categories */}
          {categories.length > 1 && (
            <div className="w-48 border-r flex flex-col shrink-0">
              <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Categories
              </div>
              <ScrollArea className="flex-1">
                <div className="px-2 pb-2 space-y-0.5">
                  <button
                    type="button"
                    className={cn(
                      "w-full text-left px-2.5 py-1.5 rounded-md text-sm transition-colors",
                      categoryFilter === "all"
                        ? "bg-primary text-primary-foreground font-medium"
                        : "hover:bg-accent text-muted-foreground hover:text-foreground"
                    )}
                    onClick={() => setCategoryFilter("all")}
                  >
                    All Categories
                    <span className="ml-auto float-right text-xs opacity-70">{products.length}</span>
                  </button>
                  {categories.map(cat => {
                    const count = products.filter(p => p.category_name === cat).length
                    return (
                      <button
                        key={cat}
                        type="button"
                        className={cn(
                          "w-full text-left px-2.5 py-1.5 rounded-md text-sm transition-colors",
                          categoryFilter === cat
                            ? "bg-primary text-primary-foreground font-medium"
                            : "hover:bg-accent text-muted-foreground hover:text-foreground"
                        )}
                        onClick={() => setCategoryFilter(cat)}
                      >
                        {cat}
                        <span className="ml-auto float-right text-xs opacity-70">{count}</span>
                      </button>
                    )
                  })}
                </div>
              </ScrollArea>
            </div>
          )}

          {/* Main content */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            {/* Toolbar */}
            <div className="shrink-0 flex items-center gap-2 px-4 py-3 border-b">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name or SKU..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-9"
                  autoFocus
                />
              </div>
              <div className="flex items-center border rounded-md">
                <Button
                  variant={viewMode === "grid" ? "secondary" : "ghost"}
                  size="icon"
                  className="size-8 rounded-r-none"
                  onClick={() => setViewMode("grid")}
                >
                  <LayoutGrid className="size-3.5" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "secondary" : "ghost"}
                  size="icon"
                  className="size-8 rounded-l-none"
                  onClick={() => setViewMode("list")}
                >
                  <List className="size-3.5" />
                </Button>
              </div>
            </div>

            {/* Product list/grid */}
            <div className="relative flex-1" style={{ minHeight: 0 }}>
              <div className="absolute inset-0 overflow-y-auto">
                <div className="p-4">
                  {loading ? (
                    <PageLoader message="Loading products..." />
                  ) : paginatedProducts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                      <Package className="size-10 mb-3 opacity-40" />
                      <p className="text-sm font-medium">
                        {search || categoryFilter !== "all" ? "No products match your filters" : "No tracked products found"}
                      </p>
                      <p className="text-xs mt-1">
                        {search || categoryFilter !== "all" ? "Try different search or category" : "Add tracked physical products first"}
                      </p>
                    </div>
                  ) : viewMode === "grid" ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {paginatedProducts.map(product => {
                        const isSelected = selected.has(product.id)
                        const hasImage = !!(product.thumbnail_path || product.image_path)
                        return (
                          <button
                            key={product.id}
                            type="button"
                            className={cn(
                              "relative flex flex-col rounded-xl border bg-card text-left transition-all overflow-hidden group",
                              isSelected
                                ? "border-primary ring-2 ring-primary/20 shadow-md"
                                : "hover:border-foreground/20 hover:shadow-md cursor-pointer"
                            )}
                            onClick={() => toggleProduct(product.id)}
                          >
                            <div className={cn(
                              "absolute top-2.5 right-2.5 z-10 size-5 rounded-full border-2 flex items-center justify-center transition-colors",
                              isSelected ? "bg-primary border-primary" : "border-white/70 bg-white/50 backdrop-blur-sm"
                            )}>
                              {isSelected && <Check className="size-3 text-primary-foreground" />}
                            </div>

                            <div className="relative aspect-[4/3] bg-muted/50 overflow-hidden">
                              {hasImage ? (
                                <img
                                  src={product.thumbnail_path || product.image_path || ""}
                                  alt={product.name}
                                  className="absolute inset-0 w-full h-full object-contain p-3 transition-transform group-hover:scale-105"
                                />
                              ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                                  <Package className="size-8 text-muted-foreground/30" />
                                  <span className="text-[10px] text-muted-foreground/50 font-medium uppercase tracking-wider">Physical</span>
                                </div>
                              )}
                            </div>

                            <div className="flex flex-col flex-1 p-3">
                              <span className="text-sm font-medium leading-snug line-clamp-2">{product.name}</span>
                              <div className="text-[11px] text-muted-foreground mt-0.5">
                                {product.sku && <span>SKU: {product.sku}</span>}
                                {product.sku && product.category_name && <span> · </span>}
                                {product.category_name && <span>{product.category_name}</span>}
                              </div>
                              <div className="mt-auto pt-2 border-t mt-2">
                                {(() => {
                                  const level = getStockLevel(product)
                                  const s = stockStyles[level]
                                  return (
                                    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium", s.badge)}>
                                      <span className={cn("size-1.5 rounded-full", s.dot)} />
                                      {product.stock_on_hand <= 0 ? "Out of stock" : `${product.stock_on_hand} in stock`}
                                    </span>
                                  )
                                })()}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="border rounded-md divide-y">
                      {paginatedProducts.map(product => {
                        const isSelected = selected.has(product.id)
                        return (
                          <button
                            key={product.id}
                            type="button"
                            className={cn(
                              "w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors",
                              isSelected ? "bg-primary/5" : "hover:bg-accent/50 cursor-pointer"
                            )}
                            onClick={() => toggleProduct(product.id)}
                          >
                            <div className={cn(
                              "shrink-0 size-4 rounded border flex items-center justify-center transition-colors",
                              isSelected ? "bg-primary border-primary" : "border-muted-foreground/30"
                            )}>
                              {isSelected && <Check className="size-3 text-primary-foreground" />}
                            </div>

                            <div className="shrink-0">
                              {product.thumbnail_path || product.image_path ? (
                                <img
                                  src={product.thumbnail_path || product.image_path || ""}
                                  alt={product.name}
                                  className="size-9 rounded-md object-cover border"
                                />
                              ) : (
                                <div className="size-9 rounded-md bg-muted flex items-center justify-center border">
                                  <Package className="size-4 text-muted-foreground" />
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium truncate block">{product.name}</span>
                              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground">
                                {product.sku && <span>SKU: {product.sku}</span>}
                                {product.sku && product.category_name && <span>·</span>}
                                {product.category_name && <span>{product.category_name}</span>}
                                {(product.sku || product.category_name) && <span>·</span>}
                                {(() => {
                                  const level = getStockLevel(product)
                                  const s = stockStyles[level]
                                  return (
                                    <span className={cn("inline-flex items-center gap-1", s.text)}>
                                      <span className={cn("size-1.5 rounded-full", s.dot)} />
                                      {product.stock_on_hand <= 0 ? "Out of stock" : `${product.stock_on_hand} in stock`}
                                    </span>
                                  )
                                })()}
                                {product.unit_abbreviation && <span>({product.unit_abbreviation})</span>}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer: Pagination + Selection */}
            <div className="shrink-0 flex items-center justify-between px-4 py-3 border-t bg-muted/30">
              <div className="flex items-center gap-3">
                <p className="text-xs text-muted-foreground">
                  {filtered.length} product{filtered.length !== 1 ? "s" : ""}
                  {totalPages > 1 && (
                    <> · Page {page} of {totalPages}</>
                  )}
                </p>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-7"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page <= 1}
                    >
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
                          variant={page === pageNum ? "default" : "outline"}
                          size="icon"
                          className="size-7 text-xs"
                          onClick={() => setPage(pageNum)}
                        >
                          {pageNum}
                        </Button>
                      )
                    })}
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-7"
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page >= totalPages}
                    >
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>
              {selected.size > 0 && (
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="gap-1">
                    <ShoppingCart className="size-3" />
                    {selected.size} selected
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-7"
                    onClick={() => setSelected(new Set())}
                  >
                    Clear
                  </Button>
                  <Button size="sm" className="h-8" onClick={handleConfirm}>
                    Add {selected.size} product{selected.size !== 1 ? "s" : ""}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
