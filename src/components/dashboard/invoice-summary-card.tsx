"use client"

import * as React from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  FileText, AlertTriangle, Clock, ChevronRight, CheckCircle2,
  Send, Receipt,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface StatusBreakdown {
  status_name: string
  status_color: string | null
  count: number
  total_amount: number
}

interface InvoiceSummaryCardProps {
  totalInvoices: number
  unpaidCount: number
  overdueCount: number
  currency: string
  unpaidTotal: number
  overdueTotal: number
  statusBreakdown?: StatusBreakdown[]
  paidTotal?: number
  paidCount?: number
  className?: string
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

const STATUS_COLORS: Record<string, string> = {
  paid: "bg-emerald-500",
  sent: "bg-blue-500",
  cancelled: "bg-gray-400",
  draft: "bg-gray-300 dark:bg-gray-600",
  overdue: "bg-red-500",
  refunded: "bg-amber-500",
  viewed: "bg-indigo-500",
  partial: "bg-orange-500",
}

function getBarColor(name: string, color: string | null): string {
  const lower = name.toLowerCase()
  return STATUS_COLORS[lower] || (color ? "" : "bg-muted-foreground")
}

export function InvoiceSummaryCard({
  totalInvoices,
  unpaidCount,
  overdueCount,
  currency,
  unpaidTotal,
  overdueTotal,
  statusBreakdown = [],
  paidTotal = 0,
  paidCount = 0,
  className,
}: InvoiceSummaryCardProps) {
  // Derive paid from breakdown if not provided
  const derivedPaid = statusBreakdown.find(s => s.status_name.toLowerCase() === "paid")
  const actualPaidCount = paidCount || derivedPaid?.count || 0
  const actualPaidTotal = paidTotal || derivedPaid?.total_amount || 0

  // Filter meaningful statuses for the breakdown bar
  const visibleStatuses = statusBreakdown.filter(s => s.count > 0)

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <FileText className="size-4 text-primary" />
            Invoices
          </CardTitle>
          <Link
            href="/invoices"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-0.5"
          >
            View all <ChevronRight className="size-3" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Total count + alert badges */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-2xl font-bold">{totalInvoices}</p>
            <p className="text-[11px] text-muted-foreground">Total invoices</p>
          </div>
          <div className="flex gap-1.5">
            {overdueCount > 0 && (
              <Link href="/invoices?filter=overdue">
                <Badge variant="secondary" className="gap-1 text-[10px] px-1.5 py-0 bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer">
                  <AlertTriangle className="size-2.5" />
                  {overdueCount} overdue
                </Badge>
              </Link>
            )}
            {unpaidCount > 0 && (
              <Link href="/invoices?filter=unpaid">
                <Badge variant="secondary" className="gap-1 text-[10px] px-1.5 py-0 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors cursor-pointer">
                  <Clock className="size-2.5" />
                  {unpaidCount} unpaid
                </Badge>
              </Link>
            )}
          </div>
        </div>

        {/* Status breakdown bar */}
        {visibleStatuses.length > 0 && (
          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-muted overflow-hidden flex">
              {visibleStatuses.map((s, i) => {
                const bgClass = getBarColor(s.status_name, s.status_color)
                return (
                  <div
                    key={i}
                    className={cn("h-full transition-all", bgClass)}
                    style={{
                      width: `${(s.count / totalInvoices) * 100}%`,
                      ...(s.status_color && !bgClass ? { backgroundColor: s.status_color } : {}),
                    }}
                  />
                )
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5">
              {visibleStatuses.map((s, i) => {
                const bgClass = getBarColor(s.status_name, s.status_color)
                return (
                  <div key={i} className="flex items-center gap-1">
                    <div
                      className={cn("size-1.5 rounded-full", bgClass)}
                      style={s.status_color && !bgClass ? { backgroundColor: s.status_color } : {}}
                    />
                    <span className="text-[10px] text-muted-foreground">{s.status_name} ({s.count})</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Paid row */}
        {actualPaidCount > 0 && (
          <Link
            href="/invoices?filter=paid"
            className="flex items-center justify-between rounded-md border px-3 py-2 hover:bg-accent/50 transition-colors group"
          >
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-md bg-emerald-500/10">
                <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="text-xs font-medium">{actualPaidCount} Paid</p>
                <p className="text-[10px] text-muted-foreground">
                  {formatCurrency(actualPaidTotal, currency)} collected
                </p>
              </div>
            </div>
            <ChevronRight className="size-3.5 text-muted-foreground/40 group-hover:text-foreground transition-colors" />
          </Link>
        )}

        {/* Unpaid + Overdue summary */}
        {(unpaidCount > 0 || overdueCount > 0) && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Receipt className="size-3 text-muted-foreground" />
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Outstanding</span>
            </div>
            <div className="space-y-1">
              {unpaidCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] min-w-0 flex-1 truncate text-amber-600 dark:text-amber-400">
                    Unpaid ({unpaidCount})
                  </span>
                  <div className="w-16 shrink-0">
                    <Progress value={totalInvoices > 0 ? (unpaidCount / totalInvoices) * 100 : 0} className="h-1.5" />
                  </div>
                  <span className="text-[10px] text-muted-foreground tabular-nums text-right">
                    {formatCurrency(unpaidTotal, currency)}
                  </span>
                </div>
              )}
              {overdueCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] min-w-0 flex-1 truncate text-red-600 dark:text-red-400">
                    Overdue ({overdueCount})
                  </span>
                  <div className="w-16 shrink-0">
                    <Progress value={totalInvoices > 0 ? (overdueCount / totalInvoices) * 100 : 0} className="h-1.5" />
                  </div>
                  <span className="text-[10px] text-muted-foreground tabular-nums text-right">
                    {formatCurrency(overdueTotal, currency)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
