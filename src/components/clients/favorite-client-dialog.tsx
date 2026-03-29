"use client"

import * as React from "react"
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
import { Star } from "lucide-react"
import { toast } from "sonner"

interface FavoriteClientDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: {
    id: string
    name: string
    company_name?: string | null
  } | null
  isFavorite: boolean
  onSuccess?: () => void
}

export function FavoriteClientDialog({ open, onOpenChange, client, isFavorite, onSuccess }: FavoriteClientDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleFavoriteToggle = async () => {
    if (!client) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          is_favorite: !isFavorite,
        }),
      })

      if (response.ok) {
        toast.success(isFavorite ? "Removed from favorites" : "Added to favorites", { description: `"${client.name}" has been ${isFavorite ? "removed from" : "added to"} favorites.` })
        onSuccess?.()
        onOpenChange(false)
      } else {
        const data = await response.json()
        setError(data.error || `Failed to ${isFavorite ? 'remove favorite from' : 'add favorite to'} client`)
        toast.error(`Failed to update favorite`, { description: data.error })
      }
    } catch (error) {
      console.error(`Failed to ${isFavorite ? 'remove favorite from' : 'add favorite to'} client:`, error)
      setError(`Failed to ${isFavorite ? 'remove favorite from' : 'add favorite to'} client`)
      toast.error(`Failed to update favorite`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full border ${
              isFavorite 
                ? "border-gray-200 bg-gray-50 dark:border-gray-900 dark:bg-gray-950" 
                : "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950"
            }`}
          >
            <Star className={`${isFavorite ? "text-gray-600 dark:text-gray-400" : "text-amber-600 dark:text-amber-400"} ${!isFavorite && "fill-amber-400"}`} size={16} />
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isFavorite ? "Remove from favorites?" : "Add to favorites?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isFavorite ? (
                <>
                  This will remove <strong>{client?.name}</strong>
                  {client?.company_name && ` (${client.company_name})`} from your favorite clients list.
                </>
              ) : (
                <>
                  This will add <strong>{client?.name}</strong>
                  {client?.company_name && ` (${client.company_name})`} to your favorite clients list for quick access.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        {error && (
          <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
            {error}
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleFavoriteToggle}
            disabled={loading}
            className={`px-4 ${
              isFavorite 
                ? "bg-gray-600 hover:bg-gray-700" 
                : "bg-amber-600 hover:bg-amber-700"
            }`}
          >
            {loading ? (
              isFavorite ? "Removing..." : "Adding..."
            ) : (
              isFavorite ? "Remove" : "Add to Favorites"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
