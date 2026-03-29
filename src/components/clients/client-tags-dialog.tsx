"use client"

import * as React from "react"
import { Tag, X } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ClientTagSelector } from "@/components/ui/client-tag-selector"
import { toast } from "sonner"

interface Client {
  id: string
  name: string
}

interface ClientTagsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: Client | null
  onSuccess?: () => void
}

export function ClientTagsDialog({
  open,
  onOpenChange,
  client,
  onSuccess,
}: ClientTagsDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const [tags, setTags] = React.useState<any[]>([])
  const [selectedTagIds, setSelectedTagIds] = React.useState<string[]>([])
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (open && client) {
      fetchTags()
      fetchClientTags()
    }
  }, [open, client])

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

  const fetchClientTags = async () => {
    if (!client?.id) return
    
    try {
      const response = await fetch(`/api/clients/${client.id}`)
      if (response.ok) {
        const data = await response.json()
        if (data.tags) {
          setSelectedTagIds(data.tags.map((tag: { id: string }) => tag.id))
        }
      }
    } catch (error) {
      console.error("Failed to fetch client tags:", error)
    }
  }

  const handleTagCreated = (newTag: any) => {
    setTags((prev) => [...prev, newTag])
  }

  const handleSave = async () => {
    if (!client) return
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag_ids: selectedTagIds }),
      })

      if (response.ok) {
        toast.success("Tags updated", { description: `Tags for "${client.name}" have been updated.` })
        onSuccess?.()
        onOpenChange(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to update tags")
        toast.error("Failed to update tags", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to update tags:", error)
      setError("Failed to update tags")
      toast.error("Failed to update tags")
    } finally {
      setLoading(false)
    }
  }

  if (!client) return null

  const selectedTags = tags.filter((tag) => selectedTagIds.includes(tag.id))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <Tag className="size-4 text-muted-foreground" />
            </div>
            <div>
              <DialogTitle>Manage Client Tags</DialogTitle>
              <DialogDescription>
                Update tags for {client.name}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {error && (
            <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
              {error}
            </div>
          )}

          <ClientTagSelector
            tags={tags}
            value={selectedTagIds}
            onValueChange={setSelectedTagIds}
            label="Client Tags"
            onAddNewTag={handleTagCreated}
          />

          {selectedTags.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Selected tags:</p>
              <div className="flex flex-wrap gap-2">
                {selectedTags.map((tag) => (
                  <Badge
                    key={tag.id}
                    variant="outline"
                    className="gap-1 pr-1"
                    style={{
                      backgroundColor: `${tag.color}20`,
                      color: tag.color,
                    }}
                  >
                    {tag.name}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTagIds((prev) =>
                          prev.filter((id) => id !== tag.id)
                        )
                      }
                      className="ml-1 rounded-full hover:bg-black/10 transition-opacity"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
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
