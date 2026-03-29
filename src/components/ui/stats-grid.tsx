"use client"

import * as React from "react"
import { type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { StatCard, StatCardSkeleton } from "@/components/ui/stats-card"
import { EmptyStat } from "@/components/ui/empty-stat"

export interface StatItem {
  label: string
  value: string | number | null
  icon?: LucideIcon
  trend?: {
    value: number
    direction: "up" | "down" | "neutral"
  }
  hint?: string
  loading?: boolean
  unavailable?: {
    reason: string
    icon?: LucideIcon
  }
}

export interface StatsGridProps {
  items: StatItem[]
  columns?: 2 | 3 | 4
  className?: string
  loading?: boolean
}

export function StatsGrid({
  items,
  columns = 3,
  className,
  loading = false,
}: StatsGridProps) {
  const gridCols = {
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  }

  if (loading) {
    return (
      <div className={cn("grid gap-4", gridCols[columns], className)}>
        {Array.from({ length: items.length || columns }).map((_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
    )
  }

  return (
    <div className={cn("grid gap-4", gridCols[columns], className)}>
      {items.map((item, index) => {
        if (item.unavailable) {
          return (
            <EmptyStat
              key={index}
              label={item.label}
              reason={item.unavailable.reason}
              icon={item.unavailable.icon || item.icon}
            />
          )
        }

        return (
          <StatCard
            key={index}
            label={item.label}
            value={item.value}
            icon={item.icon}
            trend={item.trend}
            hint={item.hint}
            loading={item.loading}
          />
        )
      })}
    </div>
  )
}
