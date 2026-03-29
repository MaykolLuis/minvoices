"use client"

import * as React from "react"
import { ArrowRightLeft, Loader2 } from "lucide-react"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

interface InvoiceStatus {
  id: string
  name: string
  color: string
  is_active: boolean
}

interface StockChange {
  product_id: string
  product_name: string
  quantity: number
  direction: "decreased" | "restored"
}

interface BulkChangeStatusDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceCount: number
  statuses: InvoiceStatus[]
  onConfirm: (statusId: string, restock: boolean) => Promise<{ changed: number; errors: string[]; stockChanges: StockChange[] }>
}

export function BulkChangeStatusDialog({
  open,
  onOpenChange,
  invoiceCount,
  statuses,
  onConfirm,
}: BulkChangeStatusDialogProps) {
  const [selectedStatusId, setSelectedStatusId] = React.useState("")
  const [restockOnRefund, setRestockOnRefund] = React.useState(false)
  const [isChanging, setIsChanging] = React.useState(false)
  const [result, setResult] = React.useState<{ changed: number; errors: string[]; stockChanges: StockChange[] } | null>(null)

  const selectedStatus = statuses.find(s => s.id === selectedStatusId)
  const isRefunded = selectedStatus?.name.toLowerCase() === "refunded"

  const handleConfirm = async () => {
    if (!selectedStatusId) return
    setIsChanging(true)
    try {
      const res = await onConfirm(selectedStatusId, restockOnRefund)
      setResult(res)
    } catch {
      setResult({ changed: 0, errors: ["Unexpected error occurred"], stockChanges: [] })
    } finally {
      setIsChanging(false)
    }
  }

  const handleClose = (open: boolean) => {
    if (!open) {
      setSelectedStatusId("")
      setRestockOnRefund(false)
      setResult(null)
    }
    onOpenChange(open)
  }

  return (
    <AlertDialog open={open} onOpenChange={handleClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="size-5" />
            Change Status — {invoiceCount} Invoice{invoiceCount !== 1 ? "s" : ""}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Select a new status to apply to {invoiceCount} selected invoice{invoiceCount !== 1 ? "s" : ""}.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="py-2 space-y-4">
          <Select
            value={selectedStatusId}
            onValueChange={(val) => { setSelectedStatusId(val); setRestockOnRefund(false) }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              {statuses.map(status => (
                <SelectItem key={status.id} value={status.id}>
                  <div className="flex items-center gap-2">
                    <div className="size-2 rounded-full" style={{ backgroundColor: status.color }} />
                    {status.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isRefunded && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="bulk-restock-checkbox"
                checked={restockOnRefund}
                onCheckedChange={(checked) => setRestockOnRefund(!!checked)}
              />
              <Label htmlFor="bulk-restock-checkbox" className="text-sm cursor-pointer">
                Restock items back to inventory
              </Label>
            </div>
          )}
        </div>

        {result && (
          <div className="rounded-md border p-3 text-sm space-y-2">
            <p className="font-medium">{result.changed} invoice{result.changed !== 1 ? "s" : ""} updated.</p>
            {result.stockChanges.length > 0 && (
              <div className="space-y-1 text-muted-foreground">
                {result.stockChanges.map((sc, i) => (
                  <p key={i}>
                    {sc.direction === "decreased" ? `Stock -${sc.quantity}` : `Stock +${sc.quantity}`} {sc.product_name}
                  </p>
                ))}
              </div>
            )}
            {result.errors.length > 0 && (
              <div className="text-destructive">
                {result.errors.map((e, i) => <p key={i}>{e}</p>)}
              </div>
            )}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isChanging}>Cancel</AlertDialogCancel>
          {!result && (
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleConfirm()
              }}
              disabled={isChanging || !selectedStatusId}
              className="px-4"
            >
              {isChanging ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Status"
              )}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
