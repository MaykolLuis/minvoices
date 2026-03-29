"use client"

import * as React from "react"
import { CircleAlert, CircleCheck, CircleX, Info } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

type InfoDialogVariant = "info" | "success" | "warning" | "error"

interface InfoDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  variant?: InfoDialogVariant
  actionLabel?: string
}

const variantConfig: Record<InfoDialogVariant, { icon: React.ElementType; className: string }> = {
  info: { icon: Info, className: "text-blue-500" },
  success: { icon: CircleCheck, className: "text-green-500" },
  warning: { icon: CircleAlert, className: "text-amber-500" },
  error: { icon: CircleX, className: "text-destructive" },
}

export function InfoDialog({
  open,
  onOpenChange,
  title,
  description,
  variant = "info",
  actionLabel = "OK",
}: InfoDialogProps) {
  const config = variantConfig[variant]
  const Icon = config.icon

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Icon className={`size-5 ${config.className}`} />
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction className="px-4">{actionLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
