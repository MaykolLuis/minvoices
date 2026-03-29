"use client"

import * as React from "react"
import Image from "next/image"
import { 
  ImageIcon, 
  Upload, 
  Package,
  FileText,
  Download,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface ProductGalleryProps {
  imagePath?: string | null
  thumbnailPath?: string | null
  productName: string
  productType: "physical" | "product" | "service" | "digital" | "fee"
  canEdit?: boolean
  onUploadImage?: () => void
  className?: string
}

const fallbackIcons = {
  physical: Package,
  product: Package, // Legacy
  service: Package,
  digital: FileText,
  fee: FileText,
}

export function ProductGallery({
  imagePath,
  thumbnailPath,
  productName,
  productType,
  canEdit = false,
  onUploadImage,
  className,
}: ProductGalleryProps) {
  const [imageError, setImageError] = React.useState(false)
  const hasImage = (imagePath || thumbnailPath) && !imageError

  const FallbackIcon = fallbackIcons[productType] || Package

  if (!hasImage) {
    return (
      <Card className={cn("overflow-hidden", className)}>
        <CardContent className="p-0">
          <div className="flex flex-col items-center justify-center bg-muted/50 aspect-square">
            <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
              <div className="rounded-full bg-muted p-4">
                <ImageIcon className="h-8 w-8 text-muted-foreground" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">
                  No cover image
                </p>
                <p className="text-xs text-muted-foreground/70">
                  {productType === "digital" 
                    ? "Upload a preview image for this digital product"
                    : "Upload an image to showcase this product"
                  }
                </p>
              </div>
              {canEdit && onUploadImage && (
                <Button variant="outline" size="sm" onClick={onUploadImage} className="gap-2">
                  <Upload className="h-4 w-4" />
                  Upload Cover Image
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="p-0">
        <div className="relative aspect-square bg-muted">
          <Image
            src={imagePath || thumbnailPath || ""}
            alt={productName}
            fill
            className="object-cover"
            onError={() => setImageError(true)}
            sizes="(max-width: 768px) 100vw, 400px"
          />
          {canEdit && onUploadImage && (
            <div className="absolute bottom-3 right-3">
              <Button 
                variant="secondary" 
                size="sm" 
                onClick={onUploadImage}
                className="gap-2 shadow-md"
              >
                <Upload className="h-4 w-4" />
                Change
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
