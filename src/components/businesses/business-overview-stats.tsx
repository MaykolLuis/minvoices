"use client"

import * as React from "react"
import {
  Users,
  FileText,
  UsersRound,
  Package,
  type LucideIcon,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface StatCardProps {
  icon: LucideIcon
  iconBgClassName?: string
  iconClassName?: string
  label: string
  value: number
  subtitle?: React.ReactNode
}

export function StatCard({ icon: Icon, iconBgClassName, iconClassName, label, value, subtitle }: StatCardProps) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="px-4 py-1">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {label}
            </p>
            <p className="text-2xl font-bold tracking-tight">
              {typeof value === 'number' && !isNaN(value) 
                ? value.toLocaleString() 
                : '0'
              }
            </p>
            {subtitle && (
              <div className="text-xs text-muted-foreground">{subtitle}</div>
            )}
          </div>
          <div className={cn("flex h-10 w-10 items-center justify-center rounded-full", iconBgClassName)}>
            <Icon className={cn("h-5 w-5", iconClassName)} />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

interface LastAddedItem {
  name: string
  date: string
}

interface StatCategory {
  total: number
  lastAdded: LastAddedItem | null
}

export interface BusinessStats {
  users: StatCategory
  invoices: StatCategory
  clients: StatCategory
  products: StatCategory
}

interface BusinessOverviewStatsProps {
  stats: BusinessStats
}

function formatLastAdded(lastAdded: LastAddedItem | null): string {
  if (!lastAdded) return "—"
  const date = new Date(lastAdded.date)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  
  if (diffDays === 0) return `${lastAdded.name} (today)`
  if (diffDays === 1) return `${lastAdded.name} (yesterday)`
  if (diffDays < 7) return `${lastAdded.name} (${diffDays}d ago)`
  return `${lastAdded.name}`
}

export function BusinessOverviewStats({ stats }: BusinessOverviewStatsProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-foreground">Overview</h3>
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          icon={Users}
          iconBgClassName="bg-primary/10"
          iconClassName="text-primary"
          label="Users"
          value={stats.users.total}
          subtitle={formatLastAdded(stats.users.lastAdded)}
        />

        <StatCard
          icon={FileText}
          iconBgClassName="bg-green-500/10"
          iconClassName="text-green-500"
          label="Invoices"
          value={stats.invoices.total}
          subtitle={
            stats.invoices.lastAdded 
              ? formatLastAdded(stats.invoices.lastAdded)
              : "—"
          }
        />

        <StatCard
          icon={UsersRound}
          iconBgClassName="bg-purple-500/10"
          iconClassName="text-purple-500"
          label="Clients"
          value={stats.clients.total}
          subtitle={
            stats.clients.lastAdded 
              ? formatLastAdded(stats.clients.lastAdded)
              : "—"
          }
        />

        <StatCard
          icon={Package}
          iconBgClassName="bg-orange-500/10"
          iconClassName="text-orange-500"
          label="Products"
          value={stats.products.total}
          subtitle={
            stats.products.lastAdded 
              ? formatLastAdded(stats.products.lastAdded)
              : "—"
          }
        />
      </div>
    </div>
  )
}
