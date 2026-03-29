"use client"

import * as React from "react"
import { LayoutGrid, List, Table2 } from "lucide-react"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type ViewMode = "grid" | "list" | "table"

interface ViewModeSwitcherProps {
  value: ViewMode
  onValueChange: (mode: ViewMode) => void
  modes?: ViewMode[]
  className?: string
}

const modeConfig: Record<ViewMode, { icon: React.ElementType; label: string }> = {
  grid: { icon: LayoutGrid, label: "Grid view" },
  list: { icon: List, label: "List view" },
  table: { icon: Table2, label: "Table view" },
}

export function ViewModeSwitcher({
  value,
  onValueChange,
  modes = ["grid", "list", "table"],
  className,
}: ViewModeSwitcherProps) {
  return (
    <TooltipProvider delayDuration={300}>
      <ToggleGroup
        type="single"
        value={value}
        onValueChange={(v: string) => { if (v) onValueChange(v as ViewMode) }}
        className={cn("bg-muted/50 rounded-lg p-0.5", className)}
      >
        {modes.map((mode) => {
          const { icon: Icon, label } = modeConfig[mode]
          return (
            <Tooltip key={mode}>
              <TooltipTrigger asChild>
                <ToggleGroupItem
                  value={mode}
                  aria-label={label}
                  className="h-8 w-8 p-0 data-[state=on]:bg-background data-[state=on]:shadow-sm"
                >
                  <Icon className="h-4 w-4" />
                </ToggleGroupItem>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {label}
              </TooltipContent>
            </Tooltip>
          )
        })}
      </ToggleGroup>
    </TooltipProvider>
  )
}
