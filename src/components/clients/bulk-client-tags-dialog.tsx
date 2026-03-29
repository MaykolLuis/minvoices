"use client"

import * as React from "react"
import { Tag } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { BulkTagClientItem } from "@/components/clients/bulk-tag-client-item"
import { toast } from "sonner"

interface Client {
  id: string
  name: string
  email?: string | null
}

interface BulkClientTagsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  clients: Client[]
  onSuccess?: () => void
}

export function BulkClientTagsDialog({
  open,
  onOpenChange,
  clients,
  onSuccess,
}: BulkClientTagsDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const [tags, setTags] = React.useState<any[]>([])
  const [clientTagStates, setClientTagStates] = React.useState<Map<string, string[]>>(new Map())
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (open && clients.length > 0) {
      fetchTags()
      fetchAllClientTags()
    }
  }, [open, clients])

  const fetchTags = async () => {
    try {
      // Include archived tags so we can display and remove them from clients
      const response = await fetch("/api/client-tags?includeArchived=true")
      if (response.ok) {
        const data = await response.json()
        setTags(Array.isArray(data) ? data : (data.tags || []))
      }
    } catch (error) {
      console.error("Failed to fetch tags:", error)
    }
  }

  const fetchAllClientTags = async () => {
    if (clients.length === 0) return
    
    try {
      const tagStates = new Map<string, string[]>()
      
      // Fetch tags for each client
      await Promise.all(
        clients.map(async (c) => {
          if (c?.id) {
            try {
              const response = await fetch(`/api/clients/${c.id}`)
              if (response.ok) {
                const data = await response.json()
                if (data.tags) {
                  tagStates.set(c.id, data.tags.map((tag: { id: string }) => tag.id))
                } else {
                  tagStates.set(c.id, [])
                }
              }
            } catch (err) {
              console.error(`Failed to fetch tags for client ${c.id}:`, err)
              tagStates.set(c.id, [])
            }
          }
        })
      )
      
      setClientTagStates(tagStates)
    } catch (error) {
      console.error("Failed to fetch client tags:", error)
    }
  }

  const handleTagCreated = (newTag: any) => {
    setTags((prev) => [...prev, newTag])
  }

  const updateClientTags = (clientId: string, tagIds: string[]) => {
    setClientTagStates((prev) => {
      const newMap = new Map(prev)
      newMap.set(clientId, tagIds)
      return newMap
    })
  }

  const handleSave = async () => {
    if (clients.length === 0) return
    
    setLoading(true)
    setError(null)

    try {
      // Update tags for all clients based on their individual states
      const updatePromises = clients
        .filter((c) => c?.id)
        .map((c) => {
          const tagIds = clientTagStates.get(c.id) || []
          return fetch(`/api/clients/${c.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tag_ids: tagIds }),
          })
        })

      const responses = await Promise.all(updatePromises)
      const allSuccessful = responses.every((r) => r.ok)

      if (allSuccessful) {
        toast.success("Tags updated", { description: `Tags updated for ${clients.length} client${clients.length > 1 ? "s" : ""}.` })
        onSuccess?.()
        onOpenChange(false)
      } else {
        setError("Failed to update tags for some clients")
        toast.error("Failed to update tags for some clients")
      }
    } catch (error) {
      console.error("Failed to update tags:", error)
      setError("Failed to update tags")
      toast.error("Failed to update tags")
    } finally {
      setLoading(false)
    }
  }

  if (clients.length === 0) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[650px] flex flex-col max-h-[85vh]">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <Tag className="size-4 text-muted-foreground" />
            </div>
            <div>
              <DialogTitle>Bulk Manage Client Tags</DialogTitle>
              <DialogDescription>
                Update tags for {clients.length} selected {clients.length === 1 ? 'client' : 'clients'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-1 -mx-1">
          <div className="space-y-3 py-4">
            {error && (
              <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                {error}
              </div>
            )}

            <p className="text-sm text-muted-foreground px-1">
              Manage tags individually for each selected client:
            </p>
            
            {clients.map((c) => {
              const clientTags = clientTagStates.get(c.id) || []
              
              return (
                <BulkTagClientItem
                  key={c.id}
                  client={c}
                  tags={tags}
                  selectedTagIds={clientTags}
                  onTagsChange={(tagIds) => updateClientTags(c.id, tagIds)}
                  onAddNewTag={handleTagCreated}
                />
              )
            })}
          </div>
        </div>

        <DialogFooter className="flex-shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
