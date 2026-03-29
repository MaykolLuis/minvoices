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

interface Client {
  id: string
  name: string
  image_path?: string | null
  thumbnail_path?: string | null
}

interface ChangeProfileImageDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: Client | null
  onSuccess?: () => void
}

export function ChangeProfileImageDialog({
  open,
  onOpenChange,
  client,
  onSuccess,
}: ChangeProfileImageDialogProps) {
  const [imagePath, setImagePath] = React.useState<string | null>(null)
  const [uploading, setUploading] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const imageInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (client && open) {
      setImagePath(client.image_path || null)
      setError(null)
    }
  }, [client, open])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !client) return

    setUploading(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append("image", file)

      const response = await fetch(`/api/clients/${client.id}/image`, {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        setImagePath(data.image_path)
        onSuccess?.()
        toast.success("Image uploaded")
      } else {
        const data = await response.json()
        setError(data.error || "Failed to upload image")
        toast.error("Failed to upload image", { description: data.error })
      }
    } catch (err) {
      console.error("Failed to upload image:", err)
      setError("Failed to upload image")
      toast.error("Failed to upload image")
    } finally {
      setUploading(false)
      if (imageInputRef.current) {
        imageInputRef.current.value = ""
      }
    }
  }

  const handleImageDelete = async () => {
    if (!client) return

    setDeleting(true)
    setError(null)
    try {
      const response = await fetch(`/api/clients/${client.id}/image`, {
        method: "DELETE",
      })

      if (response.ok) {
        setImagePath(null)
        onSuccess?.()
        toast.success("Image removed")
      } else {
        const data = await response.json()
        setError(data.error || "Failed to delete image")
        toast.error("Failed to delete image", { description: data.error })
      }
    } catch (err) {
      console.error("Failed to delete image:", err)
      setError("Failed to delete image")
      toast.error("Failed to delete image")
    } finally {
      setDeleting(false)
    }
  }

  if (!client) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change Profile Image</DialogTitle>
          <DialogDescription>
            Update the profile image for {client.name}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-4">
          <div className="relative">
            {imagePath ? (
              <img
                src={imagePath}
                alt={client.name}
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
              id="profile-image-upload"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => imageInputRef.current?.click()}
              disabled={uploading || deleting}
            >
              <Upload className="size-4 mr-2" />
              {imagePath ? "Change Image" : "Upload Image"}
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
