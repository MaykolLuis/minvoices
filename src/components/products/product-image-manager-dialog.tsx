"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { PageLoader } from "@/components/ui/page-loader"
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
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { 
  ImagePlus, 
  Trash2, 
  Star, 
  Loader2, 
  Upload,
  Image as ImageIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface GalleryImage {
  id: string
  product_id: string
  business_id: string
  image_path: string
  thumbnail_path: string
  alt_text: string | null
  sort_order: number
  is_cover: number
  created_at: string
}

interface ProductImageManagerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  productId: string
  productName: string
  onSuccess?: () => void
}

const MAX_IMAGES = 8
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024 // 5MB

export function ProductImageManagerDialog({ 
  open, 
  onOpenChange, 
  productId, 
  productName,
  onSuccess 
}: ProductImageManagerDialogProps) {
  const [galleryImages, setGalleryImages] = React.useState<GalleryImage[]>([])
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [loading, setLoading] = React.useState(false)
  const [uploading, setUploading] = React.useState(false)
  const [deletingId, setDeletingId] = React.useState<string | null>(null)
  const [settingCoverId, setSettingCoverId] = React.useState<string | null>(null)
  const [hasChanges, setHasChanges] = React.useState(false)
  const [deleteImageId, setDeleteImageId] = React.useState<string | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  // Handle dialog close - refresh parent only if changes were made
  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen && hasChanges) {
      onSuccess?.()
      setHasChanges(false)
    }
    onOpenChange(newOpen)
  }

  const fetchImages = React.useCallback(async () => {
    if (!productId) return
    setLoading(true)
    try {
      const response = await fetch(`/api/products/${productId}/images`)
      if (response.ok) {
        const data = await response.json()
        setGalleryImages(data.images || [])
        // Reset selection to cover image or first image
        const coverIdx = (data.images || []).findIndex((img: GalleryImage) => img.is_cover === 1)
        setSelectedIndex(coverIdx >= 0 ? coverIdx : 0)
      }
    } catch (err) {
      console.error("Failed to fetch images:", err)
    } finally {
      setLoading(false)
    }
  }, [productId])

  React.useEffect(() => {
    if (open && productId) {
      fetchImages()
    }
  }, [open, productId, fetchImages])

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const remainingSlots = MAX_IMAGES - galleryImages.length
    if (remainingSlots <= 0) {
      alert(`Maximum ${MAX_IMAGES} images allowed`)
      return
    }

    const validFiles: File[] = []
    for (let i = 0; i < Math.min(files.length, remainingSlots); i++) {
      const file = files[i]
      if (!ALLOWED_TYPES.includes(file.type)) {
        alert(`${file.name}: Invalid file type. Allowed: PNG, JPG, JPEG, WebP`)
        continue
      }
      if (file.size > MAX_SIZE) {
        alert(`${file.name}: File too large. Maximum 5MB allowed`)
        continue
      }
      validFiles.push(file)
    }

    if (validFiles.length === 0) return

    setUploading(true)
    try {
      for (const file of validFiles) {
        const formData = new FormData()
        formData.append('images', file)

        const response = await fetch(`/api/products/${productId}/images`, {
          method: 'POST',
          body: formData,
        })

        if (!response.ok) {
          const data = await response.json()
          console.error(`Failed to upload ${file.name}:`, data.error)
        }
      }
      await fetchImages()
      setHasChanges(true)
      toast.success("Images uploaded")
    } catch (err) {
      console.error("Failed to upload images:", err)
      toast.error("Failed to upload images")
    } finally {
      setUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleSetCover = async (imageId: string) => {
    setSettingCoverId(imageId)
    try {
      const response = await fetch(`/api/products/${productId}/images/${imageId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setAsCover: true }),
      })
      if (response.ok) {
        // Update local state immediately without refetching
        setGalleryImages(prev => prev.map(img => ({
          ...img,
          is_cover: img.id === imageId ? 1 : 0
        })))
        setHasChanges(true)
        toast.success("Cover image updated")
      }
    } catch (err) {
      console.error("Failed to set cover:", err)
      toast.error("Failed to set cover image")
    } finally {
      setSettingCoverId(null)
    }
  }

  const handleDelete = async (imageId: string) => {
    setDeleteImageId(null)
    setDeletingId(imageId)
    try {
      const response = await fetch(`/api/products/${productId}/images/${imageId}`, {
        method: 'DELETE',
      })
      if (response.ok) {
        await fetchImages()
        setHasChanges(true)
        toast.success("Image deleted")
        // Adjust selected index if needed
        if (selectedIndex >= galleryImages.length - 1) {
          setSelectedIndex(Math.max(0, galleryImages.length - 2))
        }
      }
    } catch (err) {
      console.error("Failed to delete image:", err)
      toast.error("Failed to delete image")
    } finally {
      setDeletingId(null)
    }
  }

  const selectedImage = galleryImages[selectedIndex]
  const coverImage = galleryImages.find(img => img.is_cover === 1)

  return (
    <>
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="!max-w-4xl !w-[90vw] max-h-[90vh] overflow-hidden flex flex-col p-0">
        {/* Sticky Header with Add Images button */}
        <div className="sticky top-0 z-10 bg-background border-b px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-lg">Manage Product Images</DialogTitle>
              <DialogDescription className="text-sm">
                Add, remove, or set cover image for "{productName}"
              </DialogDescription>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">
                {galleryImages.length}/{MAX_IMAGES} images
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || galleryImages.length >= MAX_IMAGES}
              >
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <ImagePlus className="mr-2 h-4 w-4" />
                    Add Images
                  </>
                )}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                multiple
                className="hidden"
                onChange={handleFileSelect}
              />
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <PageLoader message="Loading images..." />
          ) : galleryImages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <ImageIcon className="h-16 w-16 text-muted-foreground/30 mb-4" />
              <p className="text-lg font-medium text-muted-foreground">No images uploaded yet</p>
              <p className="text-sm text-muted-foreground/70 mt-1 mb-4">
                PNG, JPG, JPEG, WebP up to 5MB each
              </p>
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="mr-2 h-4 w-4" />
                Upload First Image
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Large Preview Image */}
              <div className="relative w-full aspect-[4/3] max-h-[400px] rounded-xl overflow-hidden border bg-muted">
                {selectedImage && (
                  <>
                    <img
                      src={selectedImage.image_path}
                      alt={selectedImage.alt_text || "Product image"}
                      className="w-full h-full object-contain"
                    />
                    {/* Cover badge */}
                    {selectedImage.is_cover === 1 && (
                      <Badge className="absolute top-3 left-3 bg-primary text-primary-foreground">
                        <Star className="h-3 w-3 mr-1 fill-current" />
                        Cover
                      </Badge>
                    )}
                    {/* Image counter */}
                    <Badge variant="secondary" className="absolute bottom-3 right-3 bg-black/60 text-white border-0">
                      {selectedIndex + 1} / {galleryImages.length}
                    </Badge>
                    {/* Action buttons for selected image */}
                    <div className="absolute bottom-3 left-3 flex gap-2">
                      {selectedImage.is_cover !== 1 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="bg-white/90 hover:bg-white"
                          onClick={() => handleSetCover(selectedImage.id)}
                          disabled={settingCoverId === selectedImage.id}
                        >
                          {settingCoverId === selectedImage.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Star className="h-4 w-4 mr-1" />
                              Set as Cover
                            </>
                          )}
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setDeleteImageId(selectedImage.id)}
                        disabled={deletingId === selectedImage.id}
                      >
                        {deletingId === selectedImage.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <Trash2 className="h-4 w-4 mr-1" />
                            Delete
                          </>
                        )}
                      </Button>
                    </div>
                  </>
                )}
              </div>

              {/* Thumbnail Strip */}
              <div className="flex gap-3 overflow-x-auto pb-2">
                {galleryImages.map((image, index) => (
                  <button
                    key={image.id}
                    onClick={() => setSelectedIndex(index)}
                    className={cn(
                      "relative flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden border-2 transition-all",
                      selectedIndex === index 
                        ? "border-primary ring-2 ring-primary/30" 
                        : "border-muted hover:border-muted-foreground/40"
                    )}
                  >
                    <img
                      src={image.thumbnail_path}
                      alt={image.alt_text || ""}
                      className="w-full h-full object-cover"
                    />
                    {/* Cover indicator dot */}
                    {image.is_cover === 1 && (
                      <Badge className="absolute top-1 left-1 text-[10px] px-1.5 py-0 bg-primary">
                        <Star className="h-2.5 w-2.5 mr-0.5 fill-current" />
                        Cover
                      </Badge>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex justify-between items-center bg-background">
          <p className="text-xs text-muted-foreground">
            PNG, JPG, JPEG, WebP up to 5MB each
          </p>
          <Button onClick={() => handleOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteImageId} onOpenChange={(open) => !open && setDeleteImageId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Image</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this image? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteImageId && handleDelete(deleteImageId)}
              className="px-4 bg-destructive hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
