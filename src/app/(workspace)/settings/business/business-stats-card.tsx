"use client"

import { Users, FileText, UserCheck, Package, Crown } from "lucide-react"

interface BusinessStatsCardProps {
  usersCount: number
  invoicesCount?: number
  clientsCount?: number
  productsCount?: number
  businessOwner?: {
    id: string
    name: string
    email: string
    created_at: string
    job_title?: string | null
  }
}

export function BusinessStatsCard({ 
  usersCount, 
  invoicesCount = 0, 
  clientsCount = 0, 
  productsCount = 0,
  businessOwner 
}: BusinessStatsCardProps) {
  const stats = [
    {
      label: "Team members",
      value: usersCount,
      icon: Users,
      description: "Active users in this business",
    },
    {
      label: "Clients",
      value: clientsCount,
      icon: UserCheck,
      description: "Registered clients",
    },
    {
      label: "Products",
      value: productsCount,
      icon: Package,
      description: "Products and services",
    },
    {
      label: "Invoices",
      value: invoicesCount,
      icon: FileText,
      description: "Total invoices",
    },
  ]

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="space-y-1 mb-4">
        <h2 className="text-lg font-semibold">Business overview</h2>
        <p className="text-sm text-muted-foreground">
          Quick stats for this business.
        </p>
      </div>

      <div className="space-y-3">
        {businessOwner && (
          <div className="flex items-center gap-3 p-2.5 rounded-lg border bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900">
              <Crown className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-amber-900 dark:text-amber-100">Business Owner</p>
              <p className="text-xs text-muted-foreground truncate">
                {businessOwner.name}
                {businessOwner.job_title && ` • ${businessOwner.job_title}`}
              </p>
            </div>
            <div className="text-xs text-amber-600 dark:text-amber-400 font-medium">
              Owner
            </div>
          </div>
        )}

        {stats.map((stat) => (
          <div
            key={stat.label}
            className="flex items-center gap-3 p-2.5 rounded-lg border bg-muted/30"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <stat.icon className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{stat.label}</p>
              <p className="text-xs text-muted-foreground truncate">{stat.description}</p>
            </div>
            <div className="text-xl font-bold tabular-nums">
              {stat.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
