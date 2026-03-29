"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Check, X, AlertTriangle, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type FeedbackType = "success" | "error" | "warning" | "info"

type FeedbackDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  type: FeedbackType
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}

const iconMap = {
  success: Check,
  error: X,
  warning: AlertTriangle,
  info: Info,
}

const iconBgMap = {
  success: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400",
  error: "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400",
  warning: "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400",
  info: "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400",
}

const buttonStyleMap = {
  success: "bg-emerald-500 hover:bg-emerald-600 text-white",
  error: "bg-red-500 hover:bg-red-600 text-white",
  warning: "bg-amber-500 hover:bg-amber-600 text-white",
  info: "bg-blue-500 hover:bg-blue-600 text-white",
}

export function FeedbackDialog({
  open,
  onOpenChange,
  type,
  title,
  description,
  actionLabel,
  onAction,
}: FeedbackDialogProps) {
  const [mounted, setMounted] = React.useState(false)
  const Icon = iconMap[type]

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const handleAction = () => {
    onAction?.()
    onOpenChange(false)
  }

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onOpenChange(false)
    }
  }

  const defaultLabel = type === "success" ? "Continue" : type === "error" ? "Got it" : "OK"

  if (!mounted || !open) return null

  return createPortal(
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 animate-in fade-in-0 duration-200"
      onClick={handleBackdropClick}
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-background p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
        <button
          onClick={() => onOpenChange(false)}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </button>
        
        <div
          className={cn(
            "mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full",
            iconBgMap[type]
          )}
        >
          <Icon className="h-7 w-7" strokeWidth={2.5} />
        </div>
        
        <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
        
        {description && (
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        )}
        
        <Button 
          className={cn("mt-6 w-full px-4", buttonStyleMap[type])} 
          onClick={handleAction}
        >
          {actionLabel || defaultLabel}
        </Button>
      </div>
    </div>,
    document.body
  )
}
