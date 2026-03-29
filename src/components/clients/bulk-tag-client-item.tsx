"use client"

import * as React from "react"
import { X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { ClientTagSelector } from "@/components/ui/client-tag-selector"

interface Client {
  id: string
  name: string
  email?: string | null
}

interface BulkTagClientItemProps {
  client: Client
  tags: any[]
  selectedTagIds: string[]
  onTagsChange: (tagIds: string[]) => void
  onAddNewTag?: (newTag: any) => void
}

export function BulkTagClientItem({
  client,
  tags,
  selectedTagIds,
  onTagsChange,
  onAddNewTag,
}: BulkTagClientItemProps) {
  const selectedTags = tags.filter((tag) => selectedTagIds.includes(tag.id))
  
  return (
    <div className="border rounded-lg p-3 space-y-3">
      {/* First Row: Avatar, Name, Email, Tag Count */}
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center shrink-0">
          <span className="text-xs font-semibold text-muted-foreground">
            {client.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-sm truncate leading-tight">{client.name}</h4>
          {client.email && (
            <p className="text-xs text-muted-foreground truncate leading-tight">{client.email}</p>
          )}
        </div>
        <span className="text-xs text-muted-foreground shrink-0">
          {selectedTagIds.length} {selectedTagIds.length === 1 ? 'tag' : 'tags'}
        </span>
      </div>
      
      {/* Second Row: Tag Selector */}
      <div className="space-y-2">
        <ClientTagSelector
          tags={tags}
          value={selectedTagIds}
          onValueChange={onTagsChange}
          label=""
          required={true}
          placeholder="Select tags"
          onAddNewTag={onAddNewTag}
        />
        
        {/* Active Tags Below Selector */}
        {selectedTags.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Selected tags</p>
            <div className="flex flex-wrap gap-1">
              {selectedTags.map((tag) => (
                <Badge
                  key={tag.id}
                  variant="outline"
                  className="text-xs border-0 h-5 gap-1 pr-1 group"
                  style={{
                    backgroundColor: `${tag.color}20`,
                    color: tag.color,
                  }}
                >
                  {tag.name}
                  <button
                    type="button"
                    onClick={() => onTagsChange(selectedTagIds.filter(id => id !== tag.id))}
                    className="rounded-full opacity-60 hover:opacity-100 hover:bg-black/10 transition-opacity"
                  >
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
