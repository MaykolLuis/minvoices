"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  Bell,
  CheckCheck,
  Loader2,
  Settings,
  Search,
  XIcon,
  ListFilter,
} from "lucide-react"
import { PageLoader } from "@/components/ui/page-loader"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  NotificationItem,
  getDateGroup,
  type NotificationData,
} from "@/components/ui/notification-item"
import { NotificationDetailDialog } from "@/components/ui/notification-detail-dialog"

interface NotificationPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const NOTIFICATION_TYPES = [
  { value: "all", label: "All types" },
  { value: "invoice_updates", label: "Invoice Updates" },
  { value: "payment_updates", label: "Payment Updates" },
  { value: "team_activity", label: "Team Activity" },
  { value: "low_stock", label: "Low Stock Alerts" },
  { value: "system_announcements", label: "System" },
]

function groupNotifications(notifications: NotificationData[]): Map<string, NotificationData[]> {
  const groups = new Map<string, NotificationData[]>()
  for (const n of notifications) {
    const group = getDateGroup(n.created_at)
    const arr = groups.get(group) || []
    arr.push(n)
    groups.set(group, arr)
  }
  return groups
}

export function NotificationPanel({ open, onOpenChange }: NotificationPanelProps) {
  const router = useRouter()
  const [notifications, setNotifications] = React.useState<NotificationData[]>([])
  const [loading, setLoading] = React.useState(false)
  const [unread, setUnread] = React.useState(0)
  const [total, setTotal] = React.useState(0)
  const [filter, setFilter] = React.useState<"all" | "unread">("all")
  const [search, setSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState("all")
  const [detailNotification, setDetailNotification] = React.useState<NotificationData | null>(null)
  const [detailOpen, setDetailOpen] = React.useState(false)
  const searchTimerRef = React.useRef<NodeJS.Timeout | null>(null)

  const fetchNotifications = React.useCallback(async (searchQuery?: string) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: "50" })
      if (filter === "unread") params.set("unreadOnly", "true")
      const q = searchQuery !== undefined ? searchQuery : search
      if (q.trim()) params.set("search", q.trim())
      if (typeFilter !== "all") params.set("type", typeFilter)

      const res = await fetch(`/api/notifications?${params}`)
      if (res.ok) {
        const data = await res.json()
        setNotifications(data.notifications || [])
        setUnread(data.unread || 0)
        setTotal(data.total || 0)
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error)
    } finally {
      setLoading(false)
    }
  }, [filter, search, typeFilter])

  React.useEffect(() => {
    if (open) fetchNotifications()
  }, [open, filter, typeFilter])

  // Debounced search
  const handleSearchChange = (value: string) => {
    setSearch(value)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => {
      fetchNotifications(value)
    }, 300)
  }

  const markAsRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: "PATCH" })
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, is_read: 1 } : n))
      )
      setUnread(prev => Math.max(0, prev - 1))
    } catch (error) {
      console.error("Failed to mark notification as read:", error)
    }
  }

  const toggleRead = async (id: string) => {
    const notification = notifications.find(n => n.id === id)
    if (!notification) return

    if (notification.is_read) {
      // Mark as unread — optimistic update (no dedicated API, just toggle locally)
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: 0 } : n)))
      setUnread(prev => prev + 1)
    } else {
      await markAsRead(id)
    }
  }

  const markAllRead = async () => {
    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark-all-read" }),
      })
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })))
      setUnread(0)
    } catch (error) {
      console.error("Failed to mark all as read:", error)
    }
  }

  const deleteNotification = async (id: string) => {
    try {
      const res = await fetch(`/api/notifications?ids=${id}`, { method: "DELETE" })
      if (res.ok) {
        const wasUnread = notifications.find(n => n.id === id)?.is_read === 0
        setNotifications(prev => prev.filter(n => n.id !== id))
        setTotal(prev => prev - 1)
        if (wasUnread) setUnread(prev => Math.max(0, prev - 1))
        toast.success("Notification deleted")
      }
    } catch (error) {
      console.error("Failed to delete notification:", error)
      toast.error("Failed to delete notification")
    }
  }

  const handleNotificationClick = (notification: NotificationData) => {
    if (!notification.is_read) {
      markAsRead(notification.id)
    }
    setDetailNotification(notification)
    setDetailOpen(true)
  }

  const grouped = React.useMemo(() => groupNotifications(notifications), [notifications])
  const hasFilters = search.trim() !== "" || typeFilter !== "all"

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="sm:max-w-[420px] w-full p-0 flex flex-col gap-0 h-full">
          {/* Header */}
          <SheetHeader className="px-5 pt-5 pb-3 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <SheetTitle className="text-xl font-bold tracking-tight">Notifications</SheetTitle>
              {unread > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs gap-1.5 h-8 text-muted-foreground hover:text-foreground"
                  onClick={markAllRead}
                >
                  <CheckCheck className="size-3.5" />
                  Mark all read
                </Button>
              )}
            </div>

            {/* Tabs */}
            <div className="flex gap-1 bg-muted/50 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={cn(
                  "flex-1 text-xs font-medium py-1.5 rounded-md transition-all",
                  filter === "all"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                All{total > 0 ? ` (${total})` : ""}
              </button>
              <button
                type="button"
                onClick={() => setFilter("unread")}
                className={cn(
                  "flex-1 text-xs font-medium py-1.5 rounded-md transition-all relative",
                  filter === "unread"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Unread
                {unread > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center size-4 rounded-full bg-primary text-primary-foreground text-[9px] font-bold">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </button>
            </div>

            {/* Search & Type Filter */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground/60" />
                <Input
                  value={search}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search notifications..."
                  className="h-8 text-xs ps-8 pe-8"
                />
                {search && (
                  <button
                    type="button"
                    className="absolute inset-y-0 end-0 flex h-full w-8 items-center justify-center text-muted-foreground/60 hover:text-foreground"
                    onClick={() => { setSearch(""); fetchNotifications("") }}
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="h-8 w-[130px] text-xs">
                  <ListFilter className="size-3.5 mr-1 text-muted-foreground" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NOTIFICATION_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value} className="text-xs">
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </SheetHeader>

          {/* Content */}
          <div className="flex-1 min-h-0 overflow-y-auto">
            {loading ? (
              <PageLoader message="Loading notifications..." />
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center px-8">
                <div className="flex size-16 items-center justify-center rounded-full bg-muted/60 mb-4">
                  <Bell className="size-7 text-muted-foreground/60" />
                </div>
                <p className="text-sm font-semibold">
                  {hasFilters ? "No matching notifications" : filter === "unread" ? "All caught up!" : "No notifications yet"}
                </p>
                <p className="text-xs text-muted-foreground mt-1.5 max-w-[260px] leading-relaxed">
                  {hasFilters
                    ? "Try adjusting your search or filter criteria."
                    : filter === "unread"
                      ? "You have no unread notifications. Nice work!"
                      : "When you or your team perform actions like creating invoices, adding clients, or updating settings, notifications will appear here."}
                </p>
                {hasFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 text-xs h-7"
                    onClick={() => { setSearch(""); setTypeFilter("all"); fetchNotifications("") }}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            ) : (
              <div className="pb-4">
                {Array.from(grouped.entries()).map(([group, items]) => (
                  <div key={group}>
                    <div className="sticky top-0 z-30 bg-background px-5 py-2 border-b border-border/40">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{group}</p>
                    </div>
                    {items.map((notification) => (
                      <NotificationItem
                        key={notification.id}
                        notification={notification}
                        onMarkRead={() => handleNotificationClick(notification)}
                        onNavigate={() => {}}
                        onDelete={deleteNotification}
                        onToggleRead={toggleRead}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t px-5 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-8 text-muted-foreground"
                onClick={() => {
                  onOpenChange(false)
                  router.push("/settings/notifications")
                }}
              >
                <ListFilter className="size-3.5 mr-1.5" />
                Manage
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-8 text-muted-foreground"
                onClick={() => {
                  onOpenChange(false)
                  router.push("/settings/preferences?section=notifications-link")
                }}
              >
                <Settings className="size-3.5 mr-1.5" />
                Settings
              </Button>
            </div>
            <Button variant="outline" size="sm" className="text-xs h-8" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <NotificationDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        notification={detailNotification}
        onMarkRead={markAsRead}
        onClosePanel={() => onOpenChange(false)}
      />
    </>
  )
}

/**
 * Hook to poll for unread notification count.
 * Used by the navbar bell icon and page header.
 */
export function useUnreadCount(intervalMs = 30000) {
  const [unread, setUnread] = React.useState(0)

  const fetchCount = React.useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=0")
      if (res.ok) {
        const data = await res.json()
        setUnread(data.unread || 0)
      }
    } catch {
      // silent
    }
  }, [])

  React.useEffect(() => {
    fetchCount()
    const id = setInterval(fetchCount, intervalMs)
    return () => clearInterval(id)
  }, [fetchCount, intervalMs])

  return { unread, refetch: fetchCount }
}
