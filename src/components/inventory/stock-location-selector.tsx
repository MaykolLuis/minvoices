"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageLoader } from "@/components/ui/page-loader"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Loader2, Package, MapPin, AlertTriangle, CheckCircle2, SplitSquareVertical } from "lucide-react"
import { cn } from "@/lib/utils"

interface ProductLocationOption {
  product_id: string
  product_name: string
  sku: string | null
  required_qty: number
  total_available: number
  needs_split: boolean
  locations: { location_id: string; location_name: string; available: number }[]
  suggested_location_id: string | null
}

export type StockSelectionsResult = Record<string, string | Array<{ location_id: string; qty: number }>>

interface StockLocationSelectorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceNumber: string
  /** Called when user confirms; receives map of product_id → location_id (single) or array of {location_id, qty} (split) */
  onConfirm: (selections: StockSelectionsResult) => void
  /** Fetched product data with location options */
  products: ProductLocationOption[]
  isLoading?: boolean
  isSubmitting?: boolean
}

export function StockLocationSelector({
  open,
  onOpenChange,
  invoiceNumber,
  onConfirm,
  products,
  isLoading,
  isSubmitting,
}: StockLocationSelectorProps) {
  // Single-location selections: product_id → location_id
  const [singleSelections, setSingleSelections] = React.useState<Record<string, string>>({})
  // Multi-location splits: product_id → { location_id → qty }
  const [splitSelections, setSplitSelections] = React.useState<Record<string, Record<string, number>>>({})

  // Initialize selections from suggestions when products load
  React.useEffect(() => {
    if (products.length > 0) {
      const initSingle: Record<string, string> = {}
      const initSplit: Record<string, Record<string, number>> = {}
      for (const p of products) {
        if (p.needs_split) {
          // Auto-distribute: fill from highest available first
          const sorted = [...p.locations].filter(l => l.available > 0).sort((a, b) => b.available - a.available)
          let remaining = p.required_qty
          const dist: Record<string, number> = {}
          for (const loc of sorted) {
            if (remaining <= 0) break
            const take = Math.min(loc.available, remaining)
            dist[loc.location_id] = take
            remaining -= take
          }
          initSplit[p.product_id] = dist
        } else {
          initSingle[p.product_id] = p.suggested_location_id || p.locations[0]?.location_id || ""
        }
      }
      setSingleSelections(initSingle)
      setSplitSelections(initSplit)
    }
  }, [products])

  const handleSingleSelect = (productId: string, locationId: string) => {
    setSingleSelections(prev => ({ ...prev, [productId]: locationId }))
  }

  const handleSplitChange = (productId: string, locationId: string, qty: number) => {
    setSplitSelections(prev => ({
      ...prev,
      [productId]: { ...(prev[productId] || {}), [locationId]: qty },
    }))
  }

  // Build validation per product
  const validationResults = products.map(p => {
    if (p.needs_split) {
      const splits = splitSelections[p.product_id] || {}
      const totalAssigned = Object.values(splits).reduce((s, v) => s + (v || 0), 0)
      // Check each location doesn't exceed available
      const locationErrors: string[] = []
      for (const [locId, qty] of Object.entries(splits)) {
        if (qty <= 0) continue
        const loc = p.locations.find(l => l.location_id === locId)
        if (loc && qty > loc.available) {
          locationErrors.push(`${loc.location_name}: assigned ${qty}, only ${loc.available} available`)
        }
      }
      const isExact = totalAssigned === p.required_qty
      return {
        productId: p.product_id,
        hasError: !isExact || locationErrors.length > 0,
        message: locationErrors.length > 0
          ? locationErrors.join("; ")
          : !isExact
            ? `Assigned ${totalAssigned} of ${p.required_qty} required`
            : "",
        totalAssigned,
      }
    } else {
      const selectedLocId = singleSelections[p.product_id]
      if (!selectedLocId) {
        return { productId: p.product_id, hasError: true, message: "No location selected", totalAssigned: 0 }
      }
      const loc = p.locations.find(l => l.location_id === selectedLocId)
      if (loc && loc.available < p.required_qty) {
        return {
          productId: p.product_id,
          hasError: true,
          message: `Insufficient stock (${loc.available} available, ${p.required_qty} needed)`,
          totalAssigned: 0,
        }
      }
      return { productId: p.product_id, hasError: false, message: "", totalAssigned: p.required_qty }
    }
  })

  const hasErrors = validationResults.some(v => v.hasError)

  const handleConfirm = () => {
    if (hasErrors) return
    const result: StockSelectionsResult = {}
    for (const p of products) {
      if (p.needs_split) {
        const splits = splitSelections[p.product_id] || {}
        result[p.product_id] = Object.entries(splits)
          .filter(([, qty]) => qty > 0)
          .map(([location_id, qty]) => ({ location_id, qty }))
      } else {
        result[p.product_id] = singleSelections[p.product_id]
      }
    }
    onConfirm(result)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Confirm Stock Locations</DialogTitle>
          <DialogDescription>
            Select which location to deduct stock from for each product on invoice{" "}
            <span className="font-medium">{invoiceNumber}</span>.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <PageLoader message="Loading products..." />
        ) : products.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            No tracked products on this invoice. Stock deduction is not needed.
          </div>
        ) : (
          <div className="space-y-4 py-2">
            {products.map(product => {
              const validation = validationResults.find(v => v.productId === product.product_id)
              const hasError = validation?.hasError

              return (
                <div
                  key={product.product_id}
                  className={cn(
                    "rounded-lg border p-3 space-y-2.5",
                    hasError ? "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-900/10" : ""
                  )}
                >
                  {/* Product header */}
                  <div className="flex items-center gap-2">
                    <Package className="size-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{product.product_name}</p>
                      {product.sku && (
                        <p className="text-xs text-muted-foreground">{product.sku}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {product.needs_split && (
                        <Badge variant="secondary" className="text-[10px] gap-1">
                          <SplitSquareVertical className="size-3" /> Split
                        </Badge>
                      )}
                      <Badge variant="outline" className="text-xs">
                        Need: {product.required_qty}
                      </Badge>
                    </div>
                  </div>

                  {product.needs_split ? (
                    /* ── Multi-location split UI ── */
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">
                        Distribute across locations (total must equal {product.required_qty})
                      </Label>
                      <div className="space-y-1.5">
                        {product.locations.filter(l => l.available > 0).map(loc => {
                          const currentQty = splitSelections[product.product_id]?.[loc.location_id] || 0
                          const exceedsAvailable = currentQty > loc.available
                          return (
                            <div key={loc.location_id} className="flex items-center gap-2">
                              <MapPin className="size-3 text-muted-foreground shrink-0" />
                              <span className="text-sm min-w-0 flex-1 truncate">{loc.location_name}</span>
                              <span className={cn(
                                "text-xs shrink-0 w-16 text-right",
                                loc.available > 0 ? "text-muted-foreground" : "text-red-500"
                              )}>
                                avail: {loc.available}
                              </span>
                              <Input
                                type="number"
                                min={0}
                                max={loc.available}
                                value={currentQty}
                                onChange={e => handleSplitChange(product.product_id, loc.location_id, Math.max(0, parseInt(e.target.value) || 0))}
                                className={cn("h-8 w-20 text-sm text-right", exceedsAvailable && "border-red-500")}
                              />
                            </div>
                          )
                        })}
                      </div>
                      {/* Split summary */}
                      <div className="flex items-center justify-between text-xs pt-1 border-t">
                        <span className="text-muted-foreground">Total assigned</span>
                        <span className={cn(
                          "font-medium",
                          validation?.totalAssigned === product.required_qty
                            ? "text-green-600"
                            : "text-amber-600"
                        )}>
                          {validation?.totalAssigned || 0} / {product.required_qty}
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* ── Single location select UI ── */
                    <>
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">Deduct from</Label>
                        <Select
                          value={singleSelections[product.product_id] || ""}
                          onValueChange={val => handleSingleSelect(product.product_id, val)}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue placeholder="Select location" />
                          </SelectTrigger>
                          <SelectContent>
                            {product.locations.map(loc => (
                              <SelectItem key={loc.location_id} value={loc.location_id}>
                                <div className="flex items-center gap-2">
                                  <MapPin className="size-3 text-muted-foreground" />
                                  <span>{loc.location_name}</span>
                                  <span className={cn(
                                    "text-xs ml-auto",
                                    loc.available >= product.required_qty
                                      ? "text-green-600"
                                      : loc.available > 0
                                        ? "text-amber-600"
                                        : "text-muted-foreground"
                                  )}>
                                    ({loc.available} available)
                                  </span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Status indicator for single */}
                      {singleSelections[product.product_id] && (() => {
                        const loc = product.locations.find(l => l.location_id === singleSelections[product.product_id])
                        const ok = loc && loc.available >= product.required_qty
                        return (
                          <div className="flex items-center gap-1.5 text-xs">
                            {ok ? (
                              <>
                                <CheckCircle2 className="size-3.5 text-green-600" />
                                <span className="text-green-600">Sufficient stock ({loc.available} available)</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="size-3.5 text-amber-600" />
                                <span className="text-amber-600">{validation?.message}</span>
                              </>
                            )}
                          </div>
                        )
                      })()}
                    </>
                  )}

                  {/* Error message for split */}
                  {product.needs_split && hasError && validation?.message && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <AlertTriangle className="size-3.5 text-amber-600 shrink-0" />
                      <span className="text-amber-600">{validation.message}</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={isSubmitting || hasErrors || isLoading || products.length === 0}
          >
            {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
            Confirm & Send
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
