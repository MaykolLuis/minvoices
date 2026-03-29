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
import { Button } from "@/components/ui/button"
import { Loader2, Upload, Trash2, ImageIcon } from "lucide-react"
import { toast } from "sonner"

interface UserAvatarDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: { id: string; name: string; profile_image?: string | null } | null
  onSuccess?: () => void
}

export function UserAvatarDialog({
  open,
  onOpenChange,
  user,
  onSuccess,
}: UserAvatarDialogProps) {
  const [imagePath, setImagePath] = React.useState<string | null>(null)
  const [uploading, setUploading] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const imageInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (user && open) {
      setImagePath(user.profile_image || null)
      setError(null)
    }
  }, [user, open])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    setUploading(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append("image", file)

      const response = await fetch(`/api/users/${user.id}/avatar`, {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        setImagePath(data.profile_image)
        onSuccess?.()
        toast.success("Avatar uploaded")
      } else {
        const data = await response.json()
        setError(data.error || "Failed to upload avatar")
        toast.error("Failed to upload avatar", { description: data.error })
      }
    } catch (err) {
      console.error("Failed to upload avatar:", err)
      setError("Failed to upload avatar")
      toast.error("Failed to upload avatar")
    } finally {
      setUploading(false)
      if (imageInputRef.current) {
        imageInputRef.current.value = ""
      }
    }
  }

  const handleImageDelete = async () => {
    if (!user) return

    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`/api/users/${user.id}/avatar`, {
        method: "DELETE",
      })

      if (response.ok) {
        setImagePath(null)
        onSuccess?.()
        toast.success("Avatar removed")
      } else {
        const data = await response.json()
        setError(data.error || "Failed to remove avatar")
        toast.error("Failed to remove avatar", { description: data.error })
      }
    } catch (err) {
      console.error("Failed to remove avatar:", err)
      setError("Failed to remove avatar")
      toast.error("Failed to remove avatar")
    } finally {
      setDeleting(false)
    }
  }

  if (!user) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change Avatar</DialogTitle>
          <DialogDescription>
            Update the profile avatar for {user.name}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-4">
          <div className="relative">
            {imagePath ? (
              <img
                src={imagePath}
                alt={user.name}
                className="size-32 rounded-full object-cover border-2 border-muted"
              />
            ) : (
              <div className="size-32 rounded-full bg-muted flex items-center justify-center border-2 border-dashed border-muted-foreground/30">
                <ImageIcon className="size-12 text-muted-foreground/50" />
              </div>
            )}
            {(uploading || deleting) && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-full">
                <Loader2 className="size-8 animate-spin text-muted-foreground" />
              </div>
            )}
          </div>

          {error && (
            <p className="text-sm text-destructive text-center">{error}</p>
          )}

          <div className="flex gap-2">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              onChange={handleImageUpload}
              className="hidden"
              id="user-avatar-upload"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => imageInputRef.current?.click()}
              disabled={uploading || deleting}
            >
              <Upload className="size-4 mr-2" />
              {imagePath ? "Change Avatar" : "Upload Avatar"}
            </Button>
            {imagePath && (
              <Button
                type="button"
                variant="outline"
                onClick={handleImageDelete}
                disabled={uploading || deleting}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="size-4 mr-2" />
                Remove
              </Button>
            )}
          </div>

          <p className="text-xs text-muted-foreground text-center">
            PNG, JPG or WebP. Max 5MB.
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={uploading || deleting}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
