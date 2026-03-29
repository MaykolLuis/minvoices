"use client"

import * as React from "react"
import { Search, Package, PenLine, Loader2, ChevronLeft, ChevronRight, Check, LayoutGrid, List, X, ShoppingCart, Layers } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogClose,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { PageLoader } from "@/components/ui/page-loader"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { priceInclTax } from "@/lib/vat"

export interface ProductItem {
  id: string
  name: string
  description: string | null
  type: string
  sku: string | null
  default_unit_price: number
  currency_code: string
  unit_name?: string | null
  unit_abbreviation?: string | null
  category_name?: string | null
  thumbnail_path?: string | null
  image_path?: string | null
  track_inventory?: number
  stock_on_hand?: number
  tax_rate_id?: string | null
  tax_rate?: number | null
  tax_rate_name?: string | null
  low_stock_threshold?: number | null
  low_stock_enabled?: number
  reorder_quantity?: number | null
}

export interface PickedItem {
  description: string
  quantity: number
  unit_price: number
  product_id?: string
  tax_rate_id?: string | null
  tax_rate_snapshot?: number
  item_name?: string
  sku_snapshot?: string | null
  unit_label?: string | null
  bundle_id?: string
  _bundleComponents?: { product_name: string; quantity: number; product_sku?: string | null; product_price?: number; product_tax_rate?: number | null }[]
  _bundleLaborPrice?: number
  _bundleLaborTaxRate?: number
  _bundlePricingMode?: string
}

interface BundleItem {
  id: string
  name: string
  code: string | null
  description: string | null
  pricing_mode: string
  fixed_total_price: number | null
  labor_price: number
  currency_code: string
  status: string
  tax_rate_id: string | null
  tax_rate?: number | null
  tax_rate_name?: string | null
  computed_price?: number
  effective_tax_rate?: number
  components_sell_total?: number
  components_tax_total?: number
  labor_tax?: number
  components: {
    product_id: string
    quantity: number
    product_name: string
    product_sku: string | null
    product_price: number
    product_stock_on_hand: number
    product_track_inventory: number
    product_thumbnail_path: string | null
    product_tax_rate?: number | null
  }[]
}

interface ProductPickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onItemSelected: (item: PickedItem) => void
  onItemsSelected?: (items: PickedItem[]) => void
  currencySymbol?: string
}

const PAGE_SIZE = 20

export function ProductPickerDialog({
  open,
  onOpenChange,
  onItemSelected,
  onItemsSelected,
  currencySymbol = "$",
}: ProductPickerDialogProps) {
  const [products, setProducts] = React.useState<ProductItem[]>([])
  const [bundles, setBundles] = React.useState<BundleItem[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [bundleSearch, setBundleSearch] = React.useState("")
  const [activeTab, setActiveTab] = React.useState("products")
  const [typeFilter, setTypeFilter] = React.useState("all")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [page, setPage] = React.useState(1)
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid")

  // Custom item state
  const [customDescription, setCustomDescription] = React.useState("")
  const [customQuantity, setCustomQuantity] = React.useState(1)
  const [customPrice, setCustomPrice] = React.useState(0)

  // Fetch products and bundles when dialog opens
  React.useEffect(() => {
    if (!open) return
    setIsLoading(true)
    Promise.all([
      fetch("/api/products").then(r => r.json()).catch(() => ({ products: [] })),
      fetch("/api/bundles").then(r => r.json()).catch(() => ({ bundles: [] })),
    ]).then(([prodData, bundleData]) => {
      setProducts(prodData.products || [])
      setBundles(bundleData.bundles || [])
    }).finally(() => setIsLoading(false))
  }, [open])

  // Reset state when dialog closes
  React.useEffect(() => {
    if (!open) {
      setSearch("")
      setBundleSearch("")
      setCustomDescription("")
      setCustomQuantity(1)
      setCustomPrice(0)
      setActiveTab("products")
      setTypeFilter("all")
      setCategoryFilter("all")
      setPage(1)
      setSelectedIds(new Set())
    }
  }, [open])

  // Reset page when search or filter changes
  React.useEffect(() => {
    setPage(1)
  }, [search, typeFilter, categoryFilter])

  // Derive unique categories from products
  const categories = React.useMemo(() => {
    const cats = new Set<string>()
    products.forEach(p => {
      if (p.category_name) cats.add(p.category_name)
    })
    return Array.from(cats).sort()
  }, [products])

  const filtered = React.useMemo(() => {
    let result = products
    if (typeFilter !== "all") {
      result = result.filter(p => p.type === typeFilter)
    }
    if (categoryFilter !== "all") {
      result = result.filter(p => p.category_name === categoryFilter)
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(
        p =>
          p.name.toLowerCase().includes(q) ||
          (p.sku && p.sku.toLowerCase().includes(q)) ||
          (p.description && p.description.toLowerCase().includes(q)) ||
          (p.category_name && p.category_name.toLowerCase().includes(q))
      )
    }
    return result
  }, [products, search, typeFilter, categoryFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginatedProducts = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const toggleProduct = (product: ProductItem) => {
    if (product.track_inventory && (product.stock_on_hand ?? 0) <= 0) return
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(product.id)) {
        next.delete(product.id)
      } else {
        next.add(product.id)
      }
      return next
    })
  }

  const handleAddSelected = () => {
    const items: PickedItem[] = []
    for (const id of selectedIds) {
      const product = products.find(p => p.id === id)
      if (!product) continue

      items.push({
        description: product.name,
        quantity: 1,
        unit_price: product.default_unit_price,
        product_id: product.id,
        tax_rate_id: product.tax_rate_id || null,
        tax_rate_snapshot: product.tax_rate ?? 0,
      })
    }
    if (items.length > 0) {
      if (onItemsSelected) {
        onItemsSelected(items)
      } else {
        items.forEach(item => onItemSelected(item))
      }
    }
    onOpenChange(false)
  }

  const handleAddCustom = () => {
    if (!customDescription.trim()) return
    onItemSelected({
      description: customDescription.trim(),
      quantity: customQuantity,
      unit_price: customPrice,
    })
    onOpenChange(false)
  }

  const handleAddBundle = (bundle: BundleItem) => {
    // For components_plus_labor: use effective_tax_rate (blended from component taxes + labor tax)
    // For fixed_total: use the bundle's own tax_rate
    const taxSnapshot = bundle.pricing_mode === 'components_plus_labor'
      ? (bundle.effective_tax_rate ?? 0)
      : (bundle.tax_rate ?? 0)
    onItemSelected({
      description: bundle.name,
      quantity: 1,
      unit_price: bundle.computed_price ?? 0,
      bundle_id: bundle.id,
      tax_rate_id: bundle.tax_rate_id || null,
      tax_rate_snapshot: taxSnapshot,
      item_name: bundle.name,
      _bundleComponents: bundle.components.map(c => ({
        product_name: c.product_name,
        quantity: c.quantity,
        product_sku: c.product_sku,
        product_price: c.product_price,
        product_tax_rate: c.product_tax_rate ?? null,
      })),
      _bundleLaborPrice: bundle.pricing_mode === 'components_plus_labor' ? (bundle.labor_price || 0) : undefined,
      _bundleLaborTaxRate: bundle.pricing_mode === 'components_plus_labor' ? (bundle.tax_rate ?? 0) : undefined,
      _bundlePricingMode: bundle.pricing_mode,
    })
    onOpenChange(false)
  }

  const filteredBundles = React.useMemo(() => {
    if (!bundleSearch.trim()) return bundles
    const q = bundleSearch.toLowerCase()
    return bundles.filter(b =>
      b.name.toLowerCase().includes(q) ||
      (b.code && b.code.toLowerCase().includes(q)) ||
      (b.description && b.description.toLowerCase().includes(q))
    )
  }, [bundles, bundleSearch])

  const fmtPrice = (price: number) => `${currencySymbol}${price.toFixed(2)}`

  const typeDotColor = (type: string) => {
    switch (type) {
      case "physical": return "bg-blue-500"
      case "service": return "bg-purple-500"
      case "digital": return "bg-green-500"
      case "fee": return "bg-orange-500"
      default: return "bg-gray-400"
    }
  }

  const typeLabel = (type: string) => {
    switch (type) {
      case "physical": return "Physical"
      case "service": return "Service"
      case "digital": return "Digital"
      case "fee": return "Fee"
      default: return type
    }
  }

  const stockBadge = (product: ProductItem) => {
    if (!product.track_inventory) return null
    const stock = product.stock_on_hand ?? 0
    const threshold = product.low_stock_threshold
    const enabled = product.low_stock_enabled === 1
    const isLow = enabled && threshold != null && stock > 0 && stock <= threshold
    if (stock <= 0) return <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-red-500 border-red-300">Out of stock</Badge>
    if (isLow) return <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-amber-600 border-amber-300">{stock} left</Badge>
    return <Badge variant="outline" className="text-[10px] px-1.5 py-0">{stock} in stock</Badge>
  }

  const stockText = (product: ProductItem) => {
    if (!product.track_inventory) return null
    const stock = product.stock_on_hand ?? 0
    const threshold = product.low_stock_threshold
    const enabled = product.low_stock_enabled === 1
    const isLow = enabled && threshold != null && stock > 0 && stock <= threshold
    if (stock <= 0) return <span className="text-red-500">Out of stock</span>
    if (isLow) return <span className="text-amber-600">{stock} left</span>
    return <span className="text-muted-foreground">{stock} in stock</span>
  }

  // Count products per type
  const typeCounts = React.useMemo(() => {
    const counts: Record<string, number> = { all: products.length }
    products.forEach(p => {
      counts[p.type] = (counts[p.type] || 0) + 1
    })
    return counts
  }, [products])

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
            <DialogTitle className="text-lg">Add Item</DialogTitle>
            <DialogDescription className="text-sm">
              Choose from existing products or add a custom item.
            </DialogDescription>
          </div>
          <div className="flex items-center gap-3">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="products" className="gap-1.5">
                  <Package className="size-3.5" />
                  Products
                  {products.length > 0 && <span className="text-[10px] ml-0.5 opacity-70">{products.length}</span>}
                </TabsTrigger>
                <TabsTrigger value="bundles" className="gap-1.5">
                  <Layers className="size-3.5" />
                  Bundles
                  {bundles.length > 0 && <span className="text-[10px] ml-0.5 opacity-70">{bundles.length}</span>}
                </TabsTrigger>
                <TabsTrigger value="custom" className="gap-1.5">
                  <PenLine className="size-3.5" />
                  Custom
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <X className="size-4" />
                <span className="sr-only">Close</span>
              </Button>
            </DialogClose>
          </div>
        </div>

        {/* Body */}
        {activeTab === "products" ? (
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
                    placeholder="Search products by name, SKU, or category..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-9"
                    autoFocus
                  />
                </div>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types ({typeCounts.all || 0})</SelectItem>
                    {typeCounts.physical && <SelectItem value="physical">Physical ({typeCounts.physical})</SelectItem>}
                    {typeCounts.service && <SelectItem value="service">Service ({typeCounts.service})</SelectItem>}
                    {typeCounts.digital && <SelectItem value="digital">Digital ({typeCounts.digital})</SelectItem>}
                    {typeCounts.fee && <SelectItem value="fee">Fee ({typeCounts.fee})</SelectItem>}
                  </SelectContent>
                </Select>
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

              {/* Product list/grid — relative container with absolute scroll child */}
              <div className="relative flex-1" style={{ minHeight: 0 }}>
                <div className="absolute inset-0 overflow-y-auto">
                <div className="p-4">
                  {isLoading ? (
                    <PageLoader message="Loading products..." />
                  ) : paginatedProducts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                      <Package className="size-10 mb-3 opacity-40" />
                      <p className="text-sm font-medium">
                        {search || typeFilter !== "all" || categoryFilter !== "all" ? "No products match your filters" : "No products found"}
                      </p>
                      <p className="text-xs mt-1">
                        {search || typeFilter !== "all" || categoryFilter !== "all" ? "Try different search or filter" : "Add products in the Products section first"}
                      </p>
                    </div>
                  ) : viewMode === "grid" ? (
                    /* Grid View */
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {paginatedProducts.map(product => {
                        const isOutOfStock = !!product.track_inventory && (product.stock_on_hand ?? 0) <= 0
                        const isSelected = selectedIds.has(product.id)
                        const hasImage = !!(product.thumbnail_path || product.image_path)
                        return (
                          <button
                            key={product.id}
                            type="button"
                            className={cn(
                              "relative flex flex-col rounded-xl border bg-card text-left transition-all overflow-hidden group",
                              isOutOfStock
                                ? "opacity-40 cursor-not-allowed"
                                : isSelected
                                  ? "border-primary ring-2 ring-primary/20 shadow-md"
                                  : "hover:border-foreground/20 hover:shadow-md cursor-pointer"
                            )}
                            onClick={() => toggleProduct(product)}
                            disabled={isOutOfStock}
                          >
                            {/* Selection indicator */}
                            <div className={cn(
                              "absolute top-2.5 right-2.5 z-10 size-5 rounded-full border-2 flex items-center justify-center transition-colors",
                              isSelected ? "bg-primary border-primary" : "border-white/70 bg-white/50 backdrop-blur-sm"
                            )}>
                              {isSelected && <Check className="size-3 text-primary-foreground" />}
                            </div>

                            {/* Thumbnail - aspect ratio container */}
                            <div className="relative aspect-[4/3] bg-muted/50 overflow-hidden">
                              {hasImage ? (
                                <img
                                  src={product.thumbnail_path || product.image_path || ""}
                                  alt={product.name}
                                  className="absolute inset-0 w-full h-full object-contain p-3 transition-transform group-hover:scale-105"
                                />
                              ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                                  <div className={cn("size-10 rounded-full flex items-center justify-center", typeDotColor(product.type) + "/10")}>
                                    <Package className="size-5 text-muted-foreground/40" />
                                  </div>
                                  <span className="text-[10px] text-muted-foreground/50 font-medium uppercase tracking-wider">
                                    {typeLabel(product.type)}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Card body */}
                            <div className="flex flex-col flex-1 p-3.5">
                              {/* Name + type */}
                              <div className="flex items-start gap-1.5 mb-1">
                                <span className={cn("size-1.5 rounded-full shrink-0 mt-1.5", typeDotColor(product.type))} />
                                <span className="text-sm font-medium leading-snug line-clamp-2">{product.name}</span>
                              </div>

                              {/* SKU + Category */}
                              <div className="text-[11px] text-muted-foreground mb-3 pl-3">
                                {product.sku && <span>SKU: {product.sku}</span>}
                                {product.sku && product.category_name && <span> · </span>}
                                {product.category_name && <span>{product.category_name}</span>}
                              </div>

                              {/* Price + Stock */}
                              <div className="mt-auto pt-2 border-t">
                                <div className="flex items-baseline justify-between gap-1">
                                  <span className="text-base font-bold">{fmtPrice(product.default_unit_price)}</span>
                                  {stockBadge(product)}
                                </div>
                                {product.tax_rate != null && product.tax_rate > 0 && (
                                  <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">
                                    incl. {product.tax_rate_name || 'VAT'}: {fmtPrice(priceInclTax(product.default_unit_price, product.tax_rate))}
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    /* List View */
                    <div className="border rounded-md divide-y">
                      {paginatedProducts.map(product => {
                        const isOutOfStock = !!product.track_inventory && (product.stock_on_hand ?? 0) <= 0
                        const isSelected = selectedIds.has(product.id)
                        return (
                          <button
                            key={product.id}
                            type="button"
                            className={cn(
                              "w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors",
                              isOutOfStock
                                ? "opacity-40 cursor-not-allowed"
                                : isSelected
                                  ? "bg-primary/5"
                                  : "hover:bg-accent/50 cursor-pointer"
                            )}
                            onClick={() => toggleProduct(product)}
                            disabled={isOutOfStock}
                          >
                            {/* Checkbox */}
                            <div className={cn(
                              "shrink-0 size-4 rounded border flex items-center justify-center transition-colors",
                              isSelected ? "bg-primary border-primary" : "border-muted-foreground/30"
                            )}>
                              {isSelected && <Check className="size-3 text-primary-foreground" />}
                            </div>

                            {/* Thumbnail */}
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

                            {/* Details */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className={cn("size-1.5 rounded-full shrink-0", typeDotColor(product.type))} />
                                <span className="text-sm font-medium truncate">{product.name}</span>
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground">
                                {product.sku && <span>SKU: {product.sku}</span>}
                                {product.sku && (product.category_name || product.unit_name || stockText(product)) && <span>·</span>}
                                {product.category_name && <span>{product.category_name}</span>}
                                {product.category_name && (product.unit_name || stockText(product)) && <span>·</span>}
                                {product.unit_name && <span>{product.unit_abbreviation || product.unit_name}</span>}
                                {product.unit_name && stockText(product) && <span>·</span>}
                                {stockText(product)}
                              </div>
                            </div>

                            {/* Price */}
                            <div className="shrink-0 text-right">
                              <span className="text-sm font-semibold">{fmtPrice(product.default_unit_price)}</span>
                              {product.tax_rate != null && product.tax_rate > 0 && (
                                <p className="text-[10px] text-muted-foreground leading-tight">
                                  incl. {product.tax_rate_name || 'VAT'}: {fmtPrice(priceInclTax(product.default_unit_price, product.tax_rate))}
                                </p>
                              )}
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
                      {/* Page numbers */}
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
                {selectedIds.size > 0 && (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="gap-1">
                      <ShoppingCart className="size-3" />
                      {selectedIds.size} selected
                    </Badge>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs h-7"
                      onClick={() => setSelectedIds(new Set())}
                    >
                      Clear
                    </Button>
                    <Button size="sm" className="h-8" onClick={handleAddSelected}>
                      Add {selectedIds.size} item{selectedIds.size !== 1 ? "s" : ""} to invoice
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : activeTab === "bundles" ? (
          /* Bundles Tab */
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Toolbar */}
            <div className="shrink-0 flex items-center gap-2 px-4 py-3 border-b">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  placeholder="Search bundles by name or code..."
                  value={bundleSearch}
                  onChange={e => setBundleSearch(e.target.value)}
                  className="pl-9"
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

            {/* Bundle list/grid */}
            <div className="relative flex-1" style={{ minHeight: 0 }}>
              <div className="absolute inset-0 overflow-y-auto">
                <div className="p-4">
                  {isLoading ? (
                    <PageLoader message="Loading bundles..." />
                  ) : filteredBundles.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                      <Layers className="size-10 mb-3 opacity-40" />
                      <p className="text-sm font-medium">
                        {bundles.length === 0 ? "No bundles created yet" : "No bundles match your search"}
                      </p>
                      <p className="text-xs mt-1">
                        {bundles.length === 0 ? "Create bundles in the Product Management section first" : "Try a different search term"}
                      </p>
                    </div>
                  ) : viewMode === "grid" ? (
                    /* Grid View */
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {filteredBundles.map(bundle => (
                        <div
                          key={bundle.id}
                          className="relative flex flex-col rounded-xl border bg-card text-left transition-all overflow-hidden group hover:border-foreground/20 hover:shadow-md"
                        >
                          {/* Thumbnail area */}
                          <div className="relative aspect-[4/3] bg-indigo-500/5 overflow-hidden flex flex-col items-center justify-center gap-1">
                            <div className="size-10 rounded-full bg-indigo-500/10 flex items-center justify-center">
                              <Layers className="size-5 text-indigo-500/60" />
                            </div>
                            <span className="text-[10px] text-indigo-500/60 font-medium uppercase tracking-wider">
                              {bundle.components.length} component{bundle.components.length !== 1 ? "s" : ""}
                            </span>
                          </div>

                          {/* Card body */}
                          <div className="flex flex-col flex-1 p-3.5">
                            <div className="flex items-start gap-1.5 mb-1">
                              <span className="size-1.5 rounded-full shrink-0 mt-1.5 bg-indigo-500" />
                              <span className="text-sm font-medium leading-snug line-clamp-2">{bundle.name}</span>
                            </div>
                            <div className="text-[11px] text-muted-foreground mb-1 pl-3">
                              {bundle.code && <span className="font-mono">{bundle.code}</span>}
                              {bundle.code && bundle.description && <span> · </span>}
                              {bundle.description && <span className="line-clamp-1">{bundle.description}</span>}
                            </div>

                            {/* Component pills */}
                            <div className="flex flex-wrap gap-1 mb-3 pl-3">
                              {bundle.components.slice(0, 3).map(comp => (
                                <span key={comp.product_id} className="inline-flex items-center gap-0.5 text-[10px] bg-muted/60 text-muted-foreground px-1.5 py-0.5 rounded-full">
                                  {comp.quantity > 1 && <span className="font-medium">{comp.quantity}×</span>}
                                  <span className="truncate max-w-[80px]">{comp.product_name}</span>
                                </span>
                              ))}
                              {bundle.components.length > 3 && (
                                <span className="text-[10px] text-muted-foreground px-1 py-0.5">+{bundle.components.length - 3}</span>
                              )}
                            </div>

                            {/* Price + Add */}
                            <div className="mt-auto pt-2 border-t flex items-center justify-between gap-2">
                              <div>
                                <span className="text-base font-bold">{fmtPrice(bundle.computed_price ?? 0)}</span>
                                {bundle.tax_rate_name && (
                                  <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">incl. {bundle.tax_rate_name}</p>
                                )}
                              </div>
                              <Button size="sm" className="h-7 text-xs shrink-0" onClick={() => handleAddBundle(bundle)}>
                                Add
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    /* List View */
                    <div className="border rounded-md divide-y">
                      {filteredBundles.map(bundle => (
                        <div
                          key={bundle.id}
                          className="flex items-center gap-3 px-3 py-2.5 hover:bg-accent/50 transition-colors"
                        >
                          {/* Icon */}
                          <div className="shrink-0 size-9 rounded-md bg-indigo-500/10 flex items-center justify-center">
                            <Layers className="size-4 text-indigo-600 dark:text-indigo-400" />
                          </div>

                          {/* Details */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="size-1.5 rounded-full shrink-0 bg-indigo-500" />
                              <span className="text-sm font-medium truncate">{bundle.name}</span>
                              {bundle.code && (
                                <span className="text-[10px] text-muted-foreground font-mono bg-muted px-1 py-0.5 rounded shrink-0">{bundle.code}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground">
                              <span>{bundle.components.length} component{bundle.components.length !== 1 ? "s" : ""}</span>
                              <span>·</span>
                              <span className="truncate">
                                {bundle.components.slice(0, 3).map(c => c.product_name).join(", ")}
                                {bundle.components.length > 3 && ` +${bundle.components.length - 3}`}
                              </span>
                            </div>
                          </div>

                          {/* Price + Add */}
                          <div className="shrink-0 text-right mr-1">
                            <span className="text-sm font-semibold">{fmtPrice(bundle.computed_price ?? 0)}</span>
                            {bundle.tax_rate_name && (
                              <p className="text-[10px] text-muted-foreground leading-tight">incl. {bundle.tax_rate_name}</p>
                            )}
                          </div>
                          <Button size="sm" className="h-7 text-xs shrink-0" onClick={() => handleAddBundle(bundle)}>
                            Add
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="shrink-0 flex items-center px-4 py-3 border-t bg-muted/30">
              <p className="text-xs text-muted-foreground">
                {filteredBundles.length} bundle{filteredBundles.length !== 1 ? "s" : ""}
                {bundleSearch && filteredBundles.length !== bundles.length && ` of ${bundles.length} total`}
              </p>
            </div>
          </div>
        ) : (
          /* Custom Item Tab */
          <div className="flex-1 flex items-start justify-center p-8">
            <div className="w-full max-w-md space-y-4">
              <div className="space-y-2">
                <Label htmlFor="customDesc">Description *</Label>
                <Input
                  id="customDesc"
                  placeholder="e.g. Consulting service, Setup fee, Custom work..."
                  value={customDescription}
                  onChange={e => setCustomDescription(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="customQty">Quantity</Label>
                  <Input
                    id="customQty"
                    type="number"
                    min={1}
                    value={customQuantity}
                    onChange={e => setCustomQuantity(Number(e.target.value) || 1)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customPrice">Unit Price ({currencySymbol})</Label>
                  <Input
                    id="customPrice"
                    type="number"
                    min={0}
                    step={0.01}
                    value={customPrice || ""}
                    placeholder="0.00"
                    onChange={e => setCustomPrice(Number(e.target.value) || 0)}
                  />
                </div>
              </div>

              {customDescription.trim() && (
                <>
                  <Separator />
                  <div className="flex items-center justify-between text-sm bg-muted/50 rounded-md p-3">
                    <div>
                      <p className="font-medium">{customDescription}</p>
                      <p className="text-xs text-muted-foreground">
                        {customQuantity} × {fmtPrice(customPrice)} = {fmtPrice(customQuantity * customPrice)}
                      </p>
                    </div>
                  </div>
                </>
              )}

              <Button
                onClick={handleAddCustom}
                disabled={!customDescription.trim()}
                className="w-full"
              >
                Add Custom Item
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
