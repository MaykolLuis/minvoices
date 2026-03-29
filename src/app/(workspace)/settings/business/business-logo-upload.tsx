"use client"

import * as React from "react"
import { Upload, X, Loader2, Building2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface BusinessLogoUploadProps {
  businessId: string
  currentLogo?: string | null
  onLogoChange?: (logoPath: string | null) => void
  onLogoSaved?: (logoPath: string | null) => void
}

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml"]
const MAX_FILE_SIZE = 512 * 1024 // 512KB

export function BusinessLogoUpload({ businessId, currentLogo, onLogoChange, onLogoSaved }: BusinessLogoUploadProps) {
  const [logo, setLogo] = React.useState<string | null>(currentLogo || null)
  const [isUploading, setIsUploading] = React.useState(false)
  const [isDragging, setIsDragging] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const hadLogoRef = React.useRef<boolean>(!!currentLogo)

  React.useEffect(() => {
    setLogo(currentLogo || null)
  }, [currentLogo])

  const validateFile = (file: File): string | null => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return "Invalid file type. Allowed: PNG, JPG, WebP, SVG"
    }
    if (file.size > MAX_FILE_SIZE) {
      return "File too large. Maximum size is 512KB"
    }
    return null
  }

  const uploadFile = async (file: File) => {
    const validationError = validateFile(file)
    if (validationError) {
      setError(validationError)
      return
    }

    const isReplacing = !!logo
    setIsUploading(true)
    setError(null)

    try {
      const formData = new FormData()
      formData.append("logo", file)

      const response = await fetch(`/api/businesses/${businessId}/logo`, {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to upload logo")
      }

      const data = await response.json()
      setLogo(data.logo_path)
      hadLogoRef.current = true
      onLogoChange?.(data.logo_path)
      onLogoSaved?.(data.logo_path)
      
      toast.success(isReplacing ? "Logo replaced" : "Logo uploaded", {
        description: isReplacing 
          ? "Your business logo has been replaced successfully."
          : "Your business logo has been uploaded successfully.",
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to upload logo")
      toast.error("Upload failed", { description: err instanceof Error ? err.message : "Failed to upload logo. Please try again." })
    } finally {
      setIsUploading(false)
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      uploadFile(file)
    }
    // Reset input so same file can be selected again
    e.target.value = ""
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      uploadFile(file)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleRemoveLogo = async () => {
    setIsUploading(true)
    setError(null)

    try {
      const response = await fetch(`/api/businesses/${businessId}/logo`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to remove logo")
      }

      setLogo(null)
      hadLogoRef.current = false
      onLogoChange?.(null)
      onLogoSaved?.(null)
      
      toast.success("Logo removed", { description: "Your business logo has been removed successfully." })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove logo")
      toast.error("Removal failed", { description: err instanceof Error ? err.message : "Failed to remove logo. Please try again." })
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-4">
        {/* Logo Preview */}
        <div className="relative">
          <div
            className={cn(
              "flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed bg-muted/50 transition-colors",
              isDragging && "border-primary bg-primary/5",
              logo && "border-solid border-border"
            )}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
          >
            {isUploading ? (
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            ) : logo ? (
              <img
                src={logo}
                alt="Business logo"
                className="h-full w-full rounded-lg object-contain p-1"
              />
            ) : (
              <Building2 className="h-8 w-8 text-muted-foreground" />
            )}
          </div>
          {logo && !isUploading && (
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="absolute -right-2 -top-2 h-6 w-6 rounded-full"
              onClick={handleRemoveLogo}
            >
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>

        {/* Upload Controls */}
        <div className="flex-1 space-y-2">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              <Upload className="mr-2 h-4 w-4" />
              {logo ? "Change logo" : "Upload logo"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            PNG, JPG, WebP or SVG. Max 512KB. Recommended: 200×200px square.
          </p>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.svg"
        onChange={handleFileSelect}
        className="hidden"
      />

    </div>
  )
}
