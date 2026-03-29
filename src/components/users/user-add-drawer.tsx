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
import { toast } from "sonner"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ProfessionSelector } from "@/components/ui/profession-selector"
import { InfoIcon, Loader2, UserPlus, User, Mail, Phone, MapPin, Building, Upload, Trash2, ImageIcon } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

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

const roleOptions = [
  { label: "Admin", value: "admin" },
  { label: "Employee", value: "employee" },
]

interface UserAddDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function UserAddDrawer({ open, onOpenChange, onSuccess }: UserAddDrawerProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [jobTitles, setJobTitles] = React.useState<JobTitle[]>([])
  const [newProfessionDialogOpen, setNewProfessionDialogOpen] = React.useState(false)
  const [newProfessionName, setNewProfessionName] = React.useState("")
  const [newProfessionDescription, setNewProfessionDescription] = React.useState("")
  const [selectedImage, setSelectedImage] = React.useState<File | null>(null)
  const [imagePreview, setImagePreview] = React.useState<string | null>(null)
  const imageInputRef = React.useRef<HTMLInputElement>(null)
  const [formValues, setFormValues] = React.useState({
    name: "",
    email: "",
    phone: "",
    jobTitleId: "",
    role: "employee",
    addressLine: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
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

  const resetForm = () => {
    setFormValues({
      name: "",
      email: "",
      phone: "",
      jobTitleId: "",
      role: "employee",
      addressLine: "",
      city: "",
      state: "",
      postalCode: "",
      country: "",
    })
    setError(null)
    setNewProfessionName("")
    setNewProfessionDescription("")
    setNewProfessionDialogOpen(false)
    setSelectedImage(null)
    setImagePreview(null)
    if (imageInputRef.current) imageInputRef.current.value = ""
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
        setError(data.error || "Failed to create profession")
        toast.error("Failed to create profession", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to create profession:", error)
      setError("Failed to create profession")
      toast.error("Failed to create profession")
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    setLoading(true)
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formValues.name,
          email: formValues.email,
          phone: formValues.phone || null,
          job_title_id: formValues.jobTitleId || null,
          role: formValues.role,
          address_line: formValues.addressLine || null,
          city: formValues.city || null,
          state: formValues.state || null,
          postal_code: formValues.postalCode || null,
          country: formValues.country || null,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        // Upload avatar if one was selected
        if (selectedImage && data.id) {
          try {
            const imgFormData = new FormData()
            imgFormData.append("image", selectedImage)
            await fetch(`/api/users/${data.id}/avatar`, { method: "POST", body: imgFormData })
          } catch (imgErr) {
            console.error("Failed to upload user avatar:", imgErr)
          }
        }
        toast.success("User created", { description: `${formValues.name} has been added successfully.` })
        resetForm()
        onOpenChange(false)
        onSuccess?.()
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create user")
        toast.error("Failed to create user", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to create user:", error)
      setError("Failed to create user")
      toast.error("Failed to create user")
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
              <SheetTitle className="text-lg font-semibold">Add New User</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                Invite a new member to your workspace
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
              <div className="flex items-center gap-2 text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-2">
                <InfoIcon className="h-4 w-4 shrink-0" />
                <span>Default password: <code className="font-mono font-medium bg-blue-100 px-1 rounded">User1234</code></span>
              </div>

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
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          setSelectedImage(file)
                          setImagePreview(URL.createObjectURL(file))
                        }
                      }}
                      className="hidden"
                      id="user-image-add"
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
                        onClick={() => {
                          setSelectedImage(null)
                          if (imagePreview) {
                            URL.revokeObjectURL(imagePreview)
                            setImagePreview(null)
                          }
                          if (imageInputRef.current) imageInputRef.current.value = ""
                        }}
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
                    <Label htmlFor="name">Full name</Label>
                    <InputWithIcon
                      icon={User}
                      id="name"
                      value={formValues.name}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter user's full name"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email address</Label>
                    <InputWithIcon
                      icon={Mail}
                      id="email"
                      type="email"
                      value={formValues.email}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="user@example.com"
                      required
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone (optional)</Label>
                      <InputWithIcon
                        icon={Phone}
                        id="phone"
                        value={formValues.phone}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, phone: e.target.value }))}
                        placeholder="+1 (555) 123-4567"
                      />
                    </div>
                    <div className="space-y-2">
                      <ProfessionSelector
                        jobTitles={jobTitles}
                        value={formValues.jobTitleId}
                        onValueChange={(value) => setFormValues(prev => ({ ...prev, jobTitleId: value }))}
                        onAddNewProfession={() => setNewProfessionDialogOpen(true)}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Select value={formValues.role} onValueChange={(value) => setFormValues((prev) => ({ ...prev, role: value }))}>
                      <SelectTrigger id="role">
                        <SelectValue placeholder="Select a role" />
                      </SelectTrigger>
                      <SelectContent>
                        {roleOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Address (optional)</h3>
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
                "Add User"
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
