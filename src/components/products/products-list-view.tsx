"use client"

import React, { useState, useMemo } from "react"
import { Package, Check, ChevronLeft, ChevronRight, X, ShoppingCart, Wrench, Download, Receipt, Layers } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { cn } from "@/lib/utils"
import { priceInclTax, bundleVatRate } from "@/lib/vat"
import Link from "next/link"
import { useRouter } from "next/navigation"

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

interface ProductsListViewProps {
  products: ProductOrBundle[]
  onRefresh?: () => void
  pageSize?: number
  selectedIds?: Set<string>
  onSelectionChange?: (ids: Set<string>) => void
}

const PAGE_SIZE = 20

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
    case "product": return "Physical"
    case "service": return "Service"
    case "digital": return "Digital"
    case "fee": return "Fee"
    default: return type
  }
}

const typeIconConfig = (type: string) => {
  switch (type) {
    case "physical":
    case "product":
      return { icon: Package, bg: "bg-blue-500/10", text: "text-blue-600 dark:text-blue-400" }
    case "service":
      return { icon: Wrench, bg: "bg-purple-500/10", text: "text-purple-600 dark:text-purple-400" }
    case "digital":
      return { icon: Download, bg: "bg-cyan-500/10", text: "text-cyan-600 dark:text-cyan-400" }
    case "fee":
      return { icon: Receipt, bg: "bg-amber-500/10", text: "text-amber-600 dark:text-amber-400" }
    default:
      return { icon: Package, bg: "bg-muted", text: "text-muted-foreground" }
  }
}

export function ProductsListView({ products, pageSize = PAGE_SIZE, selectedIds: externalSelectedIds, onSelectionChange }: ProductsListViewProps) {
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [internalSelectedIds, setInternalSelectedIds] = useState<Set<string>>(new Set())

  const selectedIds = externalSelectedIds ?? internalSelectedIds
  const setSelectedIds = onSelectionChange ?? setInternalSelectedIds

  // Reset page when products change
  React.useEffect(() => { setPage(1) }, [products])

  const totalPages = Math.max(1, Math.ceil(products.length / pageSize))
  const paginatedProducts = useMemo(() => {
    const start = (page - 1) * pageSize
    return products.slice(start, start + pageSize)
  }, [products, page, pageSize])

  const toggleProduct = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const clearSelection = () => setSelectedIds(new Set())

  const handleCreateInvoice = () => {
    if (selectedIds.size === 0) return
    
    // Separate products and bundles
    const selectedProducts = products.filter(p => selectedIds.has(p.id))
    const productIds = selectedProducts.filter(p => p.itemType === 'product').map(p => p.id)
    const bundleIds = selectedProducts.filter(p => p.itemType === 'bundle').map(p => p.id)
    
    const params = new URLSearchParams()
    if (productIds.length > 0) {
      params.set("productIds", productIds.join(","))
    }
    if (bundleIds.length > 0) {
      params.set("bundleIds", bundleIds.join(","))
    }
    router.push(`/invoices/new?${params.toString()}`)
  }

  const formatPrice = (price: number, currency: string) => {
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(price)
    } catch {
      return `${currency} ${price.toFixed(2)}`
    }
  }

  const stockBadge = (product: Product) => {
    const isTrackable = product.type === 'physical' || product.type === 'product'
    const trackInv = product.track_inventory === true || product.track_inventory === 1 || isTrackable
    if (!trackInv || product.stock_on_hand == null) return null
    const stock = product.stock_on_hand
    const threshold = product.low_stock_threshold
    const enabled = product.low_stock_enabled === 1
    const isLow = enabled && threshold != null && stock > 0 && stock <= threshold
    if (stock <= 0) return <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-red-500 border-red-300">Out of stock</Badge>
    if (isLow) return <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-amber-600 border-amber-300">{stock} left</Badge>
    return <Badge variant="outline" className="text-[10px] px-1.5 py-0">{stock} in stock</Badge>
  }

  return (
    <div className="space-y-4 pb-16">
      {/* Product grid */}
      {products.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {paginatedProducts.map(item => {
            const isSelected = selectedIds.has(item.id)
            const isBundle = item.itemType === 'bundle'
            const hasImage = !isBundle && !!(item.itemType === 'product' && (item.thumbnail_path || item.image_path))
            return (
              <div
                key={item.id}
                className={cn(
                  "relative flex flex-col rounded-xl border bg-card transition-all overflow-hidden group cursor-pointer",
                  isSelected
                    ? "border-primary ring-2 ring-primary/20 shadow-md"
                    : "hover:border-foreground/20 hover:shadow-md"
                )}
                onClick={() => toggleProduct(item.id)}
              >
                {/* Selection checkbox */}
                <div className={cn(
                  "absolute top-2.5 right-2.5 z-10 size-5 rounded-full border-2 flex items-center justify-center transition-colors",
                  isSelected ? "bg-primary border-primary" : "border-muted-foreground/30 bg-background/70 backdrop-blur-sm group-hover:border-primary/50"
                )}>
                  {isSelected && <Check className="size-3 text-primary-foreground" />}
                </div>

                {/* Status badge */}
                {!isBundle && item.itemType === 'product' && item.is_active !== undefined && (
                  <div className="absolute top-2.5 left-2.5 z-10">
                    <StatusBadge status={item.is_active === 1 ? "active" : "inactive"} className="text-[9px] px-1 py-0 bg-background/80 backdrop-blur-sm" />
                  </div>
                )}
                {isBundle && (
                  <div className="absolute top-2.5 left-2.5 z-10">
                    <StatusBadge status={item.status === 'active' ? "active" : "inactive"} className="text-[9px] px-1 py-0 bg-background/80 backdrop-blur-sm" />
                  </div>
                )}

                {/* Thumbnail - aspect ratio container */}
                <div className="relative aspect-[4/3] bg-muted/50 overflow-hidden">
                  {hasImage && item.itemType === 'product' ? (
                    <img
                      src={item.thumbnail_path || item.image_path || ""}
                      alt={item.name}
                      className="absolute inset-0 w-full h-full object-contain p-3 transition-transform group-hover:scale-105"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                      {(() => {
                        if (isBundle) {
                          return (
                            <>
                              <div className={cn("size-10 rounded-full flex items-center justify-center", "bg-indigo-500/10")}>
                                <Layers className={cn("size-5", "text-indigo-600 dark:text-indigo-400")} />
                              </div>
                              <span className="text-[10px] text-muted-foreground/50 font-medium uppercase tracking-wider">
                                Bundle
                              </span>
                            </>
                          )
                        }
                        const cfg = item.itemType === 'product' ? typeIconConfig(item.type) : typeIconConfig('product')
                        const TypeIcon = cfg.icon
                        return (
                          <>
                            <div className={cn("size-10 rounded-full flex items-center justify-center", cfg.bg)}>
                              <TypeIcon className={cn("size-5", cfg.text)} />
                            </div>
                            <span className="text-[10px] text-muted-foreground/50 font-medium uppercase tracking-wider">
                              {item.itemType === 'product' ? typeLabel(item.type) : 'Product'}
                            </span>
                          </>
                        )
                      })()}
                    </div>
                  )}
                </div>

                {/* Card body */}
                <div className="flex flex-col flex-1 p-3.5">
                  {/* Name + type */}
                  <div className="flex items-start gap-1.5 mb-1">
                    <span className={cn("size-1.5 rounded-full shrink-0 mt-1.5", isBundle ? "bg-indigo-500" : (item.itemType === 'product' ? typeDotColor(item.type) : "bg-gray-400"))} />
                    <span className="text-sm font-medium leading-snug line-clamp-2">{item.name}</span>
                  </div>

                  {/* SKU/Code + Category/Components */}
                  <div className="text-[11px] text-muted-foreground mb-3 pl-3">
                    {isBundle && item.code && <span>Code: {item.code}</span>}
                    {isBundle && item.components && <span>{item.components.length} components</span>}
                    {!isBundle && item.itemType === 'product' && item.sku && <span>SKU: {item.sku}</span>}
                    {!isBundle && item.itemType === 'product' && item.sku && item.category_name && <span> · </span>}
                    {!isBundle && item.itemType === 'product' && item.category_name && <span>{item.category_name}</span>}
                  </div>

                  {/* Price + Stock */}
                  <div className="mt-auto pt-2 border-t">
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-base font-bold">
                        {isBundle 
                          ? formatPrice(item.computed_price ?? 0, item.currency_code)
                          : (item.itemType === 'product' ? formatPrice(item.default_unit_price, item.currency_code) : '—')
                        }
                      </span>
                      {!isBundle && item.itemType === 'product' && stockBadge(item)}
                    </div>
                    {(() => {
                      if (isBundle) {
                        const vatRate = bundleVatRate(item)
                        if (vatRate > 0) {
                          return (
                            <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">
                              incl. VAT: {formatPrice(priceInclTax(item.computed_price ?? 0, vatRate), item.currency_code)}
                            </p>
                          )
                        }
                        return null
                      }
                      if (item.itemType === 'product' && item.tax_rate != null && item.tax_rate > 0) {
                        return (
                          <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">
                            incl. VAT: {formatPrice(priceInclTax(item.default_unit_price, item.tax_rate), item.currency_code)}
                          </p>
                        )
                      }
                      return null
                    })()}
                    {/* See details link */}
                    <Link
                      href={isBundle ? `/products/bundles/${item.id}` : `/products/${item.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-0.5 text-xs text-primary font-medium mt-2 hover:underline"
                    >
                      See details
                      <ChevronRight className="size-3" />
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Sticky footer bar */}
      {products.length > 0 && (
        <div className="fixed bottom-0 right-0 z-40 flex items-center justify-between px-6 py-3 border-t bg-background/95 backdrop-blur-sm shadow-[0_-2px_10px_rgba(0,0,0,0.05)]" style={{ left: 'var(--sidebar-width, 16rem)' }}>
          {/* Left: pagination info + controls */}
          <div className="flex items-center gap-3">
            <p className="text-xs text-muted-foreground">
              {products.length} product{products.length !== 1 ? "s" : ""}
              {totalPages > 1 && <> · Page {page} of {totalPages}</>}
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
                      variant={pageNum === page ? "default" : "outline"}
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

          {/* Right: selection + action */}
          <div className="flex items-center gap-3">
            {selectedIds.size > 0 && (
              <>
                <div className="flex items-center gap-1.5">
                  <ShoppingCart className="size-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium">{selectedIds.size} selected</span>
                </div>
                <Button variant="ghost" size="sm" onClick={clearSelection} className="h-7 gap-1 text-xs">
                  Clear
                </Button>
                <Button size="sm" onClick={handleCreateInvoice} className="gap-1.5">
                  Create invoice with {selectedIds.size} item{selectedIds.size !== 1 ? "s" : ""}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
