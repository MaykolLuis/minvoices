"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

interface SmartBackButtonProps {
  fallbackHref: string
  label?: string
  variant?: "ghost" | "outline"
  size?: "sm" | "icon" | "default"
  className?: string
}

/**
 * Smart back button that navigates to the previous page when possible,
 * or falls back to a canonical list route.
 *
 * Priority:
 * 1. If `?back=` query param exists → navigate to that URL
 * 2. If browser history has a previous page within the app → router.back()
 * 3. Otherwise → navigate to fallbackHref
 */
export function SmartBackButton({
  fallbackHref,
  label,
  variant = "ghost",
  size = "sm",
  className,
}: SmartBackButtonProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleBack = React.useCallback(() => {
    // 1. Check for explicit back param
    const backParam = searchParams.get("back")
    if (backParam) {
      router.push(backParam)
      return
    }

    // 2. If there is usable history, go back
    // window.history.length > 1 is true even on first page in some browsers,
    // so we also check the referrer to see if the user came from our own app.
    if (
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      document.referrer &&
      document.referrer.includes(window.location.origin)
    ) {
      router.back()
      return
    }

    // 3. Fallback to canonical route
    router.push(fallbackHref)
  }, [router, searchParams, fallbackHref])

  return (
    <Button variant={variant} size={size} className={className} onClick={handleBack}>
      <ArrowLeft className={size === "icon" ? "size-4" : "h-4 w-4 mr-2"} />
      {size !== "icon" && label && label}
    </Button>
  )
}
