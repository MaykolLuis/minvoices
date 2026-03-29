"use client"

import { useState, useEffect } from "react"
import { Layers } from "lucide-react"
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
import { TierSelector } from "@/components/ui/tier-selector"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

interface Tier {
  id: string
  name: string
  discount_percentage: number | null
  description: string | null
  is_default: boolean
}

interface ChangeClientTierDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: {
    id: string
    name: string
    tier_id?: string | null
    tier_name?: string | null
  } | null
  onSuccess?: () => void
}

export function ChangeClientTierDialog({ open, onOpenChange, client, onSuccess }: ChangeClientTierDialogProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tiers, setTiers] = useState<Tier[]>([])
  const [selectedTierId, setSelectedTierId] = useState<string>("")

  // Fetch tiers when dialog opens
  useEffect(() => {
    if (open) {
      fetchTiers()
    }
  }, [open])

  // Set current tier when client changes
  useEffect(() => {
    if (client && open) {
      setSelectedTierId(client.tier_id || "")
    }
  }, [client, open])

  const fetchTiers = async () => {
    try {
      const response = await fetch("/api/tiers")
      if (response.ok) {
        const data = await response.json()
        setTiers(data.tiers || [])
      }
    } catch (error) {
      console.error("Failed to fetch tiers:", error)
    }
  }

  const handleTierCreated = (newTier: any) => {
    // Add the new tier to the existing list
    setTiers(prev => [...prev, newTier])
    // Auto-select the new tier
    setSelectedTierId(newTier.id)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!client) return
    setError(null)

    if (!selectedTierId) {
      setError("Please select a tier")
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tier_id: selectedTierId,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to update client tier")
      }

      const newTier = tiers.find(t => t.id === selectedTierId)
      toast.success("Tier updated", { description: `"${client.name}" tier changed to ${newTier?.name || "new tier"}.` })
      onOpenChange(false)
      onSuccess?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update client tier")
      toast.error("Failed to update tier", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading) {
      onOpenChange(false)
    }
  }

  const currentTier = tiers.find(t => t.id === client?.tier_id)

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Change Pricing Tier</DialogTitle>
          <DialogDescription>
            Update the pricing tier for {client?.name}. This will affect the discounts applied to this client.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Current Tier</Label>
            <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
              <Layers className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">
                {currentTier ? (
                  <>
                    {currentTier.name}
                    {currentTier.discount_percentage && ` (${currentTier.discount_percentage}%)`}
                    {!!currentTier.is_default && " • Default"}
                  </>
                ) : (
                  "No tier assigned"
                )}
              </span>
            </div>
          </div>

          <TierSelector
            tiers={tiers}
            value={selectedTierId}
            onValueChange={setSelectedTierId}
            onAddNewTier={handleTierCreated}
            disabled={isLoading}
            label="New Tier"
            placeholder="Select new pricing tier..."
            required={true}
          />

          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Tier"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
