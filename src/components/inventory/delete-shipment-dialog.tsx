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
import { CircleAlertIcon, Loader2, AlertTriangle } from "lucide-react"
import { toast } from "sonner"

interface DeleteShipmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  shipment: {
    id: string
    receipt_number: string | null
    total_items: number
    total_quantity: number
    location_name: string
  } | null
  onSuccess?: () => void
}

export function DeleteShipmentDialog({
  open,
  onOpenChange,
  shipment,
  onSuccess,
}: DeleteShipmentDialogProps) {
  const [loading, setLoading] = React.useState(false)

  const handleDelete = async () => {
    if (!shipment) return

    setLoading(true)
    try {
      const res = await fetch(`/api/inventory-receipts/${shipment.id}`, {
        method: "DELETE",
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to delete shipment")
      }

      toast.success("Shipment deleted", {
        description: `${shipment.receipt_number} has been deleted and stock reversed.`,
      })

      window.dispatchEvent(new Event("inventory-changed"))
      window.dispatchEvent(new Event("products-changed"))

      onOpenChange(false)
      onSuccess?.()
    } catch (error: any) {
      console.error("Failed to delete shipment:", error)
      toast.error(error.message || "Failed to delete shipment")
    } finally {
      setLoading(false)
    }
  }

  if (!shipment) return null

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10"
          >
            <CircleAlertIcon className="text-destructive opacity-80" size={16} />
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete shipment {shipment.receipt_number}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  This will permanently delete this shipment and <strong className="text-foreground">reverse all stock changes</strong> — {shipment.total_quantity} unit{shipment.total_quantity !== 1 ? "s" : ""} across {shipment.total_items} product{shipment.total_items !== 1 ? "s" : ""} at <strong className="text-foreground">{shipment.location_name}</strong>.
                </p>

                <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">Warning for admins & owners</p>
                    <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                      Deleting a shipment removes it from history permanently and can cause discrepancies in inventory tracking, audit logs, and stock reconciliation reports. Consider <strong>archiving</strong> instead if you want to hide it from the active list while preserving the record.
                    </p>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  This action cannot be undone.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={loading}
            className="bg-destructive px-4 hover:bg-destructive/90"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              "Delete Shipment"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
