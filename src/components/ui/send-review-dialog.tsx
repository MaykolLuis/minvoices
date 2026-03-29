"use client"

import * as React from "react"
import {
  UserX,
  UserCheck,
  PackageX,
  PackagePlus,
  AlertTriangle,
  Send,
  Loader2,
  Check,
  Package,
  User,
  Info,
  MapPin,
  ChevronDown,
  Layers,
  SplitSquareVertical,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { cn } from "@/lib/utils"

export interface SendReviewLineItem {
  id: string
  description: string
  quantity: number
  unit_price: number
  total: number
  product_id?: string | null
  item_name?: string | null
  sku_snapshot?: string | null
  unit_label?: string | null
  tax_rate_id?: string | null
  tax_rate_snapshot: number
  tax_amount: number
  discount_amount: number
  line_total: number
  bundle_id?: string | null
}

interface LocationBalance {
  location_id: string
  location_name: string
  quantity: number
}

interface InventoryInfo {
  product_id: string
  product_name: string
  track_inventory: boolean
  stock_on_hand: number
  locations: LocationBalance[]
}

interface BundleComponentImpact {
  bundle_name: string
  bundle_qty: number
  components: {
    product_id: string
    product_name: string
    quantity: number // per-bundle qty
    total_qty: number // bundle_qty * quantity
    track_inventory: boolean
    stock_on_hand: number
    locations: LocationBalance[]
  }[]
}

interface SendReviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  // Client info
  clientName: string
  clientEmail: string
  clientAddress: string
  selectedClientId: string
  // Items
  items: SendReviewLineItem[]
  // Currency
  currencyCode: string
  // Callbacks
  onSaveClient: () => Promise<string | null>
  onSaveProducts: (itemIds: string[]) => Promise<{ itemId: string; productId: string }[]>
  onSend: (stockSelections?: Record<string, string | Array<{ location_id: string; qty: number }>>) => Promise<void>
}

type SectionStatus = "pending" | "done" | "skipped"

export function SendReviewDialog({
  open,
  onOpenChange,
  clientName,
  clientEmail,
  clientAddress,
  selectedClientId,
  items,
  currencyCode,
  onSaveClient,
  onSaveProducts,
  onSend,
}: SendReviewDialogProps) {
  const [isSending, setIsSending] = React.useState(false)
  const [isSavingClient, setIsSavingClient] = React.useState(false)
  const [isSavingProducts, setIsSavingProducts] = React.useState(false)
  const [clientStatus, setClientStatus] = React.useState<SectionStatus>("pending")
  const [productsStatus, setProductsStatus] = React.useState<SectionStatus>("pending")
  const [inventoryInfo, setInventoryInfo] = React.useState<InventoryInfo[]>([])
  const [inventoryLoaded, setInventoryLoaded] = React.useState(false)
  const [stockSelections, setStockSelections] = React.useState<Record<string, string>>({})
  // Track which products are set to auto-split mode
  const [splitMode, setSplitMode] = React.useState<Record<string, boolean>>({})

  const [bundleImpacts, setBundleImpacts] = React.useState<BundleComponentImpact[]>([])

  const validItems = items.filter(i => i.description.trim())
  const hasUnlinkedClient = !selectedClientId && clientName.trim().length > 0
  const bundleItems = validItems.filter(i => i.bundle_id)
  const customItems = validItems.filter(i => !i.product_id && !i.bundle_id)
  const hasCustomItems = customItems.length > 0
  const linkedItems = validItems.filter(i => i.product_id)

  // Fetch inventory info for linked products + bundle components when dialog opens
  React.useEffect(() => {
    if (!open) {
      // Reset state when dialog closes
      setClientStatus("pending")
      setProductsStatus("pending")
      setInventoryInfo([])
      setInventoryLoaded(false)
      setStockSelections({})
      setSplitMode({})
      setBundleImpacts([])
      return
    }

    const fetchAll = async () => {
      const info: InventoryInfo[] = []
      const initialSelections: Record<string, string> = {}

      // Fetch linked product inventory
      if (linkedItems.length > 0) {
        const uniqueProductIds = [...new Set(linkedItems.map(i => i.product_id!))]
        const [productResults, balanceResults] = await Promise.all([
          Promise.all(
            uniqueProductIds.map(id =>
              fetch(`/api/products/${id}`).then(r => r.ok ? r.json() : null).catch(() => null)
            )
          ),
          Promise.all(
            uniqueProductIds.map(id =>
              fetch(`/api/inventory-stock?productId=${id}`).then(r => r.ok ? r.json() : null).catch(() => null)
            )
          ),
        ])
        for (let i = 0; i < uniqueProductIds.length; i++) {
          const data = productResults[i]
          const p = data?.product || data
          if (!p?.id) continue
          const isPhysical = p.type === "physical" || p.type === "product"
          const balData = balanceResults[i]
          const locs: LocationBalance[] = (balData?.balances || [])
            .filter((b: any) => b.quantity > 0)
            .map((b: any) => ({
              location_id: b.location_id,
              location_name: b.location_name || "Unknown",
              quantity: b.quantity,
            }))
          info.push({
            product_id: p.id,
            product_name: p.name,
            track_inventory: isPhysical && (p.track_inventory === 1 || p.track_inventory === true),
            stock_on_hand: p.stock_on_hand ?? 0,
            locations: locs,
          })
          if (locs.length > 0) {
            const best = locs.reduce((a, b) => a.quantity >= b.quantity ? a : b)
            initialSelections[p.id] = best.location_id
          }
        }
      }

      // Fetch bundle component inventory
      const impacts: BundleComponentImpact[] = []
      for (const bItem of bundleItems) {
        try {
          const bundleRes = await fetch(`/api/bundles/${bItem.bundle_id}`).then(r => r.ok ? r.json() : null).catch(() => null)
          const bundle = bundleRes?.bundle
          if (!bundle?.components?.length) continue

          const compProductIds = bundle.components.map((c: any) => c.product_id) as string[]
          const [compProducts, compBalances] = await Promise.all([
            Promise.all(compProductIds.map((id: string) =>
              fetch(`/api/products/${id}`).then(r => r.ok ? r.json() : null).catch(() => null)
            )),
            Promise.all(compProductIds.map((id: string) =>
              fetch(`/api/inventory-stock?productId=${id}`).then(r => r.ok ? r.json() : null).catch(() => null)
            )),
          ])

          const impact: BundleComponentImpact = {
            bundle_name: bItem.description || bundle.name,
            bundle_qty: bItem.quantity,
            components: [],
          }

          for (let ci = 0; ci < compProductIds.length; ci++) {
            const comp = bundle.components[ci]
            const pData = compProducts[ci]
            const p = pData?.product || pData
            if (!p?.id) continue
            const isPhysical = p.type === "physical" || p.type === "product"
            const balData = compBalances[ci]
            const locs: LocationBalance[] = (balData?.balances || [])
              .filter((b: any) => b.quantity > 0)
              .map((b: any) => ({
                location_id: b.location_id,
                location_name: b.location_name || "Unknown",
                quantity: b.quantity,
              }))

            impact.components.push({
              product_id: p.id,
              product_name: comp.product_name || p.name,
              quantity: comp.quantity,
              total_qty: comp.quantity * bItem.quantity,
              track_inventory: isPhysical && (p.track_inventory === 1 || p.track_inventory === true),
              stock_on_hand: p.stock_on_hand ?? 0,
              locations: locs,
            })

            if (locs.length > 0 && !initialSelections[p.id]) {
              const best = locs.reduce((a, b) => a.quantity >= b.quantity ? a : b)
              initialSelections[p.id] = best.location_id
            }
          }
          impacts.push(impact)
        } catch {
          // Skip bundle if fetch fails
        }
      }

      setInventoryInfo(info)
      setBundleImpacts(impacts)
      setStockSelections(initialSelections)
      setInventoryLoaded(true)
    }

    fetchAll()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Compute inventory impact
  const noTrackingItems = linkedItems.filter(i => {
    const info = inventoryInfo.find(inv => inv.product_id === i.product_id)
    return info && !info.track_inventory
  })
  const noProductItems = customItems // items without product_id won't trigger inventory
  const willNotAdjust = [...noProductItems, ...noTrackingItems]
  const willAdjust = linkedItems.filter(i => {
    const info = inventoryInfo.find(inv => inv.product_id === i.product_id)
    return info && info.track_inventory
  })

  const hasIssues = hasUnlinkedClient || hasCustomItems || willNotAdjust.length > 0
  // If nothing to review, this dialog shouldn't have been opened, but handle gracefully

  const handleSaveClient = async () => {
    setIsSavingClient(true)
    try {
      const result = await onSaveClient()
      if (result) {
        setClientStatus("done")
      }
    } catch {
      // Error handled by parent
    } finally {
      setIsSavingClient(false)
    }
  }

  const handleSkipClient = () => {
    setClientStatus("skipped")
  }

  const handleSaveProducts = async () => {
    setIsSavingProducts(true)
    try {
      const itemIds = customItems.map(i => i.id)
      const results = await onSaveProducts(itemIds)
      if (results.length > 0) {
        setProductsStatus("done")
      }
    } catch {
      // Error handled by parent
    } finally {
      setIsSavingProducts(false)
    }
  }

  const handleSkipProducts = () => {
    setProductsStatus("skipped")
  }

  // Compute auto-split for a product: distribute qty across locations starting from preferred
  const computeSplit = React.useCallback(
    (productId: string, requiredQty: number, locations: LocationBalance[], preferredLocId?: string) => {
      const sorted = [...locations].filter(l => l.quantity > 0).sort((a, b) => {
        if (a.location_id === preferredLocId) return -1
        if (b.location_id === preferredLocId) return 1
        return b.quantity - a.quantity
      })
      let remaining = requiredQty
      const splits: Array<{ location_id: string; qty: number }> = []
      for (const loc of sorted) {
        if (remaining <= 0) break
        const take = Math.min(loc.quantity, remaining)
        splits.push({ location_id: loc.location_id, qty: take })
        remaining -= take
      }
      return splits
    },
    []
  )

  // For each tracked product, determine if it needs a split
  const getProductNeedsSplit = React.useCallback(
    (productId: string, requiredQty: number) => {
      const info = inventoryInfo.find(inv => inv.product_id === productId)
      if (!info) return false
      const selectedLocId = stockSelections[productId]
      const selectedLoc = info.locations.find(l => l.location_id === selectedLocId)
      if (!selectedLoc || selectedLoc.quantity >= requiredQty) return false
      const totalAvailable = info.locations.reduce((s, l) => s + Math.max(0, l.quantity), 0)
      return totalAvailable >= requiredQty
    },
    [inventoryInfo, stockSelections]
  )

  // Also check bundle components
  const getBundleCompNeedsSplit = React.useCallback(
    (productId: string, requiredQty: number) => {
      for (const impact of bundleImpacts) {
        const comp = impact.components.find(c => c.product_id === productId)
        if (comp && comp.track_inventory) {
          const selectedLocId = stockSelections[productId]
          const selectedLoc = comp.locations.find(l => l.location_id === selectedLocId)
          if (!selectedLoc || selectedLoc.quantity >= requiredQty) return false
          const totalAvailable = comp.locations.reduce((s, l) => s + Math.max(0, l.quantity), 0)
          return totalAvailable >= requiredQty
        }
      }
      return false
    },
    [bundleImpacts, stockSelections]
  )

  const handleSend = async () => {
    setIsSending(true)
    try {
      // Build final selections with auto-splits where needed
      const finalSelections: Record<string, string | Array<{ location_id: string; qty: number }>> = {}
      let hasSelections = false

      for (const [productId, locId] of Object.entries(stockSelections)) {
        hasSelections = true
        // Check if this product needs splitting
        const info = inventoryInfo.find(inv => inv.product_id === productId)
        // Find required qty from willAdjust items or bundle components
        let requiredQty = 0
        const adjustItem = willAdjust.find(i => i.product_id === productId)
        if (adjustItem) {
          requiredQty = adjustItem.quantity
        } else {
          for (const impact of bundleImpacts) {
            const comp = impact.components.find(c => c.product_id === productId)
            if (comp) { requiredQty = comp.total_qty; break }
          }
        }

        const selectedLoc = info?.locations.find(l => l.location_id === locId)
        const needsSplit = selectedLoc && selectedLoc.quantity < requiredQty
        const totalAvailable = info ? info.locations.reduce((s, l) => s + Math.max(0, l.quantity), 0) : 0

        if ((needsSplit || splitMode[productId]) && totalAvailable >= requiredQty && info) {
          // Auto-split across locations
          finalSelections[productId] = computeSplit(productId, requiredQty, info.locations, locId)
        } else {
          finalSelections[productId] = locId
        }
      }

      await onSend(hasSelections ? finalSelections : undefined)
    } catch {
      // Error handled by parent
    } finally {
      setIsSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="size-5" />
            Send Review
          </DialogTitle>
          <DialogDescription>
            Review the following before sending invoice. These are recommendations, not blockers.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          {/* Section 1: Client */}
          {hasUnlinkedClient && (
            <div className={cn(
              "rounded-lg border p-4 space-y-3",
              clientStatus === "done" ? "border-green-500/30 bg-green-500/10" :
              clientStatus === "skipped" ? "border-muted bg-muted/30" : "border-amber-500/30 bg-amber-500/10"
            )}>
              <div className="flex items-start gap-3">
                {clientStatus === "done" ? (
                  <UserCheck className="size-5 text-green-600 shrink-0 mt-0.5" />
                ) : (
                  <UserX className="size-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">
                    {clientStatus === "done"
                      ? "Client saved & linked"
                      : clientStatus === "skipped"
                      ? "Client not saved"
                      : "Client not in your contacts"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {clientStatus === "done"
                      ? `"${clientName}" has been saved and linked to this invoice.`
                      : clientStatus === "skipped"
                      ? "Invoice will be sent without linking to a saved client."
                      : `"${clientName}" is not saved as a contact. Saving enables purchase history, analytics, and faster future invoicing.`}
                  </p>
                  {clientEmail && clientStatus === "pending" && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      De-duplication by email: <span className="font-medium">{clientEmail}</span>
                    </p>
                  )}
                </div>
              </div>
              {clientStatus === "pending" && (
                <div className="flex gap-2 ml-8">
                  <Button
                    size="sm"
                    variant="default"
                    onClick={handleSaveClient}
                    disabled={isSavingClient}
                    className="h-7 text-xs"
                  >
                    {isSavingClient ? (
                      <Loader2 className="mr-1.5 size-3 animate-spin" />
                    ) : (
                      <UserCheck className="mr-1.5 size-3" />
                    )}
                    Save client & link
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleSkipClient}
                    className="h-7 text-xs text-muted-foreground"
                  >
                    Send without saving
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Section 2: Custom Items */}
          {hasCustomItems && (
            <div className={cn(
              "rounded-lg border p-4 space-y-3",
              productsStatus === "done" ? "border-green-500/30 bg-green-500/10" :
              productsStatus === "skipped" ? "border-muted bg-muted/30" : "border-amber-500/30 bg-amber-500/10"
            )}>
              <div className="flex items-start gap-3">
                {productsStatus === "done" ? (
                  <PackagePlus className="size-5 text-green-600 shrink-0 mt-0.5" />
                ) : (
                  <PackageX className="size-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">
                    {productsStatus === "done"
                      ? "Items saved as products"
                      : productsStatus === "skipped"
                      ? "Items kept as one-off"
                      : `${customItems.length} custom item${customItems.length > 1 ? "s" : ""} not linked to products`}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {productsStatus === "done"
                      ? "Custom items have been saved to your product catalog."
                      : productsStatus === "skipped"
                      ? "Items will remain as one-off entries without product tracking."
                      : "These items won't appear in product sales reports or trigger inventory movements."}
                  </p>
                  {productsStatus === "pending" && (
                    <div className="mt-2 space-y-1">
                      {customItems.map(item => (
                        <div key={item.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Package className="size-3 shrink-0" />
                          <span className="truncate">{item.description}</span>
                          <span className="text-muted-foreground/60 shrink-0">
                            ×{item.quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {productsStatus === "pending" && (
                <div className="flex gap-2 ml-8">
                  <Button
                    size="sm"
                    variant="default"
                    onClick={handleSaveProducts}
                    disabled={isSavingProducts}
                    className="h-7 text-xs"
                  >
                    {isSavingProducts ? (
                      <Loader2 className="mr-1.5 size-3 animate-spin" />
                    ) : (
                      <PackagePlus className="mr-1.5 size-3" />
                    )}
                    Save to Products & link
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleSkipProducts}
                    className="h-7 text-xs text-muted-foreground"
                  >
                    Keep one-off
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Section 3: Inventory Impact */}
          {inventoryLoaded && (willAdjust.length > 0 || willNotAdjust.length > 0 || bundleImpacts.length > 0) && (
            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex items-start gap-3">
                <Info className="size-5 text-blue-500 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">Inventory impact</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Summary of how stock will be affected when this invoice is sent.
                  </p>

                  {willAdjust.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-green-600 dark:text-green-400 mb-1.5 flex items-center gap-1.5">
                        <Check className="size-3" />
                        Stock will decrease ({willAdjust.length})
                      </p>
                      <div className="space-y-2">
                        {willAdjust.map(item => {
                          const info = inventoryInfo.find(inv => inv.product_id === item.product_id)
                          const hasMultipleLocations = info && info.locations.length > 1
                          const selectedLocId = item.product_id ? stockSelections[item.product_id] : undefined
                          const selectedLoc = info?.locations.find(l => l.location_id === selectedLocId)
                          return (
                            <div key={item.id} className="space-y-1">
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span className="truncate mr-2">{item.item_name || item.description}</span>
                                <span className="shrink-0">
                                  −{item.quantity}
                                  {info && (
                                    <span className="text-muted-foreground/60 ml-1">
                                      ({info.stock_on_hand} → {info.stock_on_hand - item.quantity})
                                    </span>
                                  )}
                                </span>
                              </div>
                              {info && info.locations.length === 1 && (
                                <div className="flex items-center gap-1 text-[10px] text-muted-foreground/70 ml-1">
                                  <MapPin className="size-2.5" />
                                  {info.locations[0].location_name}
                                  <span className="text-muted-foreground/50">({info.locations[0].quantity} available)</span>
                                </div>
                              )}
                              {hasMultipleLocations && (
                                <>
                                  <LocationCombobox
                                    locations={info!.locations}
                                    selectedId={selectedLocId}
                                    requiredQty={item.quantity}
                                    onSelect={(val) => setStockSelections(prev => ({ ...prev, [item.product_id!]: val }))}
                                  />
                                  {/* Auto-split indicator when selected location is insufficient but total is enough */}
                                  {getProductNeedsSplit(item.product_id!, item.quantity) && (
                                    <div className="ml-1 mt-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 p-2 space-y-1.5">
                                      <div className="flex items-center gap-1.5 text-[11px] text-blue-700 dark:text-blue-300">
                                        <SplitSquareVertical className="size-3 shrink-0" />
                                        <span className="font-medium">Will auto-split across locations</span>
                                      </div>
                                      <div className="space-y-0.5">
                                        {computeSplit(item.product_id!, item.quantity, info!.locations, selectedLocId).map(s => {
                                          const loc = info!.locations.find(l => l.location_id === s.location_id)
                                          return (
                                            <div key={s.location_id} className="flex items-center justify-between text-[10px] text-muted-foreground">
                                              <span className="flex items-center gap-1"><MapPin className="size-2.5" />{loc?.location_name}</span>
                                              <span>−{s.qty}</span>
                                            </div>
                                          )
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Bundle component stock impact */}
                  {bundleImpacts.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 mb-1.5 flex items-center gap-1.5">
                        <Layers className="size-3" />
                        Bundle components ({bundleImpacts.reduce((s, b) => s + b.components.filter(c => c.track_inventory).length, 0)})
                      </p>
                      <div className="space-y-3">
                        {bundleImpacts.map((impact, bi) => (
                          <div key={bi} className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs">
                              <Layers className="size-3 text-indigo-500 shrink-0" />
                              <span className="font-medium truncate">{impact.bundle_name}</span>
                              <span className="text-muted-foreground shrink-0">×{impact.bundle_qty}</span>
                            </div>
                            <div className="ml-4 space-y-1.5">
                              {impact.components.map((comp, ci) => {
                                const selectedLocId = stockSelections[comp.product_id]
                                const selectedLoc = comp.locations.find(l => l.location_id === selectedLocId)
                                return (
                                  <div key={ci} className="space-y-1">
                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                      <span className="truncate mr-2">↳ {comp.product_name}</span>
                                      <span className="shrink-0">
                                        {comp.track_inventory ? (
                                          <>
                                            −{comp.total_qty}
                                            <span className="text-muted-foreground/60 ml-1">
                                              ({comp.stock_on_hand} → {comp.stock_on_hand - comp.total_qty})
                                            </span>
                                          </>
                                        ) : (
                                          <Badge variant="outline" className="text-[10px] h-4">no tracking</Badge>
                                        )}
                                      </span>
                                    </div>
                                    {comp.track_inventory && comp.locations.length === 1 && (
                                      <div className="flex items-center gap-1 text-[10px] text-muted-foreground/70 ml-1">
                                        <MapPin className="size-2.5" />
                                        {comp.locations[0].location_name}
                                        <span className="text-muted-foreground/50">({comp.locations[0].quantity} available)</span>
                                      </div>
                                    )}
                                    {comp.track_inventory && comp.locations.length > 1 && (
                                      <>
                                        <LocationCombobox
                                          locations={comp.locations}
                                          selectedId={selectedLocId}
                                          requiredQty={comp.total_qty}
                                          onSelect={(val) => setStockSelections(prev => ({ ...prev, [comp.product_id]: val }))}
                                        />
                                        {(() => {
                                          const selLoc = comp.locations.find(l => l.location_id === selectedLocId)
                                          const needsSplit = selLoc && selLoc.quantity < comp.total_qty
                                          const totalAvail = comp.locations.reduce((s, l) => s + Math.max(0, l.quantity), 0)
                                          if (needsSplit && totalAvail >= comp.total_qty) {
                                            const splits = computeSplit(comp.product_id, comp.total_qty, comp.locations, selectedLocId)
                                            return (
                                              <div className="ml-1 mt-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 p-2 space-y-1.5">
                                                <div className="flex items-center gap-1.5 text-[11px] text-blue-700 dark:text-blue-300">
                                                  <SplitSquareVertical className="size-3 shrink-0" />
                                                  <span className="font-medium">Will auto-split across locations</span>
                                                </div>
                                                <div className="space-y-0.5">
                                                  {splits.map(s => {
                                                    const loc = comp.locations.find(l => l.location_id === s.location_id)
                                                    return (
                                                      <div key={s.location_id} className="flex items-center justify-between text-[10px] text-muted-foreground">
                                                        <span className="flex items-center gap-1"><MapPin className="size-2.5" />{loc?.location_name}</span>
                                                        <span>−{s.qty}</span>
                                                      </div>
                                                    )
                                                  })}
                                                </div>
                                              </div>
                                            )
                                          }
                                          return null
                                        })()}
                                      </>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {willNotAdjust.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-amber-600 dark:text-amber-400 mb-1.5 flex items-center gap-1.5">
                        <AlertTriangle className="size-3" />
                        No stock movement ({willNotAdjust.length})
                      </p>
                      <div className="space-y-1">
                        {willNotAdjust.map(item => {
                          const reason = !item.product_id
                            ? "no linked product"
                            : "inventory tracking off"
                          return (
                            <div key={item.id} className="flex items-center justify-between text-xs text-muted-foreground">
                              <span className="truncate mr-2">{item.item_name || item.description}</span>
                              <Badge variant="outline" className="text-[10px] h-4 shrink-0">{reason}</Badge>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* No issues at all */}
          {!hasUnlinkedClient && !hasCustomItems && inventoryLoaded && willNotAdjust.length === 0 && (
            <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-4">
              <div className="flex items-start gap-3">
                <Check className="size-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-green-700 dark:text-green-300">Everything looks good</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Client is linked, all items are products, and inventory will be adjusted.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <Separator />

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSending}>
            Cancel
          </Button>
          <Button onClick={handleSend} disabled={isSending}>
            {isSending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Send className="mr-2 size-4" />
            )}
            Send now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Searchable location combobox for stock deduction
function LocationCombobox({
  locations,
  selectedId,
  requiredQty,
  onSelect,
}: {
  locations: LocationBalance[]
  selectedId?: string
  requiredQty: number
  onSelect: (locationId: string) => void
}) {
  const [open, setOpen] = React.useState(false)
  const selected = locations.find(l => l.location_id === selectedId)

  return (
    <div className="ml-1 space-y-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex h-7 w-full items-center justify-between rounded-md border border-input bg-background px-2 text-[11px] ring-offset-background",
              "hover:bg-accent hover:text-accent-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            )}
          >
            <div className="flex items-center gap-1 truncate">
              <MapPin className="size-3 text-muted-foreground shrink-0" />
              {selected ? (
                <>
                  <span className="truncate">{selected.location_name}</span>
                  <span className={cn(
                    "text-[10px] shrink-0",
                    selected.quantity >= requiredQty ? "text-green-600" : "text-amber-600"
                  )}>
                    ({selected.quantity} available)
                  </span>
                </>
              ) : (
                <span className="text-muted-foreground">Select location</span>
              )}
            </div>
            <ChevronDown className="size-3 text-muted-foreground shrink-0 ml-1" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
          <Command>
            <CommandInput placeholder="Search locations..." className="h-8 text-xs" />
            <CommandList>
              <CommandEmpty className="py-2 text-center text-xs text-muted-foreground">No locations found</CommandEmpty>
              {locations.map(loc => (
                <CommandItem
                  key={loc.location_id}
                  value={loc.location_name}
                  onSelect={() => { onSelect(loc.location_id); setOpen(false) }}
                  className="text-xs"
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <div className="flex items-center gap-1.5 truncate">
                      {loc.location_id === selectedId && <Check className="size-3 text-primary shrink-0" />}
                      <span className="truncate">{loc.location_name}</span>
                    </div>
                    <span className={cn(
                      "text-[10px] shrink-0",
                      loc.quantity >= requiredQty ? "text-green-600" : "text-amber-600"
                    )}>
                      ({loc.quantity} available)
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selected && selected.quantity < requiredQty && (
        <p className="text-[10px] text-amber-600 flex items-center gap-1">
          <AlertTriangle className="size-2.5" />
          Insufficient stock at this location
        </p>
      )}
    </div>
  )
}
