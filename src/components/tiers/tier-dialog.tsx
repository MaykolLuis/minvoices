"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { useBusinessContext } from "@/contexts/business-context"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

interface TierDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tier: any | null
  onTierCreated?: () => void
}

export function TierDialog({ open, onOpenChange, tier, onTierCreated }: TierDialogProps) {
  const router = useRouter()
  const { activeBusiness } = useBusinessContext()
  const [isLoading, setIsLoading] = React.useState(false)
  const [formData, setFormData] = React.useState({
    name: "",
    discount_percentage: 0,
    description: "",
    is_default: false,
  })

  // Debug: Log business context state
  React.useEffect(() => {
    console.log("TierDialog - activeBusiness:", activeBusiness)
  }, [activeBusiness])

  React.useEffect(() => {
    if (tier && open) {
      setFormData({
        name: tier.name,
        discount_percentage: tier.discount_percentage || 0,
        description: tier.description || "",
        is_default: tier.is_default || false,
      })
    } else if (!tier && open) {
      setFormData({
        name: "",
        discount_percentage: 0,
        description: "",
        is_default: false,
      })
    }
  }, [tier, open])

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    console.log("Form submitted with data:", formData)
    
    let businessId: string | undefined = activeBusiness?.id
    
    // Fallback: try to get business ID from localStorage
    if (!businessId && typeof window !== "undefined") {
      businessId = localStorage.getItem("activeBusinessId") || undefined
      console.log("Fallback: Retrieved business ID from localStorage:", businessId)
    }
    
    if (!businessId) {
      console.error("No active business found")
      return
    }

    setIsLoading(true)
    try {
      const url = tier ? `/api/tiers/${tier.id}` : "/api/tiers"
      const method = tier ? "PUT" : "POST"
      
      const payload = {
        ...formData,
        business_id: businessId,
      }
      
      console.log("Sending request to:", url, "with method:", method, "and payload:", payload)

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      console.log("Response status:", response.status)
      
      if (!response.ok) {
        const errorData = await response.json()
        console.error("API error response:", errorData)
        throw new Error(errorData.error || "Failed to save tier")
      }

      const responseData = await response.json()
      console.log("API success response:", responseData)

      toast.success(tier ? "Tier updated" : "Tier created", { description: `"${formData.name}" has been ${tier ? "updated" : "created"}.` })
      onOpenChange(false)
      onTierCreated?.()
      router.refresh()
    } catch (error) {
      console.error("Failed to save tier:", error)
      toast.error("Failed to save tier", { description: error instanceof Error ? error.message : undefined })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{tier ? "Edit Tier" : "Add New Tier"}</DialogTitle>
          <DialogDescription>
            {tier 
              ? "Update the tier information. Click save when you're done."
              : "Create a new pricing tier. Click save when you're done."
            }
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Tier Name</Label>
            <Input
              id="name"
              placeholder="e.g., Standard, Silver, Gold"
              value={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="discount_percentage">Discount Percentage</Label>
            <Input
              id="discount_percentage"
              type="number"
              placeholder="0"
              step="0.1"
              value={formData.discount_percentage}
              onChange={(e) => {
                const value = parseFloat(e.target.value)
                handleChange("discount_percentage", isNaN(value) ? 0 : value)
              }}
            />
            <p className="text-xs text-muted-foreground">
              Use negative values for discounts (e.g., -5 for 5% off) 
              or positive for markup (e.g., 10 for 10% extra).
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Optional description of this tier..."
              value={formData.description}
              onChange={(e) => handleChange("description", e.target.value)}
            />
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="is_default"
              checked={formData.is_default}
              onCheckedChange={(checked) => handleChange("is_default", checked)}
            />
            <Label htmlFor="is_default" className="text-sm">
              Set as default tier for new clients
            </Label>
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
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Saving..." : tier ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
