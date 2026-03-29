"use client"

import { Coins } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface TierBadgeProps {
  tierName: string
  discountPercentage?: number | null
  className?: string
  showDiscount?: boolean
}

const tierColors: Record<string, { icon: string }> = {
  standard: { icon: "text-slate-500" },
  silver: { icon: "text-slate-400" },
  gold: { icon: "text-amber-500" },
  wholesale: { icon: "text-emerald-600" },
  custom: { icon: "text-purple-500" },
}

export function TierBadge({ tierName, discountPercentage, className, showDiscount = true }: TierBadgeProps) {
  const tierKey = tierName.toLowerCase()
  const colors = tierColors[tierKey] || { icon: "text-gray-500" }

  const badgeContent = (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-gray-700",
        className
      )}
    >
      <Coins className={cn("h-3.5 w-3.5", colors.icon)} />
      <span>{tierName}</span>
    </div>
  )

  if (showDiscount && discountPercentage !== null && discountPercentage !== undefined) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            {badgeContent}
          </TooltipTrigger>
          <TooltipContent>
            <p>Discount: {discountPercentage}%</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return badgeContent
}
