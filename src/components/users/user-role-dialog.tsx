"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { RoleBadge } from "@/components/ui/role-badge"
import { Loader2, ShieldIcon, Crown, User as UserIcon } from "lucide-react"
import { toast } from "sonner"

const roleOptions = [
  {
    label: "Owner",
    value: "owner",
    description: "Full control across the workspace, including managing businesses and promoting members.",
    icon: Crown,
  },
  {
    label: "Admin",
    value: "admin",
    description: "Manages invoicing and teams but cannot delete the workspace or demote owners.",
    icon: ShieldIcon,
  },
  {
    label: "Employee",
    value: "employee",
    description: "Can create and manage invoices assigned to them but cannot change workspace settings.",
    icon: UserIcon,
  },
]

interface UserRoleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: {
    id: string
    name: string
    role: string
  } | null
  currentUserRole?: string
  onSuccess?: () => void
}

export function UserRoleDialog({ open, onOpenChange, user, currentUserRole, onSuccess }: UserRoleDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const [selectedRole, setSelectedRole] = React.useState("")
  const [showConfirmDialog, setShowConfirmDialog] = React.useState(false)

  React.useEffect(() => {
    if (user && open) {
      setSelectedRole(user.role)
    }
  }, [user, open])

  const handleSubmit = async () => {
    if (!user || selectedRole === user.role) return
    
    // Show confirmation dialog instead of directly submitting
    setShowConfirmDialog(true)
  }

  const confirmRoleChange = async () => {
    if (!user) return

    setLoading(true)
    try {
      const response = await fetch(`/api/users/${user.id}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: selectedRole }),
      })

      if (response.ok) {
        toast.success("Role updated", { description: `${user.name}'s role has been changed to ${selectedRole}.` })
        setShowConfirmDialog(false)
        onOpenChange(false)
        onSuccess?.()
      } else {
        const data = await response.json()
        toast.error("Failed to update role", { description: data.error || "An error occurred." })
      }
    } catch (error) {
      console.error("Failed to update role:", error)
      toast.error("Failed to update role")
    } finally {
      setLoading(false)
    }
  }

  if (!user) return null

  const currentRoleOption = roleOptions.find((r) => r.value === selectedRole)

  // Determine which roles can be assigned based on current user's role and target user's role
  const isTargetOwner = user.role === "owner"
  const isCurrentUserOwner = currentUserRole === "owner"
  const isCurrentUserAdmin = currentUserRole === "admin"

  // Owner role cannot be changed - must use ownership transfer
  // Admins can only manage employees (not owners or other admins)
  const availableRoles = roleOptions.filter((option) => {
    // Owner role cannot be assigned through this dialog - requires ownership transfer
    if (option.value === "owner") return false
    
    // If target is owner, they cannot be demoted through this dialog
    if (isTargetOwner) return false
    
    // Admins can only change employee roles
    if (isCurrentUserAdmin && user.role !== "employee") return false
    
    return true
  })

  const canChangeRole = availableRoles.length > 0 && !isTargetOwner

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <ShieldIcon className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <DialogTitle>Manage Role</DialogTitle>
              <DialogDescription>
                Change the role for {user.name}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">Current role:</span>
            <RoleBadge role={user.role} />
          </div>

          {isTargetOwner ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
              <p className="font-medium">Owner role cannot be changed</p>
              <p className="mt-1 text-xs">
                To change the owner role, use the ownership transfer feature in the profile settings.
              </p>
            </div>
          ) : !canChangeRole ? (
            <div className="rounded-lg border border-muted bg-muted/50 p-3 text-sm text-muted-foreground">
              <p>You don't have permission to change this user's role.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="role">New role</Label>
              <Select value={selectedRole} onValueChange={setSelectedRole}>
                <SelectTrigger id="role">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {availableRoles.map((option) => {
                    const Icon = option.icon
                    return (
                      <SelectItem key={option.value} value={option.value}>
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4" />
                          {option.label}
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
              {currentRoleOption && (
                <p className="text-xs text-muted-foreground">{currentRoleOption.description}</p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          {canChangeRole && (
            <Button onClick={handleSubmit} disabled={loading || selectedRole === user.role}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Role"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>

      {/* Role Change Confirmation Dialog */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Role Change</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to change {user?.name}'s role from "{user?.role}" to "{selectedRole}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
            <AlertDialogAction className="px-4" onClick={confirmRoleChange} disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Confirm Change"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
