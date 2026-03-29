"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Star, Layers } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { TierSelector } from "@/components/ui/tier-selector"
import { ClientTagSelector } from "@/components/ui/client-tag-selector"
import { toast } from "sonner"

interface ClientTag {
  id: string
  name: string
  description: string | null
  color: string
  archived_at?: string | null
}

interface AddClientDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}


export function AddClientDialog({ open, onOpenChange, onSuccess }: AddClientDialogProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tiers, setTiers] = useState<any[]>([])
  const [tags, setTags] = useState<ClientTag[]>([])

  const [formData, setFormData] = useState({
    name: "",
    company_name: "",
    email: "",
    phone: "",
    address_line: "",
    city: "",
    state: "",
    postal_code: "",
    country: "",
    identification_number: "",
    vat_number: "",
    notes: "",
    is_favorite: false,
    tier_id: "",
    tag_ids: [] as string[],
  })

  // Fetch tiers when dialog opens
  useEffect(() => {
    if (open) {
      fetchTiers()
      fetchTags()
    }
  }, [open])

  const fetchTiers = async () => {
    try {
      const response = await fetch("/api/tiers")
      if (response.ok) {
        const data = await response.json()
        const tiersList = data.tiers || []
        setTiers(tiersList)
        // Set default tier if available
        const defaultTier = tiersList.find((t: any) => t.is_default)
        if (defaultTier) {
          setFormData(prev => ({ ...prev, tier_id: defaultTier.id }))
        }
      }
    } catch (error) {
      console.error("Failed to fetch tiers:", error)
    }
  }

  const fetchTags = async () => {
    try {
      const response = await fetch("/api/client-tags?includeArchived=true")
      if (response.ok) {
        const data = await response.json()
        setTags(data || [])
      }
    } catch (error) {
      console.error("Failed to fetch tags:", error)
    }
  }

  const handleTierCreated = (newTier: any) => {
    // Add the new tier to the existing list
    setTiers(prev => [...prev, newTier])
    // Auto-select the new tier
    setFormData(prev => ({ ...prev, tier_id: newTier.id }))
  }

  const handleChange = (field: string, value: string | boolean | string[]) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const resetForm = () => {
    // Find default tier to pre-select
    const defaultTier = tiers.find((t: any) => t.is_default)
    setFormData({
      name: "",
      company_name: "",
      email: "",
      phone: "",
      address_line: "",
      city: "",
      state: "",
      postal_code: "",
      country: "",
      identification_number: "",
      vat_number: "",
      notes: "",
      is_favorite: false,
      tier_id: defaultTier?.id || "",
      tag_ids: [],
    })
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!formData.name.trim()) {
      setError("Client name is required")
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to create client")
      }

      toast.success("Client created", { description: `${formData.name} has been added successfully.` })
      resetForm()
      onOpenChange(false)
      if (onSuccess) {
        onSuccess()
      } else {
        router.refresh()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create client")
      toast.error("Failed to create client", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading) {
      resetForm()
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[550px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Client</DialogTitle>
          <DialogDescription>
            Add a new client to your business. Clients can be selected when creating invoices.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  placeholder="Contact name"
                  value={formData.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company_name">Company Name</Label>
                <Input
                  id="company_name"
                  placeholder="Company name (optional)"
                  value={formData.company_name}
                  onChange={(e) => handleChange("company_name", e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="client@example.com"
                  value={formData.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  placeholder="+1 234 567 890"
                  value={formData.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3 rounded-lg border p-3 bg-muted/30">
            <Checkbox
              id="is_favorite"
              checked={formData.is_favorite}
              onCheckedChange={(checked) => handleChange("is_favorite", checked === true)}
              disabled={isLoading}
            />
            <div className="flex items-center gap-2">
              <Star className={`h-4 w-4 ${formData.is_favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
              <Label htmlFor="is_favorite" className="text-sm font-medium cursor-pointer">
                Mark as favorite client
              </Label>
            </div>
          </div>

          <TierSelector
            tiers={tiers}
            value={formData.tier_id}
            onValueChange={(value) => handleChange("tier_id", value)}
            onAddNewTier={handleTierCreated}
            disabled={isLoading}
          />

          <ClientTagSelector
            tags={tags}
            value={formData.tag_ids}
            onValueChange={(value) => handleChange("tag_ids", value)}
            disabled={isLoading}
          />

          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="address">
              <AccordionTrigger>Address</AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="address_line">Street Address</Label>
                  <Input
                    id="address_line"
                    placeholder="Street and number"
                    value={formData.address_line}
                    onChange={(e) => handleChange("address_line", e.target.value)}
                    disabled={isLoading}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      placeholder="City"
                      value={formData.city}
                      onChange={(e) => handleChange("city", e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state">State / Region</Label>
                    <Input
                      id="state"
                      placeholder="State or region"
                      value={formData.state}
                      onChange={(e) => handleChange("state", e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="postal_code">Postal Code</Label>
                    <Input
                      id="postal_code"
                      placeholder="Postal code"
                      value={formData.postal_code}
                      onChange={(e) => handleChange("postal_code", e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="country">Country</Label>
                    <Input
                      id="country"
                      placeholder="Country"
                      value={formData.country}
                      onChange={(e) => handleChange("country", e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="business-info">
              <AccordionTrigger>Business Information</AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="identification_number">ID Number (IČ)</Label>
                    <Input
                      id="identification_number"
                      placeholder="Business ID"
                      value={formData.identification_number}
                      onChange={(e) => handleChange("identification_number", e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="vat_number">VAT Number (DIČ)</Label>
                    <Input
                      id="vat_number"
                      placeholder="VAT ID"
                      value={formData.vat_number}
                      onChange={(e) => handleChange("vat_number", e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="notes">
              <AccordionTrigger>Notes</AccordionTrigger>
              <AccordionContent className="pt-2">
                <div className="space-y-2">
                  <Label htmlFor="notes">Internal Notes</Label>
                  <Textarea
                    id="notes"
                    placeholder="Add any notes about this client..."
                    value={formData.notes}
                    onChange={(e) => handleChange("notes", e.target.value)}
                    disabled={isLoading}
                    rows={3}
                  />
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>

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
                  Creating...
                </>
              ) : (
                "Create Client"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
