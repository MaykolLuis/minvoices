"use client"

import * as React from "react"
import {
  FileText,
  CreditCard,
  Users,
  Info,
  Settings,
  Clock,
  Trash2,
  MailOpen,
  Mail,
  MoreVertical,
  PackageMinus,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

// ── Types ──

export interface NotificationData {
  id: string
  type: string
  title: string
  message: string | null
  action_url: string | null
  is_read: number
  created_at: string
  source_user_id: string | null
  source_user_name: string | null
  source_user_email: string | null
  source_user_image: string | null
  source_user_thumbnail: string | null
}

export interface NotificationItemProps {
  notification: NotificationData
  variant?: "default" | "compact"
  onMarkRead?: (id: string) => void
  onNavigate?: () => void
  onDelete?: (id: string) => void
  onToggleRead?: (id: string) => void
}

// ── Type config ──

const TYPE_CONFIG: Record<string, { icon: typeof FileText; color: string; bg: string; borderColor: string }> = {
  invoice_updates:      { icon: FileText,     color: "text-blue-600 dark:text-blue-400",      bg: "bg-blue-50 dark:bg-blue-950/50",      borderColor: "border-blue-200 dark:border-blue-800" },
  payment_updates:      { icon: CreditCard,   color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/50", borderColor: "border-emerald-200 dark:border-emerald-800" },
  team_activity:        { icon: Users,        color: "text-violet-600 dark:text-violet-400",   bg: "bg-violet-50 dark:bg-violet-950/50",   borderColor: "border-violet-200 dark:border-violet-800" },
  system_announcements: { icon: Settings,     color: "text-amber-600 dark:text-amber-400",    bg: "bg-amber-50 dark:bg-amber-950/50",    borderColor: "border-amber-200 dark:border-amber-800" },
  low_stock:            { icon: PackageMinus, color: "text-orange-600 dark:text-orange-400",   bg: "bg-orange-50 dark:bg-orange-950/50",   borderColor: "border-orange-200 dark:border-orange-800" },
}

const DEFAULT_CONFIG = { icon: Info, color: "text-gray-500", bg: "bg-gray-50 dark:bg-gray-900", borderColor: "border-gray-200 dark:border-gray-800" }

// ── Helpers ──

function parseUTC(dateString: string): Date {
  const s = dateString.trim()
  if (s.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(s)) return new Date(s)
  return new Date(s.replace(" ", "T") + "Z")
}

export function timeAgo(dateString: string): string {
  const now = new Date()
  const date = parseUTC(dateString)
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / (1000 * 60))

  if (diffMins < 1) return "Just now"
  if (diffMins < 60) return `${diffMins}m ago`
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return "Yesterday"
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}

export function getDateGroup(dateString: string): string {
  const date = parseUTC(dateString)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  const weekAgo = new Date(today)
  weekAgo.setDate(weekAgo.getDate() - 7)

  if (date >= today) return "Today"
  if (date >= yesterday) return "Yesterday"
  if (date >= weekAgo) return "This Week"
  return "Earlier"
}

export function getTypeConfig(type: string) {
  return TYPE_CONFIG[type] || DEFAULT_CONFIG
}

// ── Component ──

export function NotificationItem({ notification, variant = "default", onMarkRead, onNavigate, onDelete, onToggleRead }: NotificationItemProps) {
  const config = getTypeConfig(notification.type)
  const Icon = config.icon
  const isUnread = !notification.is_read

  const handleClick = () => {
    onMarkRead?.(notification.id)
    onNavigate?.()
  }

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "w-full text-left px-4 py-2.5 flex items-center gap-3 transition-colors",
          "hover:bg-accent/50",
          isUnread && "bg-primary/[0.03]"
        )}
      >
        <div className={cn("flex size-7 items-center justify-center rounded-full shrink-0", config.bg, config.color)}>
          <Icon className="size-3.5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className={cn("text-xs truncate", isUnread ? "font-semibold" : "font-medium text-foreground/70")}>
            {notification.title}
          </p>
        </div>
        <span className="text-[10px] text-muted-foreground/50 shrink-0">{timeAgo(notification.created_at)}</span>
        {isUnread && <span className="size-1.5 rounded-full bg-primary shrink-0" />}
      </button>
    )
  }

  // Default variant — full notification card
  return (
    <div
      className={cn(
        "w-full text-left px-5 py-3.5 flex gap-3.5 transition-all group relative",
        "hover:bg-accent/40",
        isUnread && "bg-primary/[0.03]"
      )}
    >
      {/* Main clickable area */}
      <button
        type="button"
        onClick={handleClick}
        className="absolute inset-0"
        aria-label={`View notification: ${notification.title}`}
      />

      {/* Icon */}
      <div className={cn(
        "flex size-10 items-center justify-center rounded-full shrink-0 mt-0.5 border",
        config.bg, config.color, config.borderColor
      )}>
        <Icon className="size-4" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={cn(
            "text-[13px] leading-snug",
            isUnread ? "font-semibold text-foreground" : "font-medium text-foreground/80"
          )}>
            {notification.title}
          </p>
          <div className="flex items-center gap-1 shrink-0">
            {/* Three-dot menu — visible on hover */}
            {(onToggleRead || onDelete) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    onClick={(e) => e.stopPropagation()}
                    className={cn(
                      "relative z-10 size-6 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors",
                      "opacity-0 group-hover:opacity-100"
                    )}
                  >
                    <MoreVertical className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  {onToggleRead && (
                    <DropdownMenuItem onClick={() => onToggleRead(notification.id)}>
                      {isUnread ? <MailOpen className="mr-2 size-4" /> : <Mail className="mr-2 size-4" />}
                      {isUnread ? "Mark as read" : "Mark as unread"}
                    </DropdownMenuItem>
                  )}
                  {onDelete && (
                    <DropdownMenuItem variant="destructive" onClick={() => onDelete(notification.id)}>
                      <Trash2 className="mr-2 size-4" />
                      Delete
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {/* Unread dot */}
            {isUnread && (
              <span className="size-2 rounded-full bg-primary shrink-0 mt-1" />
            )}
          </div>
        </div>
        {notification.message && (
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
            {notification.message}
          </p>
        )}
        <div className="flex items-center gap-1 mt-1.5 text-muted-foreground/50">
          <Clock className="size-3" />
          <span className="text-[11px]">{timeAgo(notification.created_at)}</span>
          {notification.source_user_name ? (
            <span className="text-[11px]">· by {notification.source_user_name}</span>
          ) : !notification.source_user_id ? (
            <span className="text-[11px]">· by System</span>
          ) : null}
        </div>
      </div>
    </div>
  )
}
