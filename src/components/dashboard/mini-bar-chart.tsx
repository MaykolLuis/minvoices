"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface MiniBarChartProps {
  data: { label: string; value: number; color?: string }[]
  height?: number
  className?: string
  showLabels?: boolean
  formatValue?: (v: number) => string
}

export function MiniBarChart({
  data,
  height = 120,
  className,
  showLabels = true,
  formatValue = (v) => v.toLocaleString(),
}: MiniBarChartProps) {
  const maxValue = Math.max(...data.map(d => d.value), 1)
  const labelHeight = showLabels ? 18 : 0
  const barAreaHeight = height - labelHeight

  return (
    <TooltipProvider delayDuration={100}>
      <div className={cn("flex gap-1", className)} style={{ height }}>
        {data.map((item, idx) => {
          const barPx = maxValue > 0
            ? Math.max((item.value / maxValue) * barAreaHeight, 2)
            : 2
          return (
            <Tooltip key={idx}>
              <TooltipTrigger asChild>
                <div className="flex flex-col items-center flex-1 min-w-0 justify-end">
                  <div
                    className={cn(
                      "w-full rounded-t-sm transition-all duration-300",
                      item.color || "bg-primary"
                    )}
                    style={{ height: barPx }}
                  />
                  {showLabels && (
                    <span className="text-[9px] text-muted-foreground truncate w-full text-center mt-1 leading-none"
                      style={{ height: labelHeight }}>
                      {item.label}
                    </span>
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                <p className="font-medium">{item.label}</p>
                <p className="text-muted-foreground">{formatValue(item.value)}</p>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
    </TooltipProvider>
  )
}
