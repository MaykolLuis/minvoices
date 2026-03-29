"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, User, Mail, Phone, MapPin, Building, FileText, Hash, Star, Layers, Upload, Trash2, ImageIcon } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { StatusBadge } from "@/components/ui/status-badge"
import { ClientTagSelector } from "@/components/ui/client-tag-selector"
import { toast } from "sonner"

// Helper component for input with icon
const InputWithIcon = ({ icon: Icon, ...props }: React.ComponentProps<typeof Input> & { icon: any }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Input {...props} className="pl-10" />
  </div>
)

interface Client {
  id: string
  name: string
  company_name: string | null
  email: string | null
  phone: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  identification_number: string | null
  vat_number: string | null
  notes: string | null
  is_favorite?: number
  status?: "active" | "inactive" | "blocked" | "archived"
  tier_id?: string | null
  image_path?: string | null
  thumbnail_path?: string | null
}

interface ClientEditDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: Client | null
  onSuccess?: () => void
}

const statusOptions = [
  { value: "active", label: "Active", description: "Client is active and can be used in invoices" },
  { value: "inactive", label: "Inactive", description: "Client is temporarily inactive" },
  { value: "blocked", label: "Blocked", description: "Client is blocked and cannot be used" },
  { value: "archived", label: "Archived", description: "Client is archived and hidden from active lists" },
] as const

export function ClientEditDrawer({ open, onOpenChange, client, onSuccess }: ClientEditDrawerProps) {
  const [loading, setLoading] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [tiers, setTiers] = React.useState<any[]>([])
  const [tags, setTags] = React.useState<any[]>([])
  const [imagePath, setImagePath] = React.useState<string | null>(null)
  const [imageUploading, setImageUploading] = React.useState(false)
  const [imageDeleting, setImageDeleting] = React.useState(false)
  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const [formValues, setFormValues] = React.useState({
    name: "",
    companyName: "",
    email: "",
    phone: "",
    addressLine: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
    identificationNumber: "",
    vatNumber: "",
    notes: "",
    isFavorite: false,
    status: "active" as "active" | "inactive" | "blocked" | "archived",
    tierId: "",
    tagIds: [] as string[],
  })

  // Fetch tiers when drawer opens
  React.useEffect(() => {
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
        setTiers(data.tiers || [])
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
        setTags(data.tags || [])
      }
    } catch (error) {
      console.error("Failed to fetch client tags:", error)
    }
  }

  const handleTagCreated = (newTag: { id: string }) => {
    setTags((prev) => [...prev, newTag])
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !client) return

    setImageUploading(true)
    try {
      const formData = new FormData()
      formData.append("image", file)

      const response = await fetch(`/api/clients/${client.id}/image`, {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        setImagePath(data.image_path)
      } else {
        const data = await response.json()
        setErrors({ image: data.error || "Failed to upload image" })
      }
    } catch (error) {
      console.error("Failed to upload image:", error)
      setErrors({ image: "Failed to upload image" })
    } finally {
      setImageUploading(false)
      if (imageInputRef.current) {
        imageInputRef.current.value = ""
      }
    }
  }

  const handleImageDelete = async () => {
    if (!client) return

    setImageDeleting(true)
    try {
      const response = await fetch(`/api/clients/${client.id}/image`, {
        method: "DELETE",
      })

      if (response.ok) {
        setImagePath(null)
      } else {
        const data = await response.json()
        setErrors({ image: data.error || "Failed to delete image" })
      }
    } catch (error) {
      console.error("Failed to delete image:", error)
      setErrors({ image: "Failed to delete image" })
    } finally {
      setImageDeleting(false)
    }
  }

  React.useEffect(() => {
    if (client && open) {
      setErrors({})
      setImagePath(client.image_path || null)
      setFormValues({
        name: client.name ?? "",
        companyName: client.company_name ?? "",
        email: client.email ?? "",
        phone: client.phone ?? "",
        addressLine: client.address_line ?? "",
        city: client.city ?? "",
        state: client.state ?? "",
        postalCode: client.postal_code ?? "",
        country: client.country ?? "",
        identificationNumber: client.identification_number ?? "",
        vatNumber: client.vat_number ?? "",
        notes: client.notes ?? "",
        isFavorite: client.is_favorite === 1,
        status: client.status ?? "active",
        tierId: client.tier_id ?? "",
        tagIds: [],
      })

      fetch(`/api/clients/${client.id}`)
        .then((response) => response.ok ? response.json() : null)
        .then((data) => {
          if (data?.tags) {
            setFormValues((prev) => ({
              ...prev,
              tagIds: data.tags.map((tag: { id: string }) => tag.id),
            }))
          }
        })
        .catch((error) => console.error("Failed to fetch client tags:", error))
    }
  }, [client, open])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    
    if (!formValues.name.trim()) {
      newErrors.name = "Client name is required"
    }
    
    if (formValues.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formValues.email.trim())) {
      newErrors.email = "Please enter a valid email address"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!client) return

    if (!validateForm()) return

    setLoading(true)
    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formValues.name,
          company_name: formValues.companyName || null,
          email: formValues.email || null,
          phone: formValues.phone || null,
          address_line: formValues.addressLine || null,
          city: formValues.city || null,
          state: formValues.state || null,
          postal_code: formValues.postalCode || null,
          country: formValues.country || null,
          identification_number: formValues.identificationNumber || null,
          vat_number: formValues.vatNumber || null,
          notes: formValues.notes || null,
          is_favorite: formValues.isFavorite,
          status: formValues.status,
          tier_id: formValues.tierId || null,
          tag_ids: formValues.tagIds,
        }),
      })

      if (response.ok) {
        toast.success("Client updated", { description: `${formValues.name} has been updated successfully.` })
        onOpenChange(false)
        onSuccess?.()
      } else {
        const data = await response.json()
        if (data.error) {
          if (data.error.toLowerCase().includes("email")) {
            setErrors({ email: data.error })
          } else if (data.error.toLowerCase().includes("name")) {
            setErrors({ name: data.error })
          } else {
            setErrors({ form: data.error })
          }
          toast.error("Failed to update client", { description: data.error })
        }
      }
    } catch (error) {
      console.error("Failed to update client:", error)
      setErrors({ form: "Failed to update client" })
      toast.error("Failed to update client")
    } finally {
      setLoading(false)
    }
  }

  if (!client) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <SheetTitle className="text-lg font-semibold">Edit Client</SheetTitle>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
              #{client.id.slice(0, 8)}
            </span>
          </div>
          <SheetDescription className="sr-only">
            Edit details for {client.name}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
              {errors.form && (
                <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                  {errors.form}
                </div>
              )}

              {/* Profile Image Section */}
              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Profile Image</h3>
                <div className="flex flex-col items-center gap-4">
                  <div className="relative">
                    {imagePath ? (
                      <img
                        src={imagePath}
                        alt={formValues.name || "Client"}
                        className="size-24 rounded-full object-cover border-2 border-muted"
                      />
                    ) : (
                      <div className="size-24 rounded-full bg-muted flex items-center justify-center border-2 border-dashed border-muted-foreground/30">
                        <ImageIcon className="size-8 text-muted-foreground/50" />
                      </div>
                    )}
                    {(imageUploading || imageDeleting) && (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-full">
                        <Loader2 className="size-6 animate-spin text-muted-foreground" />
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                      id="client-image-upload"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={imageUploading || imageDeleting}
                    >
                      <Upload className="size-4 mr-2" />
                      {imagePath ? "Change" : "Upload"}
                    </Button>
                    {imagePath && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleImageDelete}
                        disabled={imageUploading || imageDeleting}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-4 mr-2" />
                        Remove
                      </Button>
                    )}
                  </div>
                  {errors.image && (
                    <p className="text-xs text-destructive">{errors.image}</p>
                  )}
                  <p className="text-xs text-muted-foreground text-center">
                    PNG, JPG or WebP. Max 5MB.
                  </p>
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Client Information</h3>
                <div className="grid gap-4">
                  <div className="flex items-center space-x-3 rounded-lg border p-3 bg-muted/30">
                    <Checkbox
                      id="isFavorite"
                      checked={formValues.isFavorite}
                      onCheckedChange={(checked) => setFormValues((prev) => ({ ...prev, isFavorite: checked === true }))}
                    />
                    <div className="flex items-center gap-2">
                      <Star className={`h-4 w-4 ${formValues.isFavorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                      <Label htmlFor="isFavorite" className="text-sm font-medium cursor-pointer">
                        Mark as favorite client
                      </Label>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status">Client Status</Label>
                    <Select
                      value={formValues.status}
                      onValueChange={(value: "active" | "inactive" | "blocked" | "archived") => 
                        setFormValues((prev) => ({ ...prev, status: value }))
                      }
                    >
                      <SelectTrigger id="status">
                        <SelectValue placeholder="Select status" />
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
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tier">Pricing Tier</Label>
                    <div className="relative">
                      <Layers className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
                      <Select
                        value={formValues.tierId}
                        onValueChange={(value) => setFormValues((prev) => ({ ...prev, tierId: value }))}
                      >
                        <SelectTrigger className="pl-10">
                          <SelectValue placeholder="Select pricing tier..." />
                        </SelectTrigger>
                        <SelectContent>
                          {tiers.map((tier) => (
                            <SelectItem key={tier.id} value={tier.id}>
                              {tier.name}
                              {tier.discount_percentage ? ` (${tier.discount_percentage}%)` : ""}
                              {tier.is_default ? " • Default" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Pricing tier determines discounts applied to this client
                    </p>
                  </div>
                  <ClientTagSelector
                    tags={tags}
                    value={formValues.tagIds}
                    onValueChange={(value) => setFormValues((prev) => ({ ...prev, tagIds: value }))}
                    label="Client Tags"
                    onAddNewTag={handleTagCreated}
                  />
                  <div className="space-y-2">
                    <Label htmlFor="name">
                      Client name <span className="text-destructive">*</span>
                    </Label>
                    <InputWithIcon
                      icon={User}
                      id="name"
                      value={formValues.name}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter client's name"
                      className={errors.name ? "border-destructive" : ""}
                    />
                    {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyName">
                      Company name <span className="text-muted-foreground text-xs">(optional)</span>
                    </Label>
                    <InputWithIcon
                      icon={Building}
                      id="companyName"
                      value={formValues.companyName}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, companyName: e.target.value }))}
                      placeholder="Enter company name"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="email">
                        Email <span className="text-muted-foreground text-xs">(optional)</span>
                      </Label>
                      <InputWithIcon
                        icon={Mail}
                        id="email"
                        type="email"
                        value={formValues.email}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, email: e.target.value }))}
                        placeholder="client@example.com"
                        className={errors.email ? "border-destructive" : ""}
                      />
                      {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">
                        Phone <span className="text-muted-foreground text-xs">(optional)</span>
                      </Label>
                      <InputWithIcon
                        icon={Phone}
                        id="phone"
                        value={formValues.phone}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, phone: e.target.value }))}
                        placeholder="+1 (555) 123-4567"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">
                  Address <span className="text-muted-foreground text-xs font-normal">(optional)</span>
                </h3>
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="addressLine">Street address</Label>
                    <InputWithIcon
                      icon={MapPin}
                      id="addressLine"
                      value={formValues.addressLine}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, addressLine: e.target.value }))}
                      placeholder="Enter street address"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="city">City</Label>
                      <InputWithIcon
                        icon={Building}
                        id="city"
                        value={formValues.city}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, city: e.target.value }))}
                        placeholder="Enter city"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="state">State / Province</Label>
                      <InputWithIcon
                        icon={Building}
                        id="state"
                        value={formValues.state}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, state: e.target.value }))}
                        placeholder="Enter state/province"
                      />
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="postalCode">Postal code</Label>
                      <InputWithIcon
                        icon={MapPin}
                        id="postalCode"
                        value={formValues.postalCode}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, postalCode: e.target.value }))}
                        placeholder="Enter postal code"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="country">Country</Label>
                      <InputWithIcon
                        icon={MapPin}
                        id="country"
                        value={formValues.country}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, country: e.target.value }))}
                        placeholder="Enter country"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Business Information</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="identificationNumber">ID Number (IČ)</Label>
                    <InputWithIcon
                      icon={Hash}
                      id="identificationNumber"
                      value={formValues.identificationNumber}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, identificationNumber: e.target.value }))}
                      placeholder="Enter business ID"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="vatNumber">VAT Number (DIČ)</Label>
                    <InputWithIcon
                      icon={FileText}
                      id="vatNumber"
                      value={formValues.vatNumber}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, vatNumber: e.target.value }))}
                      placeholder="Enter VAT ID"
                    />
                  </div>
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Notes</h3>
                <div className="space-y-2">
                  <Textarea
                    id="notes"
                    value={formValues.notes}
                    onChange={(e) => setFormValues((prev) => ({ ...prev, notes: e.target.value }))}
                    placeholder="Add any notes about this client..."
                    rows={3}
                  />
                </div>
              </section>
            </div>
          </div>

          <div className="border-t p-4 flex items-center justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
