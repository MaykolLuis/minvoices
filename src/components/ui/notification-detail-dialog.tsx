"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Clock,
  FileText,
  ExternalLink,
  UserRound,
  Bot,
} from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useRouter } from "next/navigation"
import { getTypeConfig, timeAgo, type NotificationData } from "@/components/ui/notification-item"
import { cn } from "@/lib/utils"

interface NotificationDetailDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  notification: NotificationData | null
  onMarkRead?: (id: string) => void
  onClosePanel?: () => void
}

export function NotificationDetailDialog({
  open,
  onOpenChange,
  notification,
  onMarkRead,
  onClosePanel,
}: NotificationDetailDialogProps) {
  const router = useRouter()

  if (!notification) return null

  const config = getTypeConfig(notification.type)
  const Icon = config.icon

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "full",
      timeStyle: "medium",
    }).format(new Date(value))

  const formatType = (type: string) =>
    type
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ")

  const handleViewDetails = () => {
    if (notification.action_url) {
      onOpenChange(false)
      onClosePanel?.()
      router.push(notification.action_url)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
        <DialogHeader className="shrink-0 p-6 pb-4">
          <DialogTitle className="flex items-center gap-2">
            <div className={cn("flex size-8 items-center justify-center rounded-full border", config.bg, config.color, config.borderColor)}>
              <Icon className="size-4" />
            </div>
            Notification Details
          </DialogTitle>
          <DialogDescription>
            Detailed information about this notification
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] px-6">
          <div className="space-y-5 py-4">
            {/* Title */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <FileText className="size-4" />
                Title
              </div>
              <div className="p-4 rounded-lg bg-muted/50 border">
                <p className="font-semibold text-foreground">{notification.title}</p>
              </div>
            </div>

            {/* Message / Details */}
            {notification.message && (
              <>
                <Separator />
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <FileText className="size-4" />
                    Details
                  </div>
                  <div className="p-4 rounded-lg bg-muted/50 border">
                    <p className="text-foreground whitespace-pre-wrap text-sm leading-relaxed">
                      {notification.message}
                    </p>
                  </div>
                </div>
              </>
            )}

            <Separator />

            {/* Type */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Icon className="size-4" />
                Category
              </div>
              <div className="p-4 rounded-lg bg-muted/50 border flex items-center gap-3">
                <div className={cn("flex size-8 items-center justify-center rounded-full border", config.bg, config.color, config.borderColor)}>
                  <Icon className="size-3.5" />
                </div>
                <div>
                  <p className="font-medium text-foreground text-sm">{formatType(notification.type)}</p>
                  <p className="text-xs text-muted-foreground font-mono">{notification.type}</p>
                </div>
              </div>
            </div>

            <Separator />

            {/* Source */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <UserRound className="size-4" />
                Source
              </div>
              <div className="p-4 rounded-lg bg-muted/50 border flex items-center gap-3">
                {notification.source_user_name ? (
                  <>
                    <Avatar className="size-9">
                      {(notification.source_user_thumbnail || notification.source_user_image) && (
                        <AvatarImage src={notification.source_user_thumbnail || notification.source_user_image!} alt={notification.source_user_name} />
                      )}
                      <AvatarFallback className="text-xs font-medium">
                        {notification.source_user_name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-foreground text-sm">{notification.source_user_name}</p>
                      {notification.source_user_email && (
                        <p className="text-xs text-muted-foreground">{notification.source_user_email}</p>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <Avatar className="size-9">
                      <AvatarFallback className="text-xs">
                        <Bot className="size-3.5" />
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-foreground text-sm">System</p>
                      <p className="text-xs text-muted-foreground">Automated notification</p>
                    </div>
                  </>
                )}
              </div>
            </div>

            <Separator />

            {/* Timestamp */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Clock className="size-4" />
                Timestamp
              </div>
              <div className="p-4 rounded-lg bg-muted/50 border">
                <p className="font-medium text-foreground text-sm">{formatDate(notification.created_at)}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{timeAgo(notification.created_at)}</p>
              </div>
            </div>

            {/* Status */}
            <Separator />
            <div className="flex items-center gap-3 p-4 rounded-lg bg-muted/50 border">
              <span className={cn(
                "size-2.5 rounded-full",
                notification.is_read ? "bg-muted-foreground/40" : "bg-primary"
              )} />
              <span className="text-sm font-medium">
                {notification.is_read ? "Read" : "Unread"}
              </span>
            </div>
          </div>
        </ScrollArea>

        <div className="flex items-center justify-between shrink-0 p-6 pt-4 border-t">
          {notification.action_url ? (
            <Button variant="default" size="sm" className="gap-1.5" onClick={handleViewDetails}>
              <ExternalLink className="size-3.5" />
              View Resource
            </Button>
          ) : (
            <div />
          )}
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
