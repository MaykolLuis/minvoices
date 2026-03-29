"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { FileText, Eye } from "lucide-react"

const STATUS_DOT_COLORS: Record<string, string> = {
  paid: "#22c55e",
  sent: "#3b82f6",
  draft: "#6b7280",
  cancelled: "#ef4444",
  refunded: "#a855f7",
  partial: "#f59e0b",
  overdue: "#ef4444",
  pending: "#f59e0b",
  viewed: "#06b6d4",
}

interface Purchase {
  id: string
  invoice_number: string
  total_amount: number
  currency: string
  status: string
  status_color?: string
  issue_date: string
  due_date?: string
}

interface PurchaseHistoryItemProps {
  purchase: Purchase
  onView?: (purchaseId: string) => void
  compact?: boolean
}

export function PurchaseHistoryItem({ purchase, onView, compact = false }: PurchaseHistoryItemProps) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    })
  }

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency,
      minimumFractionDigits: 2,
    }).format(amount)
  }

  const dotColor = purchase.status_color || STATUS_DOT_COLORS[purchase.status] || "#6b7280"

  return (
    <div className={`flex items-center justify-between ${compact ? 'p-3' : 'p-4'} border rounded-lg hover:bg-muted/50 transition-colors`}>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className={`flex items-center justify-center ${compact ? 'w-8 h-8' : 'w-9 h-9'} rounded bg-muted flex-shrink-0`}>
          <FileText className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className={`${compact ? 'text-sm' : 'text-sm'} font-medium truncate`}>
              {purchase.invoice_number}
            </p>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className="size-2 rounded-full shrink-0"
                style={{ backgroundColor: dotColor }}
              />
              <span className="capitalize">{purchase.status}</span>
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{formatDate(purchase.issue_date)}</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm font-medium">
          {formatCurrency(purchase.total_amount, purchase.currency)}
        </span>
        {onView && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onView(purchase.id)}
            className={`${compact ? 'h-7 w-7' : 'h-8 w-8'} opacity-50 hover:opacity-100 transition-opacity`}
          >
            <Eye className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'}`} />
          </Button>
        )}
      </div>
    </div>
  )
}
