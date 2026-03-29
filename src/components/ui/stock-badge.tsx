"use client"

import { cn } from "@/lib/utils"
import { Package, PackageX, PackageCheck, PackageMinus } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface StockBadgeProps {
  trackInventory: boolean
  stockOnHand: number
  lowStockThreshold?: number | null
  lowStockEnabled?: boolean
  showTooltip?: boolean
  className?: string
}

export function StockBadge({ 
  trackInventory, 
  stockOnHand, 
  lowStockThreshold,
  lowStockEnabled = true,
  showTooltip = true,
  className 
}: StockBadgeProps) {
  if (!trackInventory) {
    const badge = (
      <span
        className={cn(
          "inline-flex items-center gap-1 text-xs text-muted-foreground",
          className
        )}
      >
        <Package className="size-3.5" />
        <span>N/A</span>
      </span>
    )

    if (!showTooltip) return badge

    return (
      <TooltipProvider>
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            {badge}
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs bg-popover text-popover-foreground border shadow-lg">
            <p className="text-foreground">Inventory not tracked</p>
            <p className="text-muted-foreground text-[10px]">This item doesn&apos;t require stock management</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  const isOutOfStock = stockOnHand <= 0
  const isLowStock = lowStockEnabled && lowStockThreshold != null && stockOnHand > 0 && stockOnHand <= lowStockThreshold

  let Icon = PackageCheck
  let iconClass = "text-green-600 dark:text-green-400"
  let statusText = "In Stock"

  if (isOutOfStock) {
    Icon = PackageX
    iconClass = "text-red-500 dark:text-red-400"
    statusText = "Out of Stock"
  } else if (isLowStock) {
    Icon = PackageMinus
    iconClass = "text-amber-500 dark:text-amber-400"
    statusText = "Low Stock"
  }

  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium tabular-nums",
        className
      )}
    >
      <Icon className={cn("size-3.5", iconClass)} />
      <span className="text-foreground">{stockOnHand}</span>
    </span>
  )

  if (!showTooltip) return badge

  return (
    <TooltipProvider>
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          {badge}
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs bg-popover text-popover-foreground border shadow-lg">
          <div className="space-y-1">
            <p className="font-medium text-foreground">{statusText}</p>
            <p className="text-muted-foreground">{stockOnHand} units available</p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
