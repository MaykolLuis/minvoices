"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { StatusBadge } from "@/components/ui/status-badge"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

interface ClientStatusDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: {
    id: string
    name: string
    company_name?: string | null
    status?: "active" | "inactive" | "blocked" | "archived"
  } | null
  onSuccess?: () => void
}

const statusOptions = [
  { value: "active", label: "Active", description: "Client is active and can be used in invoices" },
  { value: "inactive", label: "Inactive", description: "Client is temporarily inactive" },
  { value: "blocked", label: "Blocked", description: "Client is blocked and cannot be used" },
  { value: "archived", label: "Archived", description: "Client is archived and hidden from active lists" },
] as const

export function ClientStatusDialog({ open, onOpenChange, client, onSuccess }: ClientStatusDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [selectedStatus, setSelectedStatus] = React.useState<string>("")

  React.useEffect(() => {
    if (client && open) {
      setSelectedStatus(client.status || "active")
      setError(null)
    }
  }, [client, open])

  const handleStatusChange = async () => {
    if (!client || !selectedStatus) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: selectedStatus,
        }),
      })

      if (response.ok) {
        toast.success("Status updated", { description: `"${client.name}" status changed to ${selectedStatus}.` })
        onSuccess?.()
        onOpenChange(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to update client status")
        toast.error("Failed to update status", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to update client status:", error)
      setError("Failed to update client status")
      toast.error("Failed to update client status")
    } finally {
      setLoading(false)
    }
  }

  const currentStatusInfo = statusOptions.find(option => option.value === (client?.status || "active"))
  const selectedStatusInfo = statusOptions.find(option => option.value === selectedStatus)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Manage Client Status</DialogTitle>
          <DialogDescription>
            Change the status for <strong>{client?.name}</strong>
            {client?.company_name && ` (${client.company_name})`}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Current Status */}
          <div className="space-y-2">
            <Label className="text-sm font-medium text-muted-foreground">Current Status</Label>
            <div className="flex items-center gap-3">
              <StatusBadge status={client?.status || "active"} />
              <span className="text-sm text-muted-foreground">
                {currentStatusInfo?.description}
              </span>
            </div>
          </div>

          {/* Status Selection */}
          <div className="space-y-2">
            <Label htmlFor="status">New Status</Label>
            <Select
              value={selectedStatus}
              onValueChange={setSelectedStatus}
              disabled={loading}
            >
              <SelectTrigger id="status">
                <SelectValue placeholder="Select new status" />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={option.value} />
                      <div>
                        <div className="text-xs text-muted-foreground">{option.description}</div>
                      </div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedStatusInfo && (
              <p className="text-sm text-muted-foreground mt-2">
                {selectedStatusInfo.description}
              </p>
            )}
          </div>

          {/* Status Change Warning */}
          {selectedStatus === "archived" && client?.status !== "archived" && (
            <div className="rounded-md bg-amber-50 border border-amber-200 p-3">
              <p className="text-sm text-amber-800">
                <strong>Warning:</strong> Archiving this client will remove them from active client lists. You can restore them later if needed.
              </p>
            </div>
          )}

          {selectedStatus === "blocked" && client?.status !== "blocked" && (
            <div className="rounded-md bg-red-50 border border-red-200 p-3">
              <p className="text-sm text-red-800">
                <strong>Warning:</strong> Blocking this client will prevent them from being used in new invoices and transactions.
              </p>
            </div>
          )}
        </div>

        {error && (
          <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
            {error}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleStatusChange}
            disabled={loading || !selectedStatus || selectedStatus === (client?.status || "active")}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Updating...
              </>
            ) : (
              "Update Status"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
