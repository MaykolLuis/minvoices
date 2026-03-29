"use client"

import { cn } from "@/lib/utils"
import { Folder, FolderOpen } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface ProductCategoryBadgeProps {
  categoryName: string | null
  parentCategoryName?: string | null
  showTooltip?: boolean
  className?: string
}

export function ProductCategoryBadge({ 
  categoryName, 
  parentCategoryName,
  showTooltip = true, 
  className 
}: ProductCategoryBadgeProps) {
  if (!categoryName) {
    return (
      <span className="text-xs text-muted-foreground italic">Uncategorized</span>
    )
  }

  const isSubcategory = !!parentCategoryName
  const Icon = isSubcategory ? Folder : FolderOpen

  const badge = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm",
        className
      )}
    >
      <Icon className={cn(
        "size-3.5",
        isSubcategory ? "text-muted-foreground" : "text-primary"
      )} />
      <span className={cn(
        isSubcategory && "text-muted-foreground"
      )}>
        {categoryName}
      </span>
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
        <TooltipContent side="top" className="p-2.5 bg-popover text-popover-foreground border shadow-lg">
          <div className="space-y-1.5">
            {isSubcategory ? (
              <>
                <div className="flex items-center gap-1.5 text-xs">
                  <FolderOpen className="size-3 text-primary" />
                  <span className="font-medium text-foreground">{parentCategoryName}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs pl-3">
                  <span className="text-muted-foreground">└</span>
                  <Folder className="size-3 text-muted-foreground" />
                  <span className="text-foreground">{categoryName}</span>
                </div>
                <p className="text-[10px] text-muted-foreground pt-1.5 border-t border-border mt-1.5">
                  Subcategory of {parentCategoryName}
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5 text-xs">
                  <FolderOpen className="size-3 text-primary" />
                  <span className="font-medium text-foreground">{categoryName}</span>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Parent category
                </p>
              </>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
