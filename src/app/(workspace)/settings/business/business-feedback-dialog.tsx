"use client"

import * as React from "react"
import { createPortal } from "react-dom"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type FeedbackDialogProps = {
  open: boolean
  type: "success" | "error"
  title: string
  description?: string
  onClose: () => void
}

export function BusinessFeedbackDialog({
  open,
  type,
  title,
  description,
  onClose,
}: FeedbackDialogProps) {
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted || !open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-background p-6 text-center shadow-2xl">
        <div
          className={cn(
            "mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full text-base font-semibold",
            type === "success" ? "bg-emerald-100 text-emerald-600" : "bg-destructive/10 text-destructive",
          )}
        >
          {type === "success" ? "✓" : "!"}
        </div>
        <h3 className="text-lg font-semibold">{title}</h3>
        {description ? (
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        ) : null}
        <Button 
          className={cn(
            "mt-6 w-full",
            type === "success" && "bg-emerald-500 hover:bg-emerald-600 text-white"
          )} 
          onClick={onClose}
        >
          {type === "success" ? "Confirm" : "Got it"}
        </Button>
      </div>
    </div>,
    document.body,
  )
}
