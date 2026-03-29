"use client"

import * as React from "react"
import { type LucideIcon, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"

export interface EmptyStatProps {
  label: string
  reason: string
  icon?: LucideIcon
  className?: string
}

export function EmptyStat({
  label,
  reason,
  icon: Icon = AlertCircle,
  className,
}: EmptyStatProps) {
  return (
    <Card className={cn("relative", className)}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold text-muted-foreground/50">—</p>
            <p className="text-xs text-muted-foreground/70 max-w-[180px]">
              {reason}
            </p>
          </div>
          <div className="rounded-md bg-muted p-2">
            <Icon className="h-4 w-4 text-muted-foreground/50" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
