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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ProfessionSelector } from "@/components/ui/profession-selector"
import { Loader2, User, Mail, Phone, MapPin, Building, FileText, CreditCard, Upload, Trash2, ImageIcon } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toast } from "sonner"

// Helper component for input with icon
const InputWithIcon = ({ icon: Icon, ...props }: React.ComponentProps<typeof Input> & { icon: any }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Input {...props} className="pl-10" />
  </div>
)

// Helper component for select with icon
const SelectWithIcon = ({ icon: Icon, children, placeholder, ...props }: React.ComponentProps<typeof Select> & { icon: any, children: React.ReactNode, placeholder?: string }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
    <Select {...props}>
      <SelectTrigger className="pl-10">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {children}
      </SelectContent>
    </Select>
  </div>
)

interface JobTitle {
  id: string
  name: string
  description: string | null
}

interface UserEditDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: {
    id: string
    name: string
    email: string
    phone?: string | null
    jobTitle?: string | null
    job_title_id?: string | null
    role: string
    address_line?: string | null
    city?: string | null
    state?: string | null
    postal_code?: string | null
    country?: string | null
    identification_number?: string | null
    bank_account?: string | null
    profile_image?: string | null
    thumbnail_path?: string | null
  } | null
  onSuccess?: () => void
}

export function UserEditDrawer({ open, onOpenChange, user, onSuccess }: UserEditDrawerProps) {
  const [loading, setLoading] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [jobTitles, setJobTitles] = React.useState<JobTitle[]>([])
  const [imagePath, setImagePath] = React.useState<string | null>(null)
  const [imageUploading, setImageUploading] = React.useState(false)
  const [imageDeleting, setImageDeleting] = React.useState(false)
  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const [newProfessionDialogOpen, setNewProfessionDialogOpen] = React.useState(false)
  const [newProfessionName, setNewProfessionName] = React.useState("")
  const [newProfessionDescription, setNewProfessionDescription] = React.useState("")
  const [formValues, setFormValues] = React.useState({
    name: "",
    email: "",
    phone: "",
    jobTitleId: "",
    addressLine: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
    identificationNumber: "",
    bankAccount: "",
  })

  // Fetch job titles
  React.useEffect(() => {
    const fetchJobTitles = async () => {
      try {
        const response = await fetch("/api/job-titles")
        if (response.ok) {
          const data = await response.json()
          setJobTitles(data)
        }
      } catch (error) {
        console.error("Error fetching professions:", error)
      }
    }
    fetchJobTitles()
  }, [])

  // Update form values when job titles are loaded and user is available
  React.useEffect(() => {
    if (user && jobTitles.length > 0) {
      // Try to find job title ID from user's jobTitle string
      let currentJobTitleId = user.job_title_id || ""
      
      // If no ID, try to find by jobTitle name
      if (!currentJobTitleId && user.jobTitle) {
        const matchingJobTitle = jobTitles.find(jt => 
          jt.name.toLowerCase() === user.jobTitle!.toLowerCase()
        )
        currentJobTitleId = matchingJobTitle?.id || ""
      }
      
      setFormValues(prev => ({
        ...prev,
        jobTitleId: currentJobTitleId,
      }))
    }
  }, [user, jobTitles])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    
    if (!formValues.name.trim()) {
      newErrors.name = "Name is required"
    }
    
    if (!formValues.email.trim()) {
      newErrors.email = "Email is required"
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formValues.email.trim())) {
      newErrors.email = "Please enter a valid email address"
    }

    if (formValues.phone && !/^[+]?[\d\s()-]{7,}$/.test(formValues.phone.trim())) {
      newErrors.phone = "Please enter a valid phone number"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleAddNewProfession = async () => {
    if (!newProfessionName.trim()) return

    try {
      const response = await fetch("/api/job-titles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProfessionName.trim(),
          description: newProfessionDescription.trim() || null,
        }),
      })

      if (response.ok) {
        const newJobTitle = await response.json()
        setJobTitles(prev => [...prev, newJobTitle])
        setFormValues(prev => ({ ...prev, jobTitleId: newJobTitle.id }))
        setNewProfessionName("")
        setNewProfessionDescription("")
        setNewProfessionDialogOpen(false)
        toast.success("Profession created", { description: `"${newJobTitle.name}" has been added.` })
      } else {
        const data = await response.json()
        setErrors({ form: data.error || "Failed to create profession" })
        toast.error("Failed to create profession", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to create profession:", error)
      setErrors({ form: "Failed to create profession" })
      toast.error("Failed to create profession")
    }
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setImageUploading(true)
    try {
      const formData = new FormData()
      formData.append("image", file)
      const res = await fetch(`/api/users/${user.id}/avatar`, { method: "POST", body: formData })
      if (res.ok) {
        const data = await res.json()
        setImagePath(data.profile_image)
        toast.success("Avatar uploaded")
      } else {
        const data = await res.json()
        toast.error("Failed to upload avatar", { description: data.error })
      }
    } catch (err) {
      console.error("Failed to upload avatar:", err)
      toast.error("Failed to upload avatar")
    } finally {
      setImageUploading(false)
      if (imageInputRef.current) imageInputRef.current.value = ""
    }
  }

  const handleImageDelete = async () => {
    if (!user) return
    setImageDeleting(true)
    try {
      const res = await fetch(`/api/users/${user.id}/avatar`, { method: "DELETE" })
      if (res.ok) {
        setImagePath(null)
        toast.success("Avatar removed")
      } else {
        const data = await res.json()
        toast.error("Failed to remove avatar", { description: data.error })
      }
    } catch (err) {
      console.error("Failed to remove avatar:", err)
      toast.error("Failed to remove avatar")
    } finally {
      setImageDeleting(false)
    }
  }

  React.useEffect(() => {
    if (user && open) {
      setErrors({})
      setImagePath(user.profile_image || null)
      setFormValues(prev => ({
        ...prev,
        name: user.name ?? "",
        email: user.email ?? "",
        phone: user.phone ?? "",
        addressLine: user.address_line ?? "",
        city: user.city ?? "",
        state: user.state ?? "",
        postalCode: user.postal_code ?? "",
        country: user.country ?? "",
        identificationNumber: user.identification_number ?? "",
        bankAccount: user.bank_account ?? "",
        // Don't override jobTitleId if it's already set
        jobTitleId: prev.jobTitleId || "",
      }))
    }
  }, [user, open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return

    if (!validateForm()) return

    setLoading(true)
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formValues.name,
          email: formValues.email,
          phone: formValues.phone || null,
          job_title_id: formValues.jobTitleId || null,
          address_line: formValues.addressLine || null,
          city: formValues.city || null,
          state: formValues.state || null,
          postal_code: formValues.postalCode || null,
          country: formValues.country || null,
          identification_number: formValues.identificationNumber || null,
          bank_account: formValues.bankAccount || null,
        }),
      })

      if (response.ok) {
        toast.success("User updated", { description: `${formValues.name} has been updated successfully.` })
        onOpenChange(false)
        onSuccess?.()
      } else {
        const data = await response.json()
        // Map server error to form field
        if (data.error) {
          if (data.error.toLowerCase().includes("email")) {
            setErrors({ email: data.error })
          } else if (data.error.toLowerCase().includes("phone")) {
            setErrors({ phone: data.error })
          } else if (data.error.toLowerCase().includes("name")) {
            setErrors({ name: data.error })
          } else {
            setErrors({ form: data.error })
          }
          toast.error("Failed to update user", { description: data.error })
        }
      }
    } catch (error) {
      console.error("Failed to update user:", error)
      setErrors({ form: "Failed to update user" })
      toast.error("Failed to update user")
    } finally {
      setLoading(false)
    }
  }

  if (!user) return null

  const isOwner = user.role === "owner"

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <SheetTitle className="text-lg font-semibold">Edit User</SheetTitle>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
              #{user.id.slice(0, 8)}
            </span>
          </div>
          <SheetDescription className="sr-only">
            Edit details for {user.name}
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
                        alt={user.name}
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
                      id="user-image-edit"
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
                  <p className="text-xs text-muted-foreground text-center">
                    PNG, JPG or WebP. Max 5MB.
                  </p>
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Personal Information</h3>
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">
                      Full name <span className="text-destructive">*</span>
                    </Label>
                    <InputWithIcon
                      icon={User}
                      id="name"
                      value={formValues.name}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter user's full name"
                      className={errors.name ? "border-destructive" : ""}
                    />
                    {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">
                      Email address <span className="text-destructive">*</span>
                    </Label>
                    <InputWithIcon
                      icon={Mail}
                      id="email"
                      type="email"
                      value={formValues.email}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="user@example.com"
                      className={errors.email ? "border-destructive" : ""}
                    />
                    {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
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
                        className={errors.phone ? "border-destructive" : ""}
                      />
                      {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
                    </div>
                    <div className="space-y-2">
                      <ProfessionSelector
                        jobTitles={jobTitles}
                        value={formValues.jobTitleId}
                        onValueChange={(value) => setFormValues((prev) => ({ ...prev, jobTitleId: value }))}
                        onAddNewProfession={() => setNewProfessionDialogOpen(true)}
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

              {isOwner && (
                <>
                  <Separator />
                  <section className="space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Business Information</h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="identificationNumber">Tax ID / IČO</Label>
                        <InputWithIcon
                          icon={FileText}
                          id="identificationNumber"
                          value={formValues.identificationNumber}
                          onChange={(e) => setFormValues((prev) => ({ ...prev, identificationNumber: e.target.value }))}
                          placeholder="Enter tax ID number"
                        />
                        <p className="text-xs text-muted-foreground">Required for owners</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="bankAccount">Bank account</Label>
                        <InputWithIcon
                          icon={CreditCard}
                          id="bankAccount"
                          value={formValues.bankAccount}
                          onChange={(e) => setFormValues((prev) => ({ ...prev, bankAccount: e.target.value }))}
                          placeholder="Enter bank account number"
                        />
                        <p className="text-xs text-muted-foreground">Required for owners</p>
                      </div>
                    </div>
                  </section>
                </>
              )}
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

        {/* New Profession Dialog */}
        {newProfessionDialogOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-background rounded-lg shadow-lg p-6 w-full max-w-md mx-4">
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">Add New Profession</h3>
                  <p className="text-sm text-muted-foreground">
                    Create a new profession that can be assigned to users.
                  </p>
                </div>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="newProfessionName">Profession name</Label>
                    <Input
                      id="newProfessionName"
                      value={newProfessionName}
                      onChange={(e) => setNewProfessionName(e.target.value)}
                      placeholder="e.g. Software Engineer"
                      autoFocus
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="newProfessionDescription">Description (optional)</Label>
                    <textarea
                      id="newProfessionDescription"
                      value={newProfessionDescription}
                      onChange={(e) => setNewProfessionDescription(e.target.value)}
                      placeholder="Brief description of the profession responsibilities and requirements..."
                      className="w-full min-h-[80px] px-3 py-2 text-sm border border-input bg-background rounded-md outline-none outline-offset-0 placeholder:text-muted-foreground focus-visible:outline-[3px] focus-visible:ring-ring resize-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setNewProfessionDialogOpen(false)
                      setNewProfessionName("")
                      setNewProfessionDescription("")
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleAddNewProfession}
                    disabled={!newProfessionName.trim()}
                  >
                    Add Profession
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
