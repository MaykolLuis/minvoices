"use client"

import * as React from "react"
import { type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Skeleton } from "@/components/ui/skeleton"
import { TrendingUp, TrendingDown, Minus, HelpCircle } from "lucide-react"

export interface StatCardProps {
  label: string
  value: string | number | null
  icon?: LucideIcon
  trend?: {
    value: number
    direction: "up" | "down" | "neutral"
  }
  hint?: string
  loading?: boolean
  className?: string
  valueClassName?: string
}

export function StatCard({
  label,
  value,
  icon: Icon,
  trend,
  hint,
  loading = false,
  className,
  valueClassName,
}: StatCardProps) {
  if (loading) {
    return <StatCardSkeleton className={className} />
  }

  const TrendIcon = trend?.direction === "up" 
    ? TrendingUp 
    : trend?.direction === "down" 
      ? TrendingDown 
      : Minus

  const trendColor = trend?.direction === "up"
    ? "text-green-600"
    : trend?.direction === "down"
      ? "text-red-600"
      : "text-muted-foreground"

  return (
    <Card className={cn("relative", className)}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-medium text-muted-foreground">{label}</p>
              {hint && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <HelpCircle className="h-3.5 w-3.5 text-muted-foreground/60 cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="text-xs max-w-[200px]">{hint}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
            <div className="flex items-baseline gap-2 min-w-0">
              <p className={cn("text-xl font-bold truncate", valueClassName)} title={String(value ?? "—")}>
                {value ?? "—"}
              </p>
              {trend && (
                <div className={cn("flex items-center gap-0.5 text-xs font-medium", trendColor)}>
                  <TrendIcon className="h-3 w-3" />
                  <span>{trend.value > 0 ? "+" : ""}{trend.value}%</span>
                </div>
              )}
            </div>
          </div>
          {Icon && (
            <div className="rounded-md bg-muted p-2">
              <Icon className="h-4 w-4 text-muted-foreground" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export function StatCardSkeleton({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-16" />
          </div>
          <Skeleton className="h-8 w-8 rounded-md" />
        </div>
      </CardContent>
    </Card>
  )
}
