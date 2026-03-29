"use client"

import Link from "next/link"
import { ShieldXIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

interface AccessDeniedProps {
  title?: string
  description?: string
  redirectUrl?: string
  redirectLabel?: string
}

export function AccessDenied({
  title = "Access Denied",
  description = "You don't have permission to access this page. Please contact your administrator if you believe this is an error.",
  redirectUrl = "/dashboard",
  redirectLabel = "Go to Dashboard",
}: AccessDeniedProps) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center gap-6 max-w-md text-center">
        <div className="flex size-16 items-center justify-center rounded-full border-2 border-destructive/20 bg-destructive/10">
          <ShieldXIcon className="h-8 w-8 text-destructive" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
          <p className="text-muted-foreground">{description}</p>
        </div>
        <Button asChild>
          <Link href={redirectUrl}>{redirectLabel}</Link>
        </Button>
      </div>
    </div>
  )
}
