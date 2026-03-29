"use client"

import { useEffect, useState, useRef } from "react"
import { Building2, Loader2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { PageLoader } from "@/components/ui/page-loader"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type Business = {
  id: string
  name: string
}

type FeedbackData = {
  type: "success" | "error"
  title: string
  description: string
}

type UserInviteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  userId: string
  userName: string
  currentUserRole: string
  onSuccess?: () => void
  onFeedback?: (feedback: FeedbackData) => void
}

export function UserInviteDialog({
  open,
  onOpenChange,
  userId,
  userName,
  currentUserRole,
  onSuccess,
  onFeedback,
}: UserInviteDialogProps) {
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [selectedBusinessId, setSelectedBusinessId] = useState("")
  const [selectedRole, setSelectedRole] = useState<string>("employee")
  const [isLoading, setIsLoading] = useState(false)
  const [isFetching, setIsFetching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isMountedRef = useRef(true)

  useEffect(() => {
    if (open && userId) {
      fetchAvailableBusinesses()
    }
  }, [open, userId])

  const fetchAvailableBusinesses = async () => {
    setIsFetching(true)
    setError(null)
    try {
      const response = await fetch(`/api/users/${userId}/invite`)
      if (!response.ok) {
        throw new Error("Failed to fetch businesses")
      }
      const data = await response.json()
      setBusinesses(data)
      if (data.length > 0) {
        setSelectedBusinessId(data[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch businesses")
    } finally {
      setIsFetching(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!selectedBusinessId) {
      setError("Please select a business")
      return
    }

    if (!selectedRole) {
      setError("Please select a role")
      return
    }

    const selectedBusiness = businesses.find(b => b.id === selectedBusinessId)
    const businessName = selectedBusiness?.name || "the business"

    setIsLoading(true)
    try {
      const response = await fetch(`/api/users/${userId}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          businessId: selectedBusinessId,
          role: selectedRole,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to invite user")
      }

      const roleName = selectedRole
      setSelectedBusinessId("")
      setSelectedRole("employee")
      onOpenChange(false)
      onSuccess?.()
      toast.success("User Invited Successfully", { description: `${userName} has been added to ${businessName} as ${roleName}.` })
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to invite user"
      onOpenChange(false)
      toast.error("Invitation Failed", { description: errorMessage })
    } finally {
      setIsLoading(false)
    }
  }

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedBusinessId("")
      setSelectedRole("employee")
      setError(null)
      setBusinesses([])
    }
    onOpenChange(open)
  }

  const roleOptions = currentUserRole === "owner" 
    ? [
        { value: "owner", label: "Owner" },
        { value: "admin", label: "Admin" },
        { value: "employee", label: "Employee" },
      ]
    : [
        { value: "admin", label: "Admin" },
        { value: "employee", label: "Employee" },
      ]

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Invite to Business
            </DialogTitle>
            <DialogDescription>
              Add <span className="font-medium">{userName}</span> to another business.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              {isFetching ? (
                <PageLoader message="Loading businesses..." />
              ) : businesses.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No available businesses to invite this user to.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="business">Business</Label>
                    <Select
                      value={selectedBusinessId}
                      onValueChange={setSelectedBusinessId}
                    >
                      <SelectTrigger id="business">
                        <SelectValue placeholder="Select a business" />
                      </SelectTrigger>
                      <SelectContent>
                        {businesses.map((business) => (
                          <SelectItem key={business.id} value={business.id}>
                            {business.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Select
                      value={selectedRole}
                      onValueChange={setSelectedRole}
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
                  </div>
                </>
              )}
              {error && (
                <p className="text-sm text-destructive">{error}</p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={isLoading || isFetching || businesses.length === 0}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Invite
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
