"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"

import { Loader2, User, Phone, CreditCard, Mail, MapPin, Building, FileText, Upload, Trash2, ImageIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ProfessionSelector } from "@/components/ui/profession-selector"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { Plus } from "lucide-react"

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
import { type RoleOption, type RoleValue } from "@/lib/auth"
import { saveProfileAction, type ProfileFormState } from "./actions"
import { toast } from "sonner"
import {
  OwnershipTransferDialog,
  type OwnershipTransferPayload,
} from "./profile-ownership-transfer-dialog"

interface JobTitle {
  id: string
  name: string
  description: string | null
}

const fallbackRoles: RoleOption[] = [
  {
    label: "Owner",
    value: "owner",
    description:
      "Full control across the workspace, including managing businesses and promoting members.",
  },
  {
    label: "Admin",
    value: "admin",
    description:
    "Manages invoicing and teams but cannot delete the workspace or demote owners.",
  },
  {
    label: "Employee",
    value: "employee",
    description:
      "Can create and manage invoices assigned to them but cannot change workspace settings.",
  },
]

type ProfileFormProps = {
  user: {
    id: string
    name: string
    email: string
    role: string
    job_title?: string | null
    job_title_id?: string | null
    phone?: string | null
    address_line?: string | null
    city?: string | null
    state?: string | null
    postal_code?: string | null
    country?: string | null
    identification_number?: string | null
    bank_account?: string | null
    profile_image?: string | null
    thumbnail_path?: string | null
  }
  roles?: RoleOption[]
}

function SaveButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus()
  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      className="min-w-32"
    >
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Saving…
        </>
      ) : (
        "Save changes"
      )}
    </Button>
  )
}

const emptyTransferPayload = {
  email: "",
  identificationNumber: "",
  bankAccount: "",
}

export function ProfileForm({ user, roles }: ProfileFormProps) {
  const [state, formAction] = React.useActionState<
    ProfileFormState,
    FormData
  >(saveProfileAction, { status: undefined, message: undefined, nonce: 0 })
  const lastNonceRef = React.useRef<number>(0)
  const [jobTitles, setJobTitles] = React.useState<JobTitle[]>([])
  const [newProfessionDialogOpen, setNewProfessionDialogOpen] = React.useState(false)
  const [newProfessionName, setNewProfessionName] = React.useState("")
  const [newProfessionDescription, setNewProfessionDescription] = React.useState("")

  // Avatar state
  const [imagePath, setImagePath] = React.useState<string | null>(user.thumbnail_path || user.profile_image || null)
  const [imageUploading, setImageUploading] = React.useState(false)
  const [imageDeleting, setImageDeleting] = React.useState(false)
  const imageInputRef = React.useRef<HTMLInputElement>(null)

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"]
    if (!allowedTypes.includes(file.type)) { toast.error("Invalid file type"); return }
    if (file.size > 5 * 1024 * 1024) { toast.error("File too large. Max 5MB"); return }
    setImageUploading(true)
    try {
      const formData = new FormData()
      formData.append("image", file)
      const res = await fetch(`/api/users/${user.id}/avatar`, { method: "POST", body: formData })
      if (res.ok) {
        const data = await res.json()
        setImagePath(data.thumbnail_path || data.profile_image)
        toast.success("Avatar uploaded")
      } else {
        const data = await res.json()
        toast.error(data.error || "Failed to upload avatar")
      }
    } catch { toast.error("Failed to upload avatar") }
    finally { setImageUploading(false); if (imageInputRef.current) imageInputRef.current.value = "" }
  }

  const handleImageDelete = async () => {
    setImageDeleting(true)
    try {
      const res = await fetch(`/api/users/${user.id}/avatar`, { method: "DELETE" })
      if (res.ok) { setImagePath(null); toast.success("Avatar removed") }
      else { const data = await res.json(); toast.error(data.error || "Failed to remove avatar") }
    } catch { toast.error("Failed to remove avatar") }
    finally { setImageDeleting(false) }
  }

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
      if (!currentJobTitleId && user.job_title) {
        const matchingJobTitle = jobTitles.find(jt => 
          jt.name.toLowerCase() === user.job_title!.toLowerCase()
        )
        currentJobTitleId = matchingJobTitle?.id || ""
      }
      
      setFormValues(prev => ({
        ...prev,
        jobTitleId: currentJobTitleId,
      }))
    }
  }, [user, jobTitles])

  const handleAddNewProfession = async (e?: React.FormEvent) => {
    e?.preventDefault()
    try {
      const response = await fetch("/api/job-titles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: newProfessionName, description: newProfessionDescription }),
      })

      if (response.ok) {
        const newProfession = await response.json()
        setJobTitles(prev => [...prev, newProfession])
        setNewProfessionDialogOpen(false)
        setNewProfessionName("")
        setNewProfessionDescription("")
        
        // Don't update form values immediately to avoid triggering form action
        // The user can manually select the new profession from the dropdown
      } else {
        const data = await response.json()
        console.error("Failed to create profession:", data.error)
      }
    } catch (error) {
      console.error("Failed to create profession:", error)
    }
  }

  const initialValues = React.useMemo(
    () => ({
      name: user.name ?? "",
      email: user.email ?? "",
      jobTitleId: user.job_title_id ?? "",
      phone: user.phone ?? "",
      addressLine: user.address_line ?? "",
      city: user.city ?? "",
      state: user.state ?? "",
      postalCode: user.postal_code ?? "",
      country: user.country ?? "",
      role:
        user.role ??
        roles?.[0]?.value ??
        fallbackRoles[0]?.value ??
        "employee",
      identificationNumber: user.identification_number ?? "",
      bankAccount: user.bank_account ?? "",
    }),
    [user, roles],
  )

  const [formValues, setFormValues] = React.useState(initialValues)
  const [baseline, setBaseline] = React.useState(initialValues)

  React.useEffect(() => {
    setFormValues(initialValues)
    setBaseline(initialValues)
  }, [initialValues])

  const isDirty = React.useMemo(
    () => JSON.stringify(formValues) !== JSON.stringify(baseline),
    [formValues, baseline],
  )


  React.useEffect(() => {
    if (!state.status || !state.nonce || state.nonce === lastNonceRef.current) {
      return
    }
    lastNonceRef.current = state.nonce

    if (state.status === "success") {
      const shouldClearOwnerFields = formValues.role !== "owner"
      const nextValues = shouldClearOwnerFields
        ? {
            ...formValues,
            identificationNumber: "",
            bankAccount: "",
          }
        : formValues

      if (shouldClearOwnerFields) {
        setFormValues(nextValues)
      }
      shouldPreserveTransferPayload.current = false
      setTransferPayload(emptyTransferPayload)
      setBaseline(nextValues)
      toast.success("Profile updated", { description: state.message ?? "Profile details saved." })
    } else if (state.status === "error") {
      toast.error("Unable to save profile", { description: state.message ?? "Unable to update profile." })
    }
  }, [state.status, state.message, state.nonce, formValues])

  const roleOptions = roles && roles.length > 0 ? roles : fallbackRoles
  const resolvedRole = formValues.role ?? roleOptions[0]?.value ?? "owner"
  const canEditRole = user.role === "owner"
  const isOwnerRole = resolvedRole === "owner"
  const [transferPayload, setTransferPayload] = React.useState(emptyTransferPayload)
  const [transferDialog, setTransferDialog] = React.useState<{
    open: boolean
    nextRole?: RoleValue
  }>({ open: false })
  const shouldPreserveTransferPayload = React.useRef(false)

  React.useEffect(() => {
    if (
      !isOwnerRole &&
      (formValues.identificationNumber || formValues.bankAccount)
    ) {
      setFormValues((prev) => ({
        ...prev,
        identificationNumber: "",
        bankAccount: "",
      }))
    }
  }, [
    isOwnerRole,
    formValues.identificationNumber,
    formValues.bankAccount,
  ])

  const handleTransferConfirm = React.useCallback(
    async (details: OwnershipTransferPayload) => {
      try {
        const response = await fetch(
          `/api/users/check?email=${encodeURIComponent(details.email)}`,
        )
        if (!response.ok) {
          return {
            success: false,
            message: "Unable to verify teammate email. Try again in a moment.",
          }
        }
        const data = (await response.json()) as {
          exists: boolean
          user?: { name?: string }
        }
        if (!data.exists) {
          return {
            success: false,
            message: "That teammate email does not exist in your workspace.",
          }
        }
        setFormValues((prevValues) => {
          const targetRole = transferDialog.nextRole ?? prevValues.role
          return {
            ...prevValues,
            role: targetRole,
            identificationNumber: "",
            bankAccount: "",
          }
        })
        setTransferPayload(details)
        shouldPreserveTransferPayload.current = true
        return {
          success: true,
          message: `Ownership ready to transfer to ${
            data.user?.name ?? "that teammate"
          }. Save changes on this page to finalize the transfer.`,
        }
      } catch {
        return {
          success: false,
          message: "Unable to verify teammate email. Check your connection.",
        }
      }
    },
    [transferDialog.nextRole, setFormValues],
  )

  const handleTransferDialogClose = React.useCallback(() => {
    if (!shouldPreserveTransferPayload.current) {
      setTransferPayload(emptyTransferPayload)
    } else {
      shouldPreserveTransferPayload.current = false
    }
    setTransferDialog({ open: false, nextRole: undefined })
  }, [])
  const roleDescription =
    roleOptions.find((role) => role.value === resolvedRole)?.description ??
    "Workspace role determines the access level for invoices and settings."

  const hasPendingTransfer = Boolean(transferPayload.email)

  return (
    <>
      {/* Profile Image Section */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-foreground mb-4">Profile Image</h3>
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            {imagePath ? (
              <img src={imagePath} alt={user.name} className="size-24 rounded-full object-cover border-2 border-muted" />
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
            <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/jpg,image/webp" onChange={handleImageUpload} className="hidden" id="profile-avatar-upload" />
            <Button type="button" variant="outline" size="sm" onClick={() => imageInputRef.current?.click()} disabled={imageUploading || imageDeleting}>
              <Upload className="size-4 mr-2" />
              {imagePath ? "Change" : "Upload"}
            </Button>
            {imagePath && (
              <Button type="button" variant="outline" size="sm" onClick={handleImageDelete} disabled={imageUploading || imageDeleting} className="text-destructive hover:text-destructive">
                <Trash2 className="size-4 mr-2" />
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground text-center">PNG, JPG or WebP. Max 5MB.</p>
        </div>
      </div>

      <Separator className="mb-6" />

      <form
        action={(formData) => {
          formAction(formData)
        }}
        className="space-y-6"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <InputWithIcon
              icon={User}
              id="name"
              name="name"
              value={formValues.name}
              onChange={(event) =>
                setFormValues((prev) => ({
                  ...prev,
                  name: event.target.value,
                }))
              }
              placeholder="Jane Business"
              autoComplete="name"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Workspace role</Label>
            <Select
              value={resolvedRole}
              disabled={!canEditRole}
              onValueChange={(value) => {
                if (!canEditRole) {
                  return
                }
                if (value === "owner") {
                  setFormValues((prev) => ({
                    ...prev,
                    role: value,
                  }))
                  setTransferPayload(emptyTransferPayload)
                  return
                }
                setTransferDialog({
                  open: true,
                  nextRole: value as RoleValue,
                })
              }}
            >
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
            <p className="text-xs text-muted-foreground">{roleDescription}</p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <ProfessionSelector
            jobTitles={jobTitles}
            value={formValues.jobTitleId}
            onValueChange={(value) => setFormValues((prev) => ({ ...prev, jobTitleId: value }))}
            onAddNewProfession={() => setNewProfessionDialogOpen(true)}
          />
          <div className="space-y-2">
            <Label htmlFor="phone">Phone number (optional)</Label>
            <InputWithIcon
              icon={Phone}
              id="phone"
              name="phone"
              value={formValues.phone}
              onChange={(event) =>
                setFormValues((prev) => ({
                  ...prev,
                  phone: event.target.value,
                }))
              }
              placeholder="+1 (555) 123-4567"
              inputMode="tel"
              pattern="\+?[0-9\s\-]{6,20}"
              title="Enter digits with optional + prefix; dashes and spaces are allowed."
            />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="identificationNumber">
              Identification Number (IČO)
            </Label>
            <InputWithIcon
              icon={FileText}
              id="identificationNumber"
              name="identificationNumber"
              value={formValues.identificationNumber}
              onChange={(event) =>
                setFormValues((prev) => ({
                  ...prev,
                  identificationNumber: event.target.value,
                }))
              }
              placeholder="00000000"
              pattern="\d{8}"
              inputMode="numeric"
              title="Enter the 8-digit Czech identification number (IČO)."
              required={isOwnerRole}
              disabled={!isOwnerRole}
            />
            <p className="text-xs text-muted-foreground">
              {isOwnerRole
                ? "Required for owners. Printed on every outgoing invoice."
                : "Owners must provide this to appear on invoice headers."}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bankAccount">Bank account information</Label>
            <InputWithIcon
              icon={CreditCard}
              id="bankAccount"
              name="bankAccount"
              value={formValues.bankAccount}
              onChange={(event) =>
                setFormValues((prev) => ({
                  ...prev,
                  bankAccount: event.target.value,
                }))
              }
              placeholder="1234567890/0100"
              pattern="(?:\d{1,6}-)?\d{2,10}/\d{4}"
              title="Use Czech format: prefix-account/bankCode, e.g. 123456-1234567890/0100 or 1234567890/0100."
              required={isOwnerRole}
              disabled={!isOwnerRole}
            />
            <p className="text-xs text-muted-foreground">
              {isOwnerRole
                ? "Required for owners so clients know where to pay."
                : "Optional unless you become an owner."}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email address</Label>
          <InputWithIcon
            icon={Mail}
            id="email"
            name="email"
            type="email"
            value={formValues.email}
            onChange={(event) =>
              setFormValues((prev) => ({
                ...prev,
                email: event.target.value,
              }))
            }
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
          <p className="text-xs text-muted-foreground">
            Email is used for authentication only and never leaves this machine.
          </p>
        </div>

        <div className="space-y-4">
          <Label>Mailing address (optional)</Label>
          <div className="grid gap-4">
            <InputWithIcon
              icon={MapPin}
              id="address-line"
              name="addressLine"
              value={formValues.addressLine}
              onChange={(event) =>
                setFormValues((prev) => ({
                  ...prev,
                  addressLine: event.target.value,
                }))
              }
              placeholder="123 Main Street"
              autoComplete="street-address"
            />
            <div className="grid gap-4 md:grid-cols-2">
              <InputWithIcon
                icon={Building}
                id="city"
                name="city"
                value={formValues.city}
                onChange={(event) =>
                  setFormValues((prev) => ({
                    ...prev,
                    city: event.target.value,
                  }))
                }
                placeholder="City"
                autoComplete="address-level2"
              />
              <InputWithIcon
                icon={Building}
                id="state"
                name="state"
                value={formValues.state}
                onChange={(event) =>
                  setFormValues((prev) => ({
                    ...prev,
                    state: event.target.value,
                  }))
                }
                placeholder="State/Province"
                autoComplete="address-level1"
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <InputWithIcon
                icon={MapPin}
                id="postalCode"
                name="postalCode"
                value={formValues.postalCode}
                onChange={(event) =>
                  setFormValues((prev) => ({
                    ...prev,
                    postalCode: event.target.value,
                  }))
                }
                placeholder="ZIP or Postal Code"
                autoComplete="postal-code"
                pattern="\d{5}"
                inputMode="numeric"
                title="Czech postal code must be 5 digits."
              />
              <InputWithIcon
                icon={MapPin}
                id="country"
                name="country"
                value={formValues.country}
                onChange={(event) =>
                  setFormValues((prev) => ({
                    ...prev,
                    country: event.target.value,
                  }))
                }
                placeholder="Country"
                autoComplete="country-name"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Sharing an address helps stamp invoices with consistent contact info
            when collaborating.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="role" value={resolvedRole} />
          <input type="hidden" name="jobTitleId" value={formValues.jobTitleId || ""} />
          <input type="hidden" name="newOwnerEmail" value={transferPayload.email} />
          <input
            type="hidden"
            name="newOwnerIdentification"
            value={transferPayload.identificationNumber}
          />
          <input
            type="hidden"
            name="newOwnerBankAccount"
            value={transferPayload.bankAccount}
          />
          {hasPendingTransfer ? (
            <p className="basis-full text-xs font-medium text-amber-600 sm:basis-auto sm:pr-4">
              Ownership transfer pending — save changes to finalize.
            </p>
          ) : null}
          <SaveButton disabled={!isDirty} />
          <Button
            type="button"
            variant="outline"
            onClick={() => setFormValues(baseline)}
            disabled={!isDirty}
          >
            Reset
          </Button>
        </div>
      </form>

      <Dialog open={newProfessionDialogOpen} onOpenChange={setNewProfessionDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add new profession</DialogTitle>
            <DialogDescription>
              Create a new profession that can be selected by users in the system.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => e.preventDefault()}>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="profession-name">Profession name</Label>
                <Input
                  id="profession-name"
                  value={newProfessionName}
                  onChange={(e) => setNewProfessionName(e.target.value)}
                  placeholder="e.g. Software Developer"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="profession-description">Description</Label>
                <Textarea
                  id="profession-description"
                  value={newProfessionDescription}
                  onChange={(e) => setNewProfessionDescription(e.target.value)}
                  placeholder="Brief description of the profession..."
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewProfessionDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                onClick={(e) => handleAddNewProfession(e)}
                disabled={!newProfessionName.trim()}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add profession
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>


      <OwnershipTransferDialog
        open={transferDialog.open}
        onConfirm={handleTransferConfirm}
        onCancel={handleTransferDialogClose}
      />
    </>
  )
}
