"use client"

import * as React from "react"
import { StickyNote, ChevronDown, ChevronUp } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface ProductNotesCardProps {
  notes?: string | null
  className?: string
}

export function ProductNotesCard({ notes, className }: ProductNotesCardProps) {
  const [isExpanded, setIsExpanded] = React.useState(false)

  if (!notes) {
    return null
  }

  const isLongNote = notes.length > 200

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-muted-foreground" />
            Internal Notes
          </CardTitle>
          {isLongNote && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
              className="h-8 px-2"
            >
              {isExpanded ? (
                <>
                  <ChevronUp className="h-4 w-4 mr-1" />
                  Less
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4 mr-1" />
                  More
                </>
              )}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <p className={cn(
          "text-sm text-muted-foreground whitespace-pre-wrap",
          !isExpanded && isLongNote && "line-clamp-4"
        )}>
          {notes}
        </p>
      </CardContent>
    </Card>
  )
}
