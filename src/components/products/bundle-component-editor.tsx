"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import {
  Package,
  Plus,
  Trash2,
  GripVertical,
  Search,
  AlertTriangle,
  Layers,
  X,
} from "lucide-react"

export interface BundleComponentItem {
  component_product_id: string
  quantity: number
  sort_order: number
  // Display fields (populated from product data)
  name?: string
  sku?: string | null
  type?: string
  price?: number
  currency?: string
  track_inventory?: number
  stock_on_hand?: number
  is_active?: number
  is_bundle?: number
  thumbnail_path?: string | null
}

interface AvailableProduct {
  id: string
  name: string
  sku: string | null
  type: string
  default_unit_price: number
  currency_code: string
  track_inventory: number
  stock_on_hand: number
  is_active: number
  is_bundle: number
  thumbnail_path?: string | null
  image_path?: string | null
}

interface BundleComponentEditorProps {
  components: BundleComponentItem[]
  onChange: (components: BundleComponentItem[]) => void
  bundleProductId?: string // exclude self from picker
}

export function BundleComponentEditor({
  components,
  onChange,
  bundleProductId,
}: BundleComponentEditorProps) {
  const [pickerOpen, setPickerOpen] = React.useState(false)
  const [products, setProducts] = React.useState<AvailableProduct[]>([])
  const [pickerSearch, setPickerSearch] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(false)

  const fetchProducts = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await fetch("/api/products?includeInactive=false")
      if (res.ok) {
        const data = await res.json()
        setProducts(data.products || [])
      }
    } catch (err) {
      console.error("Failed to fetch products for bundle picker:", err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (pickerOpen) {
      fetchProducts()
      setPickerSearch("")
    }
  }, [pickerOpen, fetchProducts])

  // Products available for selection (not already in bundle, not self, not bundles)
  const availableProducts = React.useMemo(() => {
    const existingIds = new Set(components.map((c) => c.component_product_id))
    return products.filter((p) => {
      if (p.id === bundleProductId) return false
      if (existingIds.has(p.id)) return false
      if (p.is_bundle) return false
      return true
    })
  }, [products, components, bundleProductId])

  const filteredPickerProducts = React.useMemo(() => {
    if (!pickerSearch.trim()) return availableProducts
    const q = pickerSearch.toLowerCase()
    return availableProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q))
    )
  }, [availableProducts, pickerSearch])

  const handleAddComponent = (product: AvailableProduct) => {
    const newComponent: BundleComponentItem = {
      component_product_id: product.id,
      quantity: 1,
      sort_order: components.length,
      name: product.name,
      sku: product.sku,
      type: product.type,
      price: product.default_unit_price,
      currency: product.currency_code,
      track_inventory: product.track_inventory,
      stock_on_hand: product.stock_on_hand,
      is_active: product.is_active,
      is_bundle: product.is_bundle,
      thumbnail_path: product.thumbnail_path || product.image_path,
    }
    onChange([...components, newComponent])
    setPickerOpen(false)
  }

  const handleRemoveComponent = (index: number) => {
    const updated = components.filter((_, i) => i !== index)
    onChange(updated.map((c, i) => ({ ...c, sort_order: i })))
  }

  const handleQuantityChange = (index: number, qty: number) => {
    const updated = [...components]
    updated[index] = { ...updated[index], quantity: Math.max(0.01, qty) }
    onChange(updated)
  }

  const handleMoveUp = (index: number) => {
    if (index === 0) return
    const updated = [...components]
    ;[updated[index - 1], updated[index]] = [updated[index], updated[index - 1]]
    onChange(updated.map((c, i) => ({ ...c, sort_order: i })))
  }

  const handleMoveDown = (index: number) => {
    if (index === components.length - 1) return
    const updated = [...components]
    ;[updated[index], updated[index + 1]] = [updated[index + 1], updated[index]]
    onChange(updated.map((c, i) => ({ ...c, sort_order: i })))
  }

  const typeDotColor = (type?: string) => {
    switch (type) {
      case "physical": return "bg-blue-500"
      case "service": return "bg-purple-500"
      case "digital": return "bg-green-500"
      case "fee": return "bg-orange-500"
      default: return "bg-gray-400"
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-muted-foreground" />
          <h3 className="text-sm font-medium text-foreground">Bundle Components</h3>
          {components.length > 0 && (
            <Badge variant="secondary" className="text-xs">
              {components.length} item{components.length !== 1 ? "s" : ""}
            </Badge>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPickerOpen(true)}
          className="gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Component
        </Button>
      </div>

      {components.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-muted-foreground/25 p-6 text-center">
          <Layers className="mx-auto h-8 w-8 text-muted-foreground/50" />
          <p className="mt-2 text-sm text-muted-foreground">
            No components added yet. Add products that make up this bundle.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPickerOpen(true)}
            className="mt-2"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add first component
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {components.map((comp, index) => (
            <div
              key={comp.component_product_id}
              className="flex items-center gap-2 rounded-lg border p-2.5 bg-card"
            >
              {/* Drag handle / reorder */}
              <div className="flex flex-col gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleMoveUp(index)}
                  disabled={index === 0}
                  className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                  title="Move up"
                >
                  <GripVertical className="h-3 w-3" />
                </button>
              </div>

              {/* Thumbnail */}
              {comp.thumbnail_path ? (
                <img
                  src={comp.thumbnail_path}
                  alt={comp.name || ""}
                  className="size-9 rounded-md object-cover shrink-0"
                />
              ) : (
                <div className="flex size-9 items-center justify-center rounded-md bg-muted shrink-0">
                  <Package className="h-4 w-4 text-muted-foreground" />
                </div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full shrink-0", typeDotColor(comp.type))} />
                  <p className="text-sm font-medium truncate">{comp.name || "Unknown product"}</p>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {comp.sku && <span>SKU: {comp.sku}</span>}
                  {comp.track_inventory === 1 && (
                    <span className={comp.stock_on_hand! <= 0 ? "text-red-500" : ""}>
                      Stock: {comp.stock_on_hand}
                    </span>
                  )}
                </div>
              </div>

              {/* Quantity */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs text-muted-foreground">×</span>
                <Input
                  type="number"
                  min="0.01"
                  step="any"
                  value={comp.quantity}
                  onChange={(e) => handleQuantityChange(index, parseFloat(e.target.value) || 1)}
                  className="w-16 h-8 text-center text-sm"
                />
              </div>

              {/* Warnings */}
              {comp.is_active === 0 && (
                <span title="Product is inactive">
                  <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                </span>
              )}

              {/* Remove */}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                onClick={() => handleRemoveComponent(index)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        When this bundle is added to an invoice, inventory will be deducted from each component product, not from the bundle itself.
      </p>

      {/* Component Picker Dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Bundle Component</DialogTitle>
            <DialogDescription>
              Select a product to add as a component of this bundle.
            </DialogDescription>
          </DialogHeader>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search products by name or SKU..."
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              className="pl-10"
              autoFocus
            />
          </div>

          <ScrollArea className="max-h-[360px]">
            {isLoading ? (
              <div className="py-8 text-center text-sm text-muted-foreground">Loading products...</div>
            ) : filteredPickerProducts.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                {pickerSearch ? "No matching products found." : "No available products to add."}
              </div>
            ) : (
              <div className="space-y-1">
                {filteredPickerProducts.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => handleAddComponent(product)}
                    className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-accent transition-colors"
                  >
                    {product.thumbnail_path || product.image_path ? (
                      <img
                        src={product.thumbnail_path || product.image_path || ""}
                        alt={product.name}
                        className="size-9 rounded-md object-cover shrink-0"
                      />
                    ) : (
                      <div className="flex size-9 items-center justify-center rounded-md bg-muted shrink-0">
                        <Package className="h-4 w-4 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className={cn("size-2 rounded-full shrink-0", typeDotColor(product.type))} />
                        <p className="text-sm font-medium truncate">{product.name}</p>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {product.sku && <span>SKU: {product.sku}</span>}
                        <span className="capitalize">{product.type}</span>
                        {product.track_inventory === 1 && (
                          <span>Stock: {product.stock_on_hand}</span>
                        )}
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {product.currency_code} {product.default_unit_price.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  )
}
