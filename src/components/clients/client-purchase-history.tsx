"use client"

import { Clock } from "lucide-react"

interface PurchaseHistoryItem {
  id: string
  invoice_number: string
  amount: number
  currency: string
  status: string
  created_at: string
}

interface ClientPurchaseHistoryProps {
  clientId: string
  purchases?: PurchaseHistoryItem[]
  loading?: boolean
}

export function ClientPurchaseHistory({ clientId, purchases = [], loading = false }: ClientPurchaseHistoryProps) {
  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return {
      date: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      time: date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    }
  }

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(amount)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (purchases.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-muted-foreground">
        No purchase history
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {purchases.map((purchase) => {
        const { date, time } = formatDateTime(purchase.created_at)
        return (
          <div key={purchase.id} className="relative pl-6 pb-4 last:pb-0">
            <div className="absolute left-0 top-1.5 h-full w-px bg-border" />
            <div className="absolute left-[-3px] top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Invoice #{purchase.invoice_number}</span>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {date} {time}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">
                  {formatCurrency(purchase.amount, purchase.currency)}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  purchase.status === "paid" 
                    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    : purchase.status === "pending"
                    ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                    : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400"
                }`}>
                  {purchase.status.charAt(0).toUpperCase() + purchase.status.slice(1)}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
