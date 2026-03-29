"use client"

import * as React from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { TrendingUp, TrendingDown, Minus, ArrowRight, type LucideIcon } from "lucide-react"

interface KpiCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  iconColor?: string
  trend?: number | null
  trendLabel?: string
  href?: string
  className?: string
}

export function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = "text-primary",
  trend,
  trendLabel,
  href,
  className,
}: KpiCardProps) {
  const content = (
    <Card className={cn(
      "group relative overflow-hidden transition-all duration-200",
      href && "hover:shadow-md hover:border-primary/20 cursor-pointer",
      className
    )}>
      <CardContent className="py-2 px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0 min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-md",
                iconColor?.includes("amber") ? "bg-amber-500/10" :
                iconColor?.includes("red") ? "bg-red-500/10" :
                iconColor?.includes("emerald") ? "bg-emerald-500/10" :
                iconColor?.includes("blue") ? "bg-blue-500/10" :
                iconColor?.includes("indigo") ? "bg-indigo-500/10" :
                iconColor?.includes("violet") ? "bg-violet-500/10" :
                "bg-primary/10"
              )}>
                <Icon className={cn("size-3.5", iconColor)} />
              </div>
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
            </div>
            <p className="text-2xl font-bold tracking-tight truncate pl-0.5">{value}</p>
            {(subtitle || trend !== undefined) && (
              <div className="flex items-center gap-1.5 pl-0.5">
                {trend !== undefined && trend !== null && (
                  <span className={cn(
                    "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                    trend > 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" :
                    trend < 0 ? "bg-red-500/10 text-red-600 dark:text-red-400" :
                    "bg-muted text-muted-foreground"
                  )}>
                    {trend > 0 ? <TrendingUp className="size-2.5" /> : trend < 0 ? <TrendingDown className="size-2.5" /> : <Minus className="size-2.5" />}
                    {trend > 0 ? "+" : ""}{trend.toFixed(1)}%
                  </span>
                )}
                {subtitle && <span className="text-[11px] text-muted-foreground truncate">{subtitle}</span>}
                {trendLabel && <span className="text-[11px] text-muted-foreground">{trendLabel}</span>}
              </div>
            )}
          </div>
          {href && (
            <ArrowRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 transition-all mt-1 shrink-0" />
          )}
        </div>
      </CardContent>
    </Card>
  )

  if (href) {
    return <Link href={href}>{content}</Link>
  }

  return content
}
