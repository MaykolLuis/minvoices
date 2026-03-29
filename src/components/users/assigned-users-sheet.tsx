"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { PageLoader } from "@/components/ui/page-loader"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ProfessionSelector } from "@/components/ui/profession-selector"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { 
  Loader2, 
  Users, 
  ChevronLeft, 
  ChevronRight, 
  ListFilterIcon, 
  XIcon,
  MoreHorizontal,
  Briefcase,
} from "lucide-react"

interface AssignedUser {
  id: string
  name: string
  email: string
  profile_image?: string | null
  thumbnail_path?: string | null
}

interface JobTitle {
  id: string
  name: string
  description: string | null
}

interface AssignedUsersSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  jobTitleId: string | null
  jobTitleName: string | null
  onUserProfessionChanged?: () => void
}

const PAGE_SIZE = 10

export function AssignedUsersSheet({
  open,
  onOpenChange,
  jobTitleId,
  jobTitleName,
  onUserProfessionChanged,
}: AssignedUsersSheetProps) {
  const [users, setUsers] = React.useState<AssignedUser[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [searchQuery, setSearchQuery] = React.useState("")
  
  // Manage profession dialog state
  const [manageProfessionOpen, setManageProfessionOpen] = React.useState(false)
  const [selectedUser, setSelectedUser] = React.useState<AssignedUser | null>(null)
  const [jobTitles, setJobTitles] = React.useState<JobTitle[]>([])
  const [newProfessionId, setNewProfessionId] = React.useState<string>("")
  const [isSaving, setIsSaving] = React.useState(false)

  // Add new profession dialog state
  const [addProfessionOpen, setAddProfessionOpen] = React.useState(false)
  const [newProfessionName, setNewProfessionName] = React.useState("")
  const [newProfessionDescription, setNewProfessionDescription] = React.useState("")
  const [isAddingProfession, setIsAddingProfession] = React.useState(false)

  // Filter users based on search
  const filteredUsers = React.useMemo(() => {
    if (!searchQuery.trim()) return users
    const query = searchQuery.toLowerCase()
    return users.filter(
      (user) =>
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query)
    )
  }, [users, searchQuery])

  // Calculate pagination on filtered users
  const totalPages = Math.ceil(filteredUsers.length / PAGE_SIZE)
  const startIndex = (currentPage - 1) * PAGE_SIZE
  const endIndex = startIndex + PAGE_SIZE
  const paginatedUsers = filteredUsers.slice(startIndex, endIndex)

  // Reset page when search changes
  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

  // Fetch users when sheet opens
  React.useEffect(() => {
    if (open && jobTitleId) {
      const fetchUsers = async () => {
        setIsLoading(true)
        setError(null)
        setCurrentPage(1)
        setSearchQuery("")
        try {
          const response = await fetch(`/api/job-titles/${jobTitleId}/users`)
          if (response.ok) {
            const data = await response.json()
            setUsers(data)
          } else {
            const errorData = await response.json()
            setError(errorData.error || "Failed to fetch users")
          }
        } catch (err) {
          console.error("Error fetching assigned users:", err)
          setError("Failed to fetch users")
        } finally {
          setIsLoading(false)
        }
      }
      fetchUsers()
    } else {
      // Reset state when sheet closes
      setUsers([])
      setError(null)
      setCurrentPage(1)
      setSearchQuery("")
    }
  }, [open, jobTitleId])

  // Fetch job titles for profession selector
  const fetchJobTitles = async () => {
    try {
      const response = await fetch("/api/job-titles")
      if (response.ok) {
        const data = await response.json()
        setJobTitles(data)
      }
    } catch (err) {
      console.error("Error fetching job titles:", err)
    }
  }

  const handleRetry = () => {
    if (jobTitleId) {
      setIsLoading(true)
      setError(null)
      fetch(`/api/job-titles/${jobTitleId}/users`)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setUsers(data)
          } else {
            setError(data.error || "Failed to fetch users")
          }
        })
        .catch(() => setError("Failed to fetch users"))
        .finally(() => setIsLoading(false))
    }
  }

  const openManageProfession = (user: AssignedUser) => {
    setSelectedUser(user)
    setNewProfessionId(jobTitleId || "")
    fetchJobTitles()
    setManageProfessionOpen(true)
  }

  const handleSaveProfession = async () => {
    if (!selectedUser) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/users/${selectedUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_title_id: newProfessionId || null }),
      })
      
      if (response.ok) {
        toast.success("Profession updated", { description: `${selectedUser.name}'s profession has been updated.` })
        setManageProfessionOpen(false)
        // Remove user from list if profession changed
        if (newProfessionId !== jobTitleId) {
          setUsers((prev) => prev.filter((u) => u.id !== selectedUser.id))
        }
        onUserProfessionChanged?.()
      }
    } catch (err) {
      console.error("Error updating profession:", err)
      toast.error("Failed to update profession")
    } finally {
      setIsSaving(false)
    }
  }

  const currentProfession = jobTitles.find((jt) => jt.id === jobTitleId)
  const selectedProfession = jobTitles.find((jt) => jt.id === newProfessionId)

  const handleAddProfession = async () => {
    if (!newProfessionName.trim()) return
    
    setIsAddingProfession(true)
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
        setJobTitles((prev) => [...prev, newJobTitle])
        setNewProfessionId(newJobTitle.id)
        setAddProfessionOpen(false)
        setNewProfessionName("")
        setNewProfessionDescription("")
        onUserProfessionChanged?.()
        toast.success("Profession created", { description: `"${newJobTitle.name}" has been added.` })
      }
    } catch (err) {
      console.error("Error creating profession:", err)
      toast.error("Failed to create profession")
    } finally {
      setIsAddingProfession(false)
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="flex flex-col p-0 w-[90vw] sm:max-w-lg">
          {/* Header */}
          <SheetHeader className="px-6 py-5 border-b">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
                <Users className="size-4 text-muted-foreground" />
              </div>
              <div>
                <SheetTitle className="text-left text-lg font-semibold">Users with "{jobTitleName}"</SheetTitle>
                <SheetDescription className="text-left text-sm text-muted-foreground">
                  {isLoading
                    ? "Loading users..."
                    : `${users.length} user${users.length !== 1 ? "s" : ""} assigned to this profession`}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {/* Search bar */}
          {!isLoading && !error && users.length > 0 && (
            <div className="px-6 py-3 border-b">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by name or email..."
                    className={cn(
                      "ps-9",
                      Boolean(searchQuery) && "pe-9",
                    )}
                  />
                  {Boolean(searchQuery) && (
                    <button
                      aria-label="Clear search"
                      className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      onClick={() => setSearchQuery("")}
                      type="button"
                    >
                      <XIcon aria-hidden="true" size={16} />
                    </button>
                  )}
                </div>
              </div>
              
              {/* Clear filters button */}
              {searchQuery && (
                <div className="pt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSearchQuery("")}
                  >
                    <XIcon className="mr-1 h-4 w-4" />
                    Clear search
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <PageLoader message="Loading users..." />
            ) : error ? (
              <div className="flex flex-col items-center justify-center py-16 text-center px-6">
                <p className="text-sm text-destructive">{error}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={handleRetry}
                >
                  Retry
                </Button>
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center px-6">
                <Users className="size-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">
                  {searchQuery
                    ? "No users match your search"
                    : "No users assigned to this profession."}
                </p>
                {searchQuery && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Try adjusting your search terms
                  </p>
                )}
              </div>
            ) : (
              <div className="divide-y">
                {paginatedUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center gap-3 px-6 py-3 hover:bg-accent/50 transition-colors"
                  >
                    <Avatar className="size-9 border">
                      {(user.thumbnail_path || user.profile_image) && (
                        <AvatarImage src={user.thumbnail_path || user.profile_image!} alt={user.name} />
                      )}
                      <AvatarFallback className="text-xs bg-primary/10 text-primary">
                        {user.name
                          ?.split(" ")
                          .map((n) => n[0])
                          .join("")
                          .toUpperCase() || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{user.name}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {user.email}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8">
                          <MoreHorizontal className="size-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openManageProfession(user)}>
                          <Briefcase className="mr-2 size-4" />
                          Manage profession
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer with pagination */}
          <div className="border-t px-6 py-4 flex items-center justify-between">
            {filteredUsers.length > 0 ? (
              <>
                <span className="text-sm text-muted-foreground">
                  {startIndex + 1}-{Math.min(endIndex, filteredUsers.length)} of {filteredUsers.length}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages || totalPages === 0}
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex-1" />
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Manage Profession Dialog */}
      <Dialog open={manageProfessionOpen} onOpenChange={setManageProfessionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage Profession</DialogTitle>
            <DialogDescription>
              Change the profession assigned to {selectedUser?.name}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* Current Profession */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Current Profession</p>
              <div className="flex items-center gap-2">
                <Briefcase className="size-4 text-muted-foreground" />
                <Badge variant="secondary">{currentProfession?.name || jobTitleName}</Badge>
              </div>
            </div>

            {/* New Profession Selector */}
            <ProfessionSelector
              jobTitles={jobTitles}
              value={newProfessionId}
              onValueChange={setNewProfessionId}
              onAddNewProfession={() => setAddProfessionOpen(true)}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setManageProfessionOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveProfession} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add New Profession Dialog */}
      <Dialog open={addProfessionOpen} onOpenChange={setAddProfessionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Profession</DialogTitle>
            <DialogDescription>
              Create a new profession to assign to users
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label htmlFor="profession-name" className="text-sm font-medium">
                Name
              </label>
              <Input
                id="profession-name"
                value={newProfessionName}
                onChange={(e) => setNewProfessionName(e.target.value)}
                placeholder="e.g. Project Manager"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="profession-description" className="text-sm font-medium">
                Description (optional)
              </label>
              <Input
                id="profession-description"
                value={newProfessionDescription}
                onChange={(e) => setNewProfessionDescription(e.target.value)}
                placeholder="Brief description of this profession"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddProfessionOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAddProfession} 
              disabled={isAddingProfession || !newProfessionName.trim()}
            >
              {isAddingProfession ? "Creating..." : "Create"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
