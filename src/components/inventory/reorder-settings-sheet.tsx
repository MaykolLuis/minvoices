"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Loader2, Settings2, AlertTriangle, Info } from "lucide-react"
import { toast } from "sonner"

interface ReorderSettingsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  productId: string | null
  productName?: string
  productSku?: string | null
  initialEnabled?: boolean
  initialPoint?: number
  initialTarget?: number
  lowStockThreshold?: number | null
  reorderQuantity?: number | null
  onSaved?: () => void
}

export function ReorderSettingsSheet({
  open,
  onOpenChange,
  productId,
  productName,
  productSku,
  initialEnabled = false,
  initialPoint = 0,
  initialTarget = 0,
  lowStockThreshold,
  reorderQuantity,
  onSaved,
}: ReorderSettingsSheetProps) {
  const [enabled, setEnabled] = React.useState(initialEnabled)
  const [point, setPoint] = React.useState(String(initialPoint))
  const [target, setTarget] = React.useState(String(initialTarget))
  const [saving, setSaving] = React.useState(false)

  // When reorder_point is 0, default to low_stock_threshold if available
  const effectiveInitialPoint = initialPoint > 0 ? initialPoint : (lowStockThreshold ?? 0)
  // When reorder_target is 0, default to reorder_quantity (from product add/edit drawer) if available
  const effectiveInitialTarget = initialTarget > 0 ? initialTarget : (reorderQuantity ?? 0)

  // Sync when props change
  React.useEffect(() => {
    if (open) {
      setEnabled(initialEnabled)
      setPoint(String(effectiveInitialPoint))
      setTarget(String(effectiveInitialTarget))
    }
  }, [open, initialEnabled, effectiveInitialPoint, effectiveInitialTarget])

  const pointNum = parseFloat(point) || 0
  const targetNum = parseFloat(target) || 0
  const isMisconfigured = enabled && (targetNum <= pointNum || targetNum === 0)
  const hasChanges =
    enabled !== initialEnabled ||
    pointNum !== effectiveInitialPoint ||
    targetNum !== effectiveInitialTarget

  const handleSave = async () => {
    if (!productId) return
    setSaving(true)
    try {
      const res = await fetch(`/api/products/${productId}/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reorder_enabled: enabled,
          reorder_point: pointNum,
          reorder_target: targetNum,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err.error || "Failed to save")
        setSaving(false)
        return
      }
      toast.success("Reorder settings saved")
      onSaved?.()
      onOpenChange(false)
    } catch {
      toast.error("Failed to save reorder settings")
    }
    setSaving(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-md p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <Settings2 className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <SheetTitle className="truncate">{productName || "Product"}</SheetTitle>
              <SheetDescription className="truncate">
                {productSku ? `SKU: ${productSku} · ` : ""}Reorder settings
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Enable toggle */}
          <div className="flex items-center justify-between rounded-lg border px-4 py-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">Enable reorder suggestions</p>
              <p className="text-xs text-muted-foreground">
                Get notified when stock drops below the reorder point
              </p>
            </div>
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </div>

          {enabled && (
            <>
              <Separator />

              {/* Reorder Point */}
              <div className="space-y-2">
                <Label htmlFor="reorder-point" className="text-sm font-medium">
                  Reorder Point
                </Label>
                <Input
                  id="reorder-point"
                  type="number"
                  min="0"
                  step="1"
                  value={point}
                  onChange={(e) => setPoint(e.target.value)}
                  placeholder="e.g. 10"
                />
                <p className="text-xs text-muted-foreground">
                  When stock on hand reaches this level or below, a reorder is suggested.
                </p>
                {lowStockThreshold != null && lowStockThreshold > 0 && initialPoint === 0 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    Defaulted from low stock threshold ({lowStockThreshold}). You can adjust it above.
                  </p>
                )}
              </div>

              {/* Target Level */}
              <div className="space-y-2">
                <Label htmlFor="reorder-target" className="text-sm font-medium">
                  Target Level
                </Label>
                <Input
                  id="reorder-target"
                  type="number"
                  min="0"
                  step="1"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="e.g. 50"
                />
                <p className="text-xs text-muted-foreground">
                  The desired stock level after reordering.
                </p>
                {reorderQuantity != null && reorderQuantity > 0 && initialTarget === 0 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    Defaulted from reorder suggestion ({reorderQuantity}). You can adjust it above.
                  </p>
                )}
              </div>

              {/* Formula explanation */}
              <div className="rounded-lg border bg-muted/50 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Info className="size-3.5 text-blue-500" />
                  How it works
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <strong>Suggested order qty</strong> = Target Level − Stock on Hand
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A suggestion is generated when stock ≤ reorder point and target &gt; reorder point.
                </p>
                {pointNum > 0 && targetNum > pointNum && (
                  <div className="pt-1">
                    <Badge variant="outline" className="text-xs">
                      Example: If stock = {pointNum}, suggest ordering {targetNum - pointNum} units
                    </Badge>
                  </div>
                )}
              </div>

              {/* Misconfigured warning */}
              {isMisconfigured && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-3">
                  <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    Target level must be greater than reorder point and greater than 0.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex items-center justify-between bg-background">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || !hasChanges || (enabled && isMisconfigured)}
          >
            {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
            Save
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
