"use client"

import { FileText, Calendar, DollarSign, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"

interface LatestInvoice {
  id: string
  invoice_number: string
  client_name?: string
  total_amount: number
  currency_code: string
  status: string
  created_at: string
  due_date?: string
}

interface LatestInvoicesCardProps {
  invoices: LatestInvoice[]
  currentUserRole?: "owner" | "admin" | "employee"
}

export function LatestInvoicesCard({ invoices, currentUserRole }: LatestInvoicesCardProps) {
  const router = useRouter()

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "paid":
        return "text-green-600 dark:text-green-400"
      case "pending":
        return "text-amber-600 dark:text-amber-400"
      case "overdue":
        return "text-red-600 dark:text-red-400"
      default:
        return "text-gray-600 dark:text-gray-400"
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case "paid":
        return DollarSign
      case "pending":
        return Clock
      case "overdue":
        return Clock
      default:
        return FileText
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) return "Today"
    if (diffDays === 1) return "Yesterday"
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return `${Math.floor(diffDays / 30)} months ago`
  }

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2
    }).format(amount)
  }

  if (!invoices || invoices.length === 0) {
    return (
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Latest invoices</h2>
            <p className="text-sm text-muted-foreground">
              Recent invoices for this business.
            </p>
          </div>
          {(currentUserRole === "owner" || currentUserRole === "admin") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/invoices")}
              className="text-xs h-8 px-3 text-primary hover:text-primary/80"
            >
              View all
            </Button>
          )}
        </div>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <FileText className="h-10 w-10 text-muted-foreground/50 mb-2" />
          <p className="text-xs text-muted-foreground">No invoices yet</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold">Latest invoices</h2>
          <p className="text-xs text-muted-foreground">
            Recent invoices for this business.
          </p>
        </div>
        {(currentUserRole === "owner" || currentUserRole === "admin") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/invoices")}
            className="text-xs h-7 px-2 text-primary hover:text-primary/80"
          >
            View all
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {invoices.map((invoice) => {
          const StatusIcon = getStatusIcon(invoice.status)
          return (
            <div
              key={invoice.id}
              className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 flex-shrink-0">
                <FileText className="h-3.5 w-3.5 text-primary" />
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <p className="text-sm font-medium truncate">{invoice.invoice_number}</p>
                  <StatusIcon className={`h-3 w-3 flex-shrink-0 ${getStatusColor(invoice.status)}`} />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="truncate">{invoice.client_name || "No client"}</span>
                  <span className="flex-shrink-0">•</span>
                  <span className="hidden sm:inline">{formatDate(invoice.created_at)}</span>
                  <span className="sm:hidden">{formatDate(invoice.created_at).split(' ')[0]}</span>
                </div>
              </div>
              
              <div className="text-right flex-shrink-0">
                <p className="text-sm font-medium">{formatCurrency(invoice.total_amount, invoice.currency_code)}</p>
                <p className={`text-xs ${getStatusColor(invoice.status)}`}>{invoice.status}</p>
              </div>
            </div>
          )
        })}
      </div>

      {invoices.length > 0 && (
        <div className="mt-3 pt-3 border-t">
          <p className="text-xs text-muted-foreground text-center">
            Latest {invoices.length} invoices
          </p>
        </div>
      )}
    </div>
  )
}
