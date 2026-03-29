"use client"

import * as React from "react"
import Link from "next/link"
import { PageLoader } from "@/components/ui/page-loader"
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  SlidersHorizontal,
  Undo2,
  Trash2,
  FileText,
  Loader2,
  Activity,
  MapPin,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { StockEvent } from "./product-stock-history"

interface ProductStockHistoryCompactProps {
  productId: string
}

const EVENT_ICONS: Record<string, React.ElementType> = {
  invoice_sent: ArrowUpFromLine,
  invoice_cancelled: Undo2,
  invoice_refunded: Undo2,
  invoice_deleted: Trash2,
  receive: ArrowDownToLine,
  adjustment: SlidersHorizontal,
  transfer: ArrowLeftRight,
}

const REASON_SHORT_LABELS: Record<string, string> = {
  invoice_sent: "Sold",
  invoice_cancelled: "Restocked",
  invoice_refunded: "Refunded",
  invoice_deleted: "Deleted",
  receive: "Received",
  adjustment: "Adjusted",
  transfer: "Transferred",
}

function formatRelativeTime(dateString: string): string {
  const now = new Date()
  const date = new Date(dateString)
  const diffMs = now.getTime() - date.getTime()
  const diffSec = Math.floor(diffMs / 1000)

  if (diffSec < 60) return "just now"
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  if (diffSec < 2592000) {
    const days = Math.floor(diffSec / 86400)
    return `${days} day${days !== 1 ? "s" : ""} ago`
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

export function ProductStockHistoryCompact({ productId }: ProductStockHistoryCompactProps) {
  const [events, setEvents] = React.useState<StockEvent[]>([])
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    let cancelled = false
    const fetchRecent = async () => {
      try {
        const res = await fetch(`/api/products/${productId}/stock-history?limit=5&page=1`)
        if (res.ok && !cancelled) {
          const data = await res.json()
          setEvents(data.events || [])
        }
      } catch (err) {
        console.error("Failed to fetch recent stock activity:", err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchRecent()
    return () => { cancelled = true }
  }, [productId])

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-muted/50 p-1.5">
            <Activity className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium">Recent Stock Activity</p>
        </div>
        <PageLoader message="Loading stock history..." />
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <div className="space-y-2 py-1.5 border-b border-border/30">
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-muted/50 p-1.5">
            <Activity className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium">Recent Stock Activity</p>
        </div>
        <p className="text-xs text-muted-foreground ml-8">No stock movements yet</p>
      </div>
    )
  }

  return (
    <div className="space-y-2 py-1.5 border-b border-border/30">
      <div className="flex items-center gap-2">
        <div className="rounded-md bg-muted/50 p-1.5">
          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium">Recent Stock Activity</p>
      </div>
      <div className="rounded-lg border divide-y ml-8">
        {events.map((event) => (
          <CompactEventRow key={event.id} event={event} />
        ))}
      </div>
    </div>
  )
}

function CompactEventRow({ event }: { event: StockEvent }) {
  const Icon = EVENT_ICONS[event.reason] || SlidersHorizontal
  const label = REASON_SHORT_LABELS[event.reason] || event.label
  const isPositive = event.quantity_delta > 0

  // Build concise description parts
  const parts: string[] = []

  if (event.source?.type === "invoice" && event.source.label) {
    parts.push(event.source.label)
  }

  if (event.reason === "transfer" && event.location_from && event.location_to) {
    parts.push(`${event.location_from.name} → ${event.location_to.name}`)
  } else if (event.location_from) {
    parts.push(event.location_from.name)
  } else if (event.location_to) {
    parts.push(event.location_to.name)
  }

  if (event.actor) {
    parts.push(event.actor.name)
  }

  return (
    <div className="flex items-center gap-2.5 px-3 py-2 text-xs">
      <Icon className={cn(
        "size-3.5 shrink-0",
        isPositive ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
      )} />
      <div className="flex-1 min-w-0 flex items-center gap-1.5 flex-wrap">
        <span className={cn(
          "font-semibold tabular-nums",
          isPositive ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"
        )}>
          {isPositive ? "+" : ""}{event.quantity_delta}
        </span>
        <span className="font-medium text-foreground">{label}</span>
        {parts.length > 0 && (
          <span className="text-muted-foreground truncate">
            {event.source?.type === "invoice" && event.source.id ? (
              <>
                (
                <Link
                  href={`/invoices/${event.source.id}`}
                  className="text-primary hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  {event.source.label}
                </Link>
                )
              </>
            ) : (
              <>· {parts.join(" · ")}</>
            )}
          </span>
        )}
      </div>
      <span className="text-muted-foreground shrink-0 whitespace-nowrap">
        {formatRelativeTime(event.occurred_at)}
      </span>
    </div>
  )
}
