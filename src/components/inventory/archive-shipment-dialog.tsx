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
import { Archive, ArchiveRestore, Loader2 } from "lucide-react"
import { toast } from "sonner"

interface ArchiveShipmentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  shipments: {
    id: string
    receipt_number: string | null
    status: string
  }[]
  onSuccess?: () => void
}

export function ArchiveShipmentDialog({
  open,
  onOpenChange,
  shipments,
  onSuccess,
}: ArchiveShipmentDialogProps) {
  const [loading, setLoading] = React.useState(false)

  const isUnarchive = shipments.length > 0 && shipments.every(s => s.status === "archived")
  const isMixed = shipments.some(s => s.status === "archived") && shipments.some(s => s.status !== "archived")
  const action = isUnarchive ? "unarchive" : "archive"
  const count = shipments.length

  const handleConfirm = async () => {
    setLoading(true)
    let successCount = 0
    let errorCount = 0

    try {
      for (const shipment of shipments) {
        const shipmentAction = shipment.status === "archived" ? "unarchive" : "archive"
        try {
          const res = await fetch(`/api/inventory-receipts/${shipment.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: isMixed ? shipmentAction : action }),
          })
          if (res.ok) {
            successCount++
          } else {
            errorCount++
          }
        } catch {
          errorCount++
        }
      }

      if (successCount > 0) {
        if (isMixed) {
          toast.success(`Updated ${successCount} shipment${successCount !== 1 ? "s" : ""}`)
        } else {
          toast.success(
            `${successCount} shipment${successCount !== 1 ? "s" : ""} ${isUnarchive ? "restored" : "archived"}`,
            errorCount > 0 ? { description: `${errorCount} failed` } : undefined
          )
        }
      } else {
        toast.error("Failed to update shipments")
      }

      onOpenChange(false)
      onSuccess?.()
    } catch {
      toast.error("Failed to update shipments")
    } finally {
      setLoading(false)
    }
  }

  if (shipments.length === 0) return null

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted"
          >
            {isUnarchive ? (
              <ArchiveRestore className="text-foreground opacity-80" size={16} />
            ) : (
              <Archive className="text-foreground opacity-80" size={16} />
            )}
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isMixed
                ? `Toggle archive for ${count} shipment${count !== 1 ? "s" : ""}?`
                : isUnarchive
                  ? `Unarchive ${count} shipment${count !== 1 ? "s" : ""}?`
                  : `Archive ${count} shipment${count !== 1 ? "s" : ""}?`}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                {isMixed ? (
                  <p>
                    Each shipment will be toggled — archived ones will be restored and active ones will be archived.
                  </p>
                ) : isUnarchive ? (
                  <p>
                    This will restore {count === 1 ? "this shipment" : "these shipments"} to the active list. No stock changes will be made.
                  </p>
                ) : (
                  <p>
                    Archiving hides {count === 1 ? "this shipment" : "these shipments"} from the active list while preserving all data and stock levels. You can unarchive at any time.
                  </p>
                )}

                {count <= 10 && (
                  <div className="flex flex-wrap gap-1.5">
                    {shipments.map(s => (
                      <span key={s.id} className="inline-block px-2 py-0.5 rounded bg-muted border text-xs font-mono font-medium">
                        {s.receipt_number || s.id.slice(0, 8)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={loading}
            className="px-4"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isUnarchive ? "Restoring..." : "Archiving..."}
              </>
            ) : isMixed ? (
              `Update ${count} shipment${count !== 1 ? "s" : ""}`
            ) : isUnarchive ? (
              `Unarchive ${count} shipment${count !== 1 ? "s" : ""}`
            ) : (
              `Archive ${count} shipment${count !== 1 ? "s" : ""}`
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
