"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { PlusIcon, DatabaseIcon } from "lucide-react"

interface TiersPageHeaderProps {
  userRole: string
  onAddTier: () => void
  onSeedTiers?: () => void
  hasTiers?: boolean
}

export function TiersPageHeader({ userRole, onAddTier, onSeedTiers, hasTiers }: TiersPageHeaderProps) {
  const canManageTiers = userRole === "owner" || userRole === "admin"

  if (!canManageTiers) {
    return null
  }

  return (
    <div className="flex items-center gap-2">
      {!hasTiers && onSeedTiers && (
        <Button variant="outline" onClick={onSeedTiers}>
          <DatabaseIcon className="mr-2 h-4 w-4" />
          Seed Default Tiers
        </Button>
      )}
      <Button onClick={onAddTier}>
        <PlusIcon className="mr-2 h-4 w-4" />
        Add Tier
      </Button>
    </div>
  )
}
