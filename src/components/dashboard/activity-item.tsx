"use client"

import * as React from "react"
import { formatDistanceToNow } from "date-fns"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import {
  FileText, Package, Truck, BarChart3, Users, DollarSign,
  ArrowUpDown, ClipboardCheck, Archive, Pencil, Trash2, Plus,
  type LucideIcon,
} from "lucide-react"

interface ActivityItemProps {
  action: string
  details: string | null
  createdAt: string
  userName: string
  userThumbnail?: string | null
  compact?: boolean
}

const ACTION_CONFIG: Record<string, { icon: LucideIcon; color: string }> = {
  invoice_created: { icon: Plus, color: "text-emerald-600" },
  invoice_updated: { icon: Pencil, color: "text-blue-600" },
  invoice_deleted: { icon: Trash2, color: "text-red-600" },
  invoice_status_changed: { icon: FileText, color: "text-amber-600" },
  product_created: { icon: Package, color: "text-emerald-600" },
  product_updated: { icon: Pencil, color: "text-blue-600" },
  product_deleted: { icon: Trash2, color: "text-red-600" },
  product_archived: { icon: Archive, color: "text-muted-foreground" },
  product_restored: { icon: Package, color: "text-emerald-600" },
  product_imported: { icon: Package, color: "text-indigo-600" },
  product_price_changed: { icon: DollarSign, color: "text-amber-600" },
  shipment_created: { icon: Truck, color: "text-emerald-600" },
  shipment_received: { icon: Truck, color: "text-blue-600" },
  shipment_updated: { icon: Pencil, color: "text-blue-600" },
  stock_movement: { icon: ArrowUpDown, color: "text-indigo-600" },
  stock_take_posted: { icon: ClipboardCheck, color: "text-purple-600" },
  client_created: { icon: Users, color: "text-emerald-600" },
  client_updated: { icon: Pencil, color: "text-blue-600" },
  client_deleted: { icon: Trash2, color: "text-red-600" },
  bundle_created: { icon: Package, color: "text-emerald-600" },
  bundle_updated: { icon: Pencil, color: "text-blue-600" },
}

function getActionConfig(action: string) {
  if (ACTION_CONFIG[action]) return ACTION_CONFIG[action]
  // Prefix match
  for (const [key, config] of Object.entries(ACTION_CONFIG)) {
    if (action.startsWith(key.split("_")[0])) return config
  }
  return { icon: BarChart3, color: "text-muted-foreground" }
}

function getInitials(name: string) {
  return name.split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase()
}

export function ActivityItem({ action, details, createdAt, userName, userThumbnail, compact }: ActivityItemProps) {
  const config = getActionConfig(action)
  const Icon = config.icon

  return (
    <div className={cn("flex items-start gap-3", compact ? "py-2" : "py-3")}>
      <div className={cn("rounded-full p-1.5 bg-muted/60 shrink-0 mt-0.5", config.color)}>
        <Icon className="size-3.5" />
      </div>
      <div className="flex-1 min-w-0 space-y-0.5">
        <p className={cn("text-sm leading-snug", compact && "text-xs")}>
          {details || action.replace(/_/g, " ")}
        </p>
        <div className="flex items-center gap-2">
          {!compact && (
            <div className="flex items-center gap-1.5">
              <Avatar className="size-4">
                {userThumbnail && <AvatarImage src={userThumbnail} />}
                <AvatarFallback className="text-[8px]">{getInitials(userName)}</AvatarFallback>
              </Avatar>
              <span className="text-xs text-muted-foreground">{userName}</span>
            </div>
          )}
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(createdAt), { addSuffix: true })}
          </span>
        </div>
      </div>
    </div>
  )
}
