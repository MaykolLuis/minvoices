"use client"

import * as React from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { AlertTriangleIcon, Loader2 } from "lucide-react"

interface AuditLogDeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  logId: string | null
  onConfirm: () => void
  loading?: boolean
}

export function AuditLogDeleteDialog({ 
  open, 
  onOpenChange, 
  logId, 
  onConfirm,
  loading = false 
}: AuditLogDeleteDialogProps) {
  if (!logId) return null

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-amber-500/20 bg-amber-500/10"
          >
            <AlertTriangleIcon className="text-amber-600 opacity-80" size={16} />
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Audit Log Entry</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                Are you sure you want to delete this audit log entry? This action cannot be undone.
              </span>
              <span className="block text-amber-600 font-medium">
                Warning: Deleting audit logs may cause issues in the future. You and other administrators won&apos;t be able to track this action for compliance or security purposes.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              e.preventDefault()
              onConfirm()
            }}
            disabled={loading}
            className="bg-destructive px-4 hover:bg-destructive/90"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete Log"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
