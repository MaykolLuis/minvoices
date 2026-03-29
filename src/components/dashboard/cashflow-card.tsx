"use client"

import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { Clock, Info } from "lucide-react"

interface CashflowCardProps {
  expected: number
  overdue: number
  currency: string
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

export function CashflowCard({
  expected,
  overdue,
  currency,
  className,
}: CashflowCardProps) {
  const total = expected + overdue
  const expectedPct = total > 0 ? (expected / total) * 100 : 0

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Clock className="size-4 text-blue-500" />
          Cashflow Forecast
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className="size-3.5 text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[260px] text-left">
              <p className="font-medium mb-1">How this is calculated:</p>
              <p><strong>Expected:</strong> Total of unpaid invoices due within the next 30 days.</p>
              <p className="mt-1"><strong>Overdue:</strong> Total of unpaid invoices that are past their due date.</p>
              <p className="mt-1">Only invoices that are not paid, cancelled, refunded, or draft are included.</p>
            </TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Expected</span>
          <span className="text-sm font-medium text-emerald-600">{formatCurrency(expected, currency)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Overdue</span>
          <span className="text-sm font-medium text-red-600">{formatCurrency(overdue, currency)}</span>
        </div>
        <Separator />
        <div className="h-3 rounded-full bg-muted overflow-hidden flex">
          {total > 0 && (
            <>
              <div className="bg-emerald-500 h-full transition-all" style={{ width: `${expectedPct}%` }} />
              <div className="bg-red-400 h-full transition-all" style={{ width: `${100 - expectedPct}%` }} />
            </>
          )}
        </div>
        <p className="text-xs text-muted-foreground">Total incoming: {formatCurrency(total, currency)}</p>
      </CardContent>
    </Card>
  )
}
