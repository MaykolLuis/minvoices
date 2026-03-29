"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Tag } from "lucide-react"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface ClientTag {
  id: string
  name: string
  description: string | null
  color: string
  clientCount?: number
  archived_at?: string | null
}

interface ClientTagSelectorProps {
  tags: ClientTag[]
  value: string[]
  onValueChange: (value: string[]) => void
  onAddNewTag?: (tag: ClientTag) => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
  showAddNew?: boolean
}

export function ClientTagSelector({
  tags,
  value,
  onValueChange,
  onAddNewTag,
  placeholder = "Select tags",
  disabled = false,
  label = "Client Tags",
  required = false,
  showAddNew = true,
}: ClientTagSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [newTagName, setNewTagName] = React.useState("")
  const [newTagDescription, setNewTagDescription] = React.useState("")
  const [newTagColor, setNewTagColor] = React.useState("#6b7280")
  const [customColor, setCustomColor] = React.useState("#6b7280")
  const [isCreatingTag, setIsCreatingTag] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const colorOptions = [
    { value: "#10b981", label: "Green" },
    { value: "#f59e0b", label: "Amber" },
    { value: "#ef4444", label: "Red" },
    { value: "#6b7280", label: "Gray" },
    { value: "#dc2626", label: "Dark Red" },
    { value: "#8b5cf6", label: "Purple" },
    { value: "#0891b2", label: "Cyan" },
    { value: "#ec4899", label: "Pink" },
    { value: "custom", label: "Custom Color" },
  ]

  // Show active tags + archived tags that are already assigned (so they can be removed)
  const availableTags = React.useMemo(() => {
    if (!Array.isArray(tags)) return []
    return tags.filter((tag) => !tag.archived_at || value.includes(tag.id))
  }, [tags, value])

  const selectedTags = React.useMemo(() => {
    if (!Array.isArray(tags)) return []
    return tags.filter((tag) => value.includes(tag.id))
  }, [tags, value])

  const toggleTag = (tagId: string) => {
    if (value.includes(tagId)) {
      onValueChange(value.filter((id) => id !== tagId))
    } else {
      onValueChange([...value, tagId])
    }
  }

  const handleAddNewTag = () => {
    setIsAddDialogOpen(true)
    setOpen(false)
  }

  const handleCreateTag = async () => {
    if (!newTagName.trim()) {
      setError("Tag name is required")
      return
    }

    setIsCreatingTag(true)
    setError(null)

    try {
      const finalColor = newTagColor === "custom" ? customColor : newTagColor
      const response = await fetch("/api/client-tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTagName.trim(),
          description: newTagDescription.trim() || null,
          color: finalColor,
        }),
      })

      if (response.ok) {
        const tag = await response.json()
        onAddNewTag?.(tag)
        onValueChange([...value, tag.id])
        window.dispatchEvent(new CustomEvent("client-tags-changed"))
        setNewTagName("")
        setNewTagDescription("")
        setIsAddDialogOpen(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create tag")
      }
    } catch (error) {
      console.error("Failed to create tag:", error)
      setError("Failed to create tag")
    } finally {
      setIsCreatingTag(false)
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="client-tags">{label}{required ? "" : " (optional)"}</Label>
      <div className="relative">
        <Tag className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-expanded={open}
              disabled={disabled}
              className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
              id="client-tags"
              role="combobox"
            >
              <span className="truncate">
                {selectedTags.length > 0 ? (
                  <span className="flex flex-wrap gap-1">
                    {selectedTags.slice(0, 2).map((tag) => (
                      <Badge 
                        key={tag.id} 
                        variant="outline" 
                        className="text-xs border-0"
                        style={{ 
                          backgroundColor: `${tag.color}20`,
                          color: tag.color,
                        }}
                      >
                        {tag.name}
                      </Badge>
                    ))}
                    {selectedTags.length > 2 && (
                      <span className="text-xs text-muted-foreground">+{selectedTags.length - 2} more</span>
                    )}
                  </span>
                ) : (
                  placeholder
                )}
              </span>
              <ChevronDown
                aria-hidden="true"
                className="shrink-0 text-muted-foreground/80 ml-2"
                size={16}
              />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-full min-w-[var(--radix-popper-anchor-width)] border-input p-0"
          >
            <Command>
              <CommandInput placeholder="Find tag" />
              <CommandList>
                <CommandEmpty>No tag found.</CommandEmpty>
                <CommandGroup>
                  {availableTags.map((tag) => (
                    <CommandItem
                      key={tag.id}
                      onSelect={() => toggleTag(tag.id)}
                      value={`${tag.id} ${tag.name}`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div 
                            className="size-3 rounded-full" 
                            style={{ backgroundColor: tag.color, opacity: tag.archived_at ? 0.5 : 1 }}
                          />
                          <span className={tag.archived_at ? "text-muted-foreground" : ""}>
                            {tag.name}
                            {tag.archived_at && <span className="text-xs ml-1">(archived)</span>}
                          </span>
                        </div>
                        {value.includes(tag.id) && (
                          <Check className="ml-2" size={16} />
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
                {showAddNew && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <Button
                        type="button"
                        className="w-full text-blue-600 justify-start font-normal hover:text-blue-600"
                        variant="ghost"
                        onClick={handleAddNewTag}
                      >
                        <Plus
                          aria-hidden="true"
                          className="-ms-2 opacity-60"
                          size={16}
                        />
                        New tag
                      </Button>
                    </CommandGroup>
                  </>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setError(null)
          setNewTagName("")
          setNewTagDescription("")
          setNewTagColor("#6b7280")
          setCustomColor("#6b7280")
        }
        setIsAddDialogOpen(open)
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add New Tag</DialogTitle>
            <DialogDescription>
              Create a new tag to organize clients.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newTagName">Tag name</Label>
              <Input
                id="newTagName"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="e.g. VIP"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newTagDescription">Description</Label>
              <Textarea
                id="newTagDescription"
                value={newTagDescription}
                onChange={(e) => setNewTagDescription(e.target.value)}
                placeholder="Optional description"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tagColor">Color</Label>
              <Select
                value={newTagColor}
                onValueChange={(value) => setNewTagColor(value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a color" />
                </SelectTrigger>
                <SelectContent>
                  {colorOptions.map((color) => (
                    <SelectItem key={color.value} value={color.value}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-4 h-4 rounded-full border"
                          style={{ backgroundColor: color.value === "custom" ? customColor : color.value }}
                        />
                        <span>{color.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {newTagColor === "custom" && (
                <div className="flex items-center gap-2 mt-2">
                  <Label htmlFor="custom-tag-color" className="text-sm">Custom Color:</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="custom-tag-color"
                      type="color"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="w-12 h-8 p-1 border rounded cursor-pointer"
                    />
                    <Input
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      placeholder="#000000"
                      className="w-24 h-8 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
            {error && (
              <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                {error}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateTag} disabled={isCreatingTag || !newTagName.trim()}>
              {isCreatingTag ? "Creating..." : "Create Tag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
