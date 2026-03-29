"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Building2, LogOut, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useCurrentUser } from "@/hooks/use-current-user"

export default function NoBusinessPage() {
  const router = useRouter()
  const { user, loading, refetch } = useCurrentUser()
  const [isRefreshing, setIsRefreshing] = React.useState(false)

  // If user now has businesses, redirect to choose-business
  React.useEffect(() => {
    if (!loading && user && user.businesses.length > 0) {
      router.replace("/choose-business")
    }
  }, [loading, user, router])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await refetch()
    setIsRefreshing(false)
  }

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" })
      router.replace("/auth")
    } catch (error) {
      console.error("Failed to logout:", error)
      router.replace("/auth")
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-sm text-muted-foreground">Loading...</div>
      </div>
    )
  }

  if (!user) {
    router.replace("/auth")
    return null
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
            <Building2 className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <CardTitle>No Business Access</CardTitle>
          <CardDescription>
            You don&apos;t have access to any business workspace yet.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">
            <p>
              This could happen if:
            </p>
            <ul className="mt-2 list-disc pl-4 space-y-1">
              <li>You haven&apos;t been invited to a business yet</li>
              <li>Your access was revoked by an administrator</li>
              <li>The business you belonged to was deleted</li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="text-sm text-center text-muted-foreground">
              Please contact your administrator to get access to a business workspace.
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="w-full"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
              Check Again
            </Button>
            <Button
              variant="ghost"
              onClick={handleLogout}
              className="w-full"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
