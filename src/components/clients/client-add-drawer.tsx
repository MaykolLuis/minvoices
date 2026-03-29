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
import { Loader2, UserPlus, User, Mail, Phone, MapPin, Building, FileText, Hash, Star, Layers, Upload, Trash2, ImageIcon } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { TierSelector } from "@/components/ui/tier-selector"
import { ClientTagSelector } from "@/components/ui/client-tag-selector"
import { toast } from "sonner"

// Helper component for input with icon
const InputWithIcon = ({ icon: Icon, ...props }: React.ComponentProps<typeof Input> & { icon: any }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Input {...props} className="pl-10" />
  </div>
)

interface ClientAddDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  onClientCreated?: (client: { id: string; name: string; email: string | null; company_name: string | null; address_line: string | null; city: string | null; postal_code: string | null; country: string | null; tier_id: string | null }) => void
}

export function ClientAddDrawer({ open, onOpenChange, onSuccess, onClientCreated }: ClientAddDrawerProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [tiers, setTiers] = React.useState<any[]>([])
  const [tags, setTags] = React.useState<any[]>([])
  const [defaultTagIds, setDefaultTagIds] = React.useState<string[]>([])
  const [selectedImage, setSelectedImage] = React.useState<File | null>(null)
  const [imagePreview, setImagePreview] = React.useState<string | null>(null)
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
    tierId: "",
    tagIds: [] as string[],
  })

  // Fetch tiers when drawer opens
  React.useEffect(() => {
    if (open) {
      fetchTiers()
      fetchTags()
      // Reset form when opening (but don't clear tierId yet)
      setFormValues(prev => ({
        ...prev,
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
        tagIds: [],
      }))
    }
  }, [open])


  // Set default tier when tiers are loaded
  React.useEffect(() => {
    if (tiers.length > 0 && open) {
      const defaultTier = tiers.find((t: any) => t.is_default)
      if (defaultTier) {
        setFormValues(prev => ({ ...prev, tierId: defaultTier.id }))
      } else if (tiers.length > 0) {
        // If no default tier, select the first tier
        setFormValues(prev => ({ ...prev, tierId: tiers[0].id }))
      }
    }
  }, [tiers, open])

  const fetchTiers = async () => {
    try {
      const response = await fetch("/api/tiers")
      if (response.ok) {
        const data = await response.json()
        const tiersList = data.tiers || []
        setTiers(tiersList)
      }
    } catch (error) {
      console.error("Failed to fetch tiers:", error)
    }
  }

  const handleTierCreated = (newTier: any) => {
    setTiers((prev) => [...prev, newTier])
    setFormValues((prev) => ({ ...prev, tierId: newTier.id }))
  }

  const handleTagCreated = (newTag: any) => {
    setTags((prev) => [...prev, newTag])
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

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
    if (!allowedTypes.includes(file.type)) {
      setError("Invalid file type. Allowed: PNG, JPG, JPEG, WebP")
      return
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError("File too large. Maximum size is 5MB")
      return
    }

    setSelectedImage(file)
    setImagePreview(URL.createObjectURL(file))
    setError(null)
  }

  const handleImageRemove = () => {
    setSelectedImage(null)
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview)
      setImagePreview(null)
    }
    if (imageInputRef.current) {
      imageInputRef.current.value = ""
    }
  }

  const resetForm = () => {
    // Reset form but keep the current tierId
    setFormValues(prev => ({
      ...prev,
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
      tagIds: [],
    }))
    setError(null)
    handleImageRemove()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!formValues.name.trim()) {
      setError("Client name is required")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/clients", {
        method: "POST",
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
          tier_id: formValues.tierId || null,
          tag_ids: formValues.tagIds,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        
        // Upload image if one was selected
        if (selectedImage && data.client?.id) {
          try {
            const imageFormData = new FormData()
            imageFormData.append("image", selectedImage)
            await fetch(`/api/clients/${data.client.id}/image`, {
              method: "POST",
              body: imageFormData,
            })
          } catch (imageError) {
            console.error("Failed to upload client image:", imageError)
            // Don't fail the whole operation if image upload fails
          }
        }
        
        toast.success("Client created", { description: `${formValues.name} has been added successfully.` })
        resetForm()
        onOpenChange(false)
        onSuccess?.()
        if (onClientCreated && data.client) {
          onClientCreated({
            id: data.client.id,
            name: data.client.name,
            email: data.client.email || null,
            company_name: data.client.company_name || null,
            address_line: data.client.address_line || null,
            city: data.client.city || null,
            postal_code: data.client.postal_code || null,
            country: data.client.country || null,
            tier_id: data.client.tier_id || formValues.tierId || null,
          })
        }
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create client")
        toast.error("Failed to create client", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to create client:", error)
      setError("Failed to create client")
      toast.error("Failed to create client")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(isOpen) => {
      if (!isOpen) resetForm()
      onOpenChange(isOpen)
    }}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <UserPlus className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <SheetTitle className="text-lg font-semibold">Add New Client</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                Add a new client to your business
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
              {error && (
                <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                  {error}
                </div>
              )}

              {/* Profile Image Section */}
              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Profile Image</h3>
                <div className="flex flex-col items-center gap-4">
                  <div className="relative">
                    {imagePreview ? (
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="size-24 rounded-full object-cover border-2 border-muted"
                      />
                    ) : (
                      <div className="size-24 rounded-full bg-muted flex items-center justify-center border-2 border-dashed border-muted-foreground/30">
                        <ImageIcon className="size-8 text-muted-foreground/50" />
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/webp"
                      onChange={handleImageSelect}
                      className="hidden"
                      id="client-image-add"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => imageInputRef.current?.click()}
                    >
                      <Upload className="size-4 mr-2" />
                      {imagePreview ? "Change" : "Upload"}
                    </Button>
                    {imagePreview && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleImageRemove}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-4 mr-2" />
                        Remove
                      </Button>
                    )}
                  </div>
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
                    <Label htmlFor="name">Client name <span className="text-destructive">*</span></Label>
                    <InputWithIcon
                      icon={User}
                      id="name"
                      value={formValues.name}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter client's name"
                      required
                    />
                  </div>
                  <TierSelector
                    tiers={tiers}
                    value={formValues.tierId}
                    onValueChange={(value) => setFormValues((prev) => ({ ...prev, tierId: value }))}
                    onAddNewTier={handleTierCreated}
                  />
                  <ClientTagSelector
                    tags={tags}
                    value={formValues.tagIds}
                    onValueChange={(value) => setFormValues((prev) => ({ ...prev, tagIds: value }))}
                    label="Client Tags"
                    onAddNewTag={handleTagCreated}
                  />
                  <div className="space-y-2">
                    <Label htmlFor="companyName">Company name <span className="text-muted-foreground text-xs">(optional)</span></Label>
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
                      <Label htmlFor="email">Email <span className="text-muted-foreground text-xs">(optional)</span></Label>
                      <InputWithIcon
                        icon={Mail}
                        id="email"
                        type="email"
                        value={formValues.email}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, email: e.target.value }))}
                        placeholder="client@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone <span className="text-muted-foreground text-xs">(optional)</span></Label>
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
                <h3 className="text-sm font-medium text-foreground">Address <span className="text-muted-foreground text-xs font-normal">(optional)</span></h3>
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
                <h3 className="text-sm font-medium text-foreground">Business Information <span className="text-muted-foreground text-xs font-normal">(optional)</span></h3>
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
                <h3 className="text-sm font-medium text-foreground">Notes <span className="text-muted-foreground text-xs font-normal">(optional)</span></h3>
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
                  Adding...
                </>
              ) : (
                "Add Client"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
