"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"

interface ChangeSortOrderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tier: any | null
  allTiers?: any[]
  onTierUpdated?: () => void
}

export function ChangeSortOrderDialog({ open, onOpenChange, tier, allTiers = [], onTierUpdated }: ChangeSortOrderDialogProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = React.useState(false)
  const [sortOrder, setSortOrder] = React.useState<string>("")

  React.useEffect(() => {
    if (tier && open) {
      setSortOrder(String(tier.sort_order || 1))
    }
  }, [tier, open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tier) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/tiers/${tier.id}/sort-order`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sort_order: parseInt(sortOrder) }),
      })

      if (!response.ok) {
        throw new Error("Failed to update sort order")
      }

      onOpenChange(false)
      onTierUpdated?.()
      router.refresh()
    } catch (error) {
      console.error("Failed to update sort order:", error)
    } finally {
      setIsLoading(false)
    }
  }

  // Get sorted tiers for display
  const sortedTiers = [...allTiers].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  
  // Generate available positions (1 to max + 1)
  const maxOrder = Math.max(...allTiers.map(t => t.sort_order || 0), 0)
  const availablePositions = Array.from({ length: maxOrder + 1 }, (_, i) => i + 1)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>Change Sort Order</DialogTitle>
          <DialogDescription>
            Update the display order for "<span className="font-medium">{tier?.name}</span>". 
            Lower numbers appear first in the list.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Current Order Display */}
          <div className="rounded-md border p-3 bg-muted/50">
            <p className="text-sm font-medium mb-2">Current Order</p>
            <div className="flex flex-wrap gap-2">
              {sortedTiers.map((t, index) => (
                <Badge 
                  key={t.id} 
                  variant={t.id === tier?.id ? "default" : "outline"}
                  className="text-xs"
                >
                  {index + 1}. {t.name}
                </Badge>
              ))}
            </div>
          </div>

          {/* Position Selector */}
          <div className="space-y-2">
            <Label htmlFor="sort_order">New Position</Label>
            <Select value={sortOrder} onValueChange={setSortOrder}>
              <SelectTrigger>
                <SelectValue placeholder="Select position..." />
              </SelectTrigger>
              <SelectContent>
                {availablePositions.map((pos) => {
                  const tierAtPos = sortedTiers.find((t, idx) => idx + 1 === pos)
                  const isCurrent = tier?.sort_order === pos
                  return (
                    <SelectItem key={pos} value={String(pos)}>
                      Position {pos}
                      {tierAtPos && !isCurrent && ` (currently: ${tierAtPos.name})`}
                      {isCurrent && " (current)"}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Tiers are displayed in ascending order. Position 1 appears first.
            </p>
          </div>

          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || sortOrder === String(tier?.sort_order)}>
              {isLoading ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
