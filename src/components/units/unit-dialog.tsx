"use client"

import * as React from "react"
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
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

interface Unit {
  id: string
  name: string
  abbreviation: string
  is_active: number
  created_at: string
}

interface UnitDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  unit: Unit | null
  onSuccess?: () => void
}

export function UnitDialog({ open, onOpenChange, unit, onSuccess }: UnitDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [formData, setFormData] = React.useState({
    name: "",
    abbreviation: "",
  })

  React.useEffect(() => {
    if (unit && open) {
      setFormData({
        name: unit.name,
        abbreviation: unit.abbreviation,
      })
    } else if (!unit && open) {
      setFormData({
        name: "",
        abbreviation: "",
      })
    }
    setError(null)
  }, [unit, open])

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.name.trim() || !formData.abbreviation.trim()) {
      setError("Name and abbreviation are required")
      return
    }

    setIsLoading(true)
    setError(null)
    
    try {
      const url = unit ? `/api/units/${unit.id}` : "/api/units"
      const method = unit ? "PUT" : "POST"

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to save unit")
      }

      toast.success(unit ? "Unit updated" : "Unit created", { description: `"${formData.name}" has been ${unit ? "updated" : "created"}.` })
      onOpenChange(false)
      onSuccess?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save unit")
      toast.error("Failed to save unit", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{unit ? "Edit Unit" : "Add New Unit"}</DialogTitle>
          <DialogDescription>
            {unit 
              ? "Update the unit information. Click save when you're done."
              : "Create a new measurement unit. Click save when you're done."
            }
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
              {error}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              placeholder="e.g., Pieces, Hour, Kilogram"
              value={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="abbreviation">Abbreviation</Label>
            <Input
              id="abbreviation"
              placeholder="e.g., pcs, hr, kg"
              value={formData.abbreviation}
              onChange={(e) => handleChange("abbreviation", e.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">
              Short form displayed on invoices and product listings.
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
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {unit ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
