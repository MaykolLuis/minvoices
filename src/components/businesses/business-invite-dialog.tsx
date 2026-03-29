"use client"

import { useEffect, useState } from "react"
import { Building2, Loader2, Users } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { PageLoader } from "@/components/ui/page-loader"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"

type User = {
  id: string
  name: string
  email: string
  profile_image?: string | null
  thumbnail_path?: string | null
}

type FeedbackData = {
  type: "success" | "error"
  title: string
  description: string
}

type BusinessInviteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  businessId: string
  businessName: string
  currentUserRole: string
  onSuccess?: () => void
  onFeedback?: (feedback: FeedbackData) => void
}

export function BusinessInviteDialog({
  open,
  onOpenChange,
  businessId,
  businessName,
  currentUserRole,
  onSuccess,
  onFeedback,
}: BusinessInviteDialogProps) {
  const [users, setUsers] = useState<User[]>([])
  const [selectedUserId, setSelectedUserId] = useState("")
  const [selectedRole, setSelectedRole] = useState<string>("employee")
  const [isLoading, setIsLoading] = useState(false)
  const [isFetching, setIsFetching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open && businessId) {
      fetchAvailableUsers()
    }
  }, [open, businessId])

  const fetchAvailableUsers = async () => {
    setIsFetching(true)
    setError(null)
    try {
      const response = await fetch(`/api/businesses/${businessId}/invite-users`)
      if (!response.ok) {
        throw new Error("Failed to fetch users")
      }
      const data = await response.json()
      setUsers(data)
      if (data.length > 0) {
        setSelectedUserId(data[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch users")
    } finally {
      setIsFetching(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!selectedUserId) {
      setError("Please select a user")
      return
    }

    if (!selectedRole) {
      setError("Please select a role")
      return
    }

    setIsLoading(true)
    try {
      const response = await fetch(`/api/businesses/${businessId}/invite-users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: selectedUserId,
          role: selectedRole,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to invite user")
      }

      const result = await response.json()
      const selectedUser = users.find(u => u.id === selectedUserId)
      
      toast.success("User invited", { description: `${selectedUser?.name} has been added to ${businessName} as ${selectedRole}.` })
      
      // Close dialog first
      onOpenChange(false)
      
      // Show feedback
      if (onFeedback) {
        onFeedback({
          type: "success",
          title: "User Invited Successfully",
          description: `${selectedUser?.name} has been added to ${businessName} as ${selectedRole}.`,
        })
      }

      // Call success callback
      onSuccess?.()
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to invite user"
      setError(errorMessage)
      toast.error("Failed to invite user", { description: errorMessage })
      
      if (onFeedback) {
        onFeedback({
          type: "error",
          title: "Failed to Invite User",
          description: errorMessage,
        })
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading) {
      onOpenChange(false)
      setError(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Invite User to Business
          </DialogTitle>
          <DialogDescription>
            Invite a user to join <strong>{businessName}</strong>. They will be able to access this business with the selected role.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              {isFetching ? (
                <PageLoader message="Loading users..." />
              ) : users.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No available users to invite to this business.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="user">User</Label>
                    <Select
                      value={selectedUserId}
                      onValueChange={setSelectedUserId}
                    >
                      <SelectTrigger id="user">
                        <SelectValue placeholder="Select a user" />
                      </SelectTrigger>
                      <SelectContent>
                        {users.map((user) => {
                          const avatarSrc = user.thumbnail_path || user.profile_image
                          const initials = user.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()
                          return (
                          <SelectItem key={user.id} value={user.id}>
                            <div className="flex items-center gap-2">
                              <Avatar className="size-6">
                                {avatarSrc && <AvatarImage src={avatarSrc} alt={user.name} />}
                                <AvatarFallback className="text-[9px]">{initials}</AvatarFallback>
                              </Avatar>
                              <div className="flex flex-col">
                                <span>{user.name}</span>
                                <span className="text-xs text-muted-foreground">{user.email}</span>
                              </div>
                            </div>
                          </SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="role">Role</Label>
                    <Select
                      value={selectedRole}
                      onValueChange={setSelectedRole}
                      disabled={isLoading}
                    >
                      <SelectTrigger id="role">
                        <SelectValue placeholder="Select a role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="employee">Employee</SelectItem>
                        {(currentUserRole === "owner" || currentUserRole === "admin") && (
                          <SelectItem value="admin">Admin</SelectItem>
                        )}
                        {currentUserRole === "owner" && (
                          <SelectItem value="owner">Owner</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
            </div>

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
            <Button
              type="submit"
              disabled={isLoading || isFetching || !selectedUserId || users.length === 0}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Inviting...
                </>
              ) : (
                "Invite User"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
