"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { ProfessionSelector } from "@/components/ui/profession-selector"
import { Briefcase } from "lucide-react"
import { toast } from "sonner"
import { PageLoader } from "@/components/ui/page-loader"

interface User {
  id: string
  name: string
  email: string
  job_title_name?: string | null
  job_title_id?: string | null
}

interface UserProfessionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: User | null
  onSuccess?: () => void
}

export function UserProfessionDialog({ 
  open, 
  onOpenChange, 
  user, 
  onSuccess 
}: UserProfessionDialogProps) {
  const [jobTitles, setJobTitles] = React.useState<Array<{
    id: string
    name: string
    description: string | null
    archived_at: string | null
  }>>([])
  const [selectedProfession, setSelectedProfession] = React.useState<string>("")
  const [isLoading, setIsLoading] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  
  // Add new profession dialog state
  const [addProfessionOpen, setAddProfessionOpen] = React.useState(false)
  const [newProfessionName, setNewProfessionName] = React.useState("")
  const [newProfessionDescription, setNewProfessionDescription] = React.useState("")
  const [isAddingProfession, setIsAddingProfession] = React.useState(false)

  // Fetch job titles when dialog opens
  React.useEffect(() => {
    if (open) {
      fetchJobTitles()
      setSelectedProfession(user?.job_title_id || "")
    }
  }, [open, user])

  const fetchJobTitles = async () => {
    setIsLoading(true)
    try {
      const response = await fetch("/api/job-titles")
      if (response.ok) {
        const data = await response.json()
        setJobTitles(data.filter((jt: any) => !jt.archived_at)) // Only show active professions
      }
    } catch (error) {
      console.error("Error fetching professions:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    if (!user) return
    
    setIsSaving(true)
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          job_title_id: selectedProfession || null 
        }),
      })
      
      if (response.ok) {
        toast.success("Profession updated", { description: `${user.name}'s profession has been updated.` })
        onOpenChange(false)
        onSuccess?.()
      } else {
        const error = await response.json()
        toast.error("Failed to update profession", { description: error.error })
      }
    } catch (error) {
      console.error("Error updating profession:", error)
      toast.error("Failed to update profession")
    } finally {
      setIsSaving(false)
    }
  }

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
        setSelectedProfession(newJobTitle.id)
        setAddProfessionOpen(false)
        setNewProfessionName("")
        setNewProfessionDescription("")
        toast.success("Profession created", { description: `"${newJobTitle.name}" has been added.` })
      } else {
        toast.error("Failed to create profession")
      }
    } catch (err) {
      console.error("Error creating profession:", err)
      toast.error("Failed to create profession")
    } finally {
      setIsAddingProfession(false)
    }
  }

  const currentProfession = jobTitles.find(jt => jt.id === user?.job_title_id)

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Manage Profession</DialogTitle>
            <DialogDescription>
              Change the profession assigned to {user?.name}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            {isLoading ? (
              <PageLoader message="Loading professions..." />
            ) : (
              <>
                {/* Current Profession */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Current Profession</label>
                  <div className="flex items-center gap-2">
                    {currentProfession ? (
                      <>
                        <Briefcase className="h-4 w-4 text-muted-foreground" />
                        <Badge variant="secondary">
                          {currentProfession.name}
                        </Badge>
                      </>
                    ) : (
                      <span className="text-sm text-muted-foreground">No profession assigned</span>
                    )}
                  </div>
                </div>

                {/* New Profession Selection */}
                <ProfessionSelector
                  jobTitles={jobTitles}
                  value={selectedProfession}
                  onValueChange={setSelectedProfession}
                  onAddNewProfession={() => setAddProfessionOpen(true)}
                  disabled={isLoading}
                />
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving || isLoading}>
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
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

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddProfessionOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAddProfession} 
              disabled={isAddingProfession || !newProfessionName.trim()}
            >
              {isAddingProfession ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
