"use client"

import { cn } from "@/lib/utils"
import { Package, Wrench, Download, Receipt } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const typeConfig = {
  physical: {
    icon: Package,
    label: "Physical",
    bgClass: "bg-blue-500/10 dark:bg-blue-500/20",
    textClass: "text-blue-600 dark:text-blue-400",
    borderClass: "border-blue-200 dark:border-blue-800",
    description: "Physical goods that can be stocked and shipped",
    examples: ["Electronics", "Clothing", "Auto parts", "Office supplies", "Food items"],
  },
  // Legacy type mapping - treat 'product' as 'physical'
  product: {
    icon: Package,
    label: "Physical",
    bgClass: "bg-blue-500/10 dark:bg-blue-500/20",
    textClass: "text-blue-600 dark:text-blue-400",
    borderClass: "border-blue-200 dark:border-blue-800",
    description: "Physical goods that can be stocked and shipped",
    examples: ["Electronics", "Clothing", "Auto parts", "Office supplies", "Food items"],
  },
  service: {
    icon: Wrench,
    label: "Service",
    bgClass: "bg-purple-500/10 dark:bg-purple-500/20",
    textClass: "text-purple-600 dark:text-purple-400",
    borderClass: "border-purple-200 dark:border-purple-800",
    description: "Labor or professional services billed by time or project",
    examples: ["Consulting", "Repairs", "Installation", "Maintenance", "Design work"],
  },
  digital: {
    icon: Download,
    label: "Digital",
    bgClass: "bg-cyan-500/10 dark:bg-cyan-500/20",
    textClass: "text-cyan-600 dark:text-cyan-400",
    borderClass: "border-cyan-200 dark:border-cyan-800",
    description: "Downloadable files or digital content delivered electronically",
    examples: ["E-books", "Software", "Music/Audio", "Templates", "Online courses"],
  },
  fee: {
    icon: Receipt,
    label: "Fee",
    bgClass: "bg-amber-500/10 dark:bg-amber-500/20",
    textClass: "text-amber-600 dark:text-amber-400",
    borderClass: "border-amber-200 dark:border-amber-800",
    description: "Additional charges, surcharges, or administrative fees",
    examples: ["Shipping fee", "Rush fee", "Setup fee", "Late payment fee", "Processing fee"],
  },
}

type ProductType = keyof typeof typeConfig

interface ProductTypeBadgeProps {
  type: ProductType
  showTooltip?: boolean
  className?: string
}

export function ProductTypeBadge({ type, showTooltip = true, className }: ProductTypeBadgeProps) {
  const config = typeConfig[type] || typeConfig.physical
  const Icon = config.icon

  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
        "bg-background border-border text-foreground",
        className
      )}
    >
      <Icon className={cn("size-3", config.textClass)} />
      {config.label}
    </span>
  )

  if (!showTooltip) {
    return badge
  }

  return (
    <TooltipProvider>
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>
          {badge}
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs p-3 bg-popover text-popover-foreground border shadow-lg">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Icon className={cn("size-4", config.textClass)} />
              <span className="font-semibold text-foreground">{config.label}</span>
            </div>
            <p className="text-xs text-muted-foreground">{config.description}</p>
            <div className="pt-2 border-t border-border">
              <p className="text-xs font-medium text-foreground mb-1.5">Examples:</p>
              <div className="flex flex-wrap gap-1">
                {config.examples.map((example) => (
                  <span
                    key={example}
                    className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground"
                  >
                    {example}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
