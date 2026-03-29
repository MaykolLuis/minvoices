"use client"

import * as React from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { AlertTriangle, ArrowRight, Send } from "lucide-react"

interface OverdueClient {
  client_name: string
  client_id: string | null
  invoice_count: number
  total_overdue: number
  oldest_due_date: string
  days_overdue: number
}

interface OverdueClientsCardProps {
  clients: OverdueClient[]
  currency: string
  maxItems?: number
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

export function OverdueClientsCard({
  clients,
  currency,
  maxItems = 8,
  className,
}: OverdueClientsCardProps) {
  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="size-4 text-red-500" />
            Top Overdue Clients
          </CardTitle>
          {clients.length > 0 && (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/invoices?filter=overdue">
                View all <ArrowRight className="size-3.5 ml-1" />
              </Link>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {clients.length === 0 ? (
          <div className="flex items-center justify-center py-6 text-sm text-muted-foreground">
            No overdue invoices. Great job!
          </div>
        ) : (
          <div className="divide-y">
            {clients.slice(0, maxItems).map((client, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 px-1 py-1.5 group hover:bg-accent/30 rounded-md transition-colors">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{client.client_name}</p>
                  <p className="text-[10px] text-muted-foreground leading-tight">
                    {client.invoice_count} inv · {client.days_overdue}d overdue
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Badge variant="secondary" className="font-mono text-[10px] px-1.5 py-0 bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400 border-red-200 dark:border-red-800">
                    {formatCurrency(client.total_overdue, currency)}
                  </Badge>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity" asChild>
                    <Link href={`/invoices?filter=overdue&clientId=${client.client_id || ""}`}>
                      <Send className="size-3" />
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
