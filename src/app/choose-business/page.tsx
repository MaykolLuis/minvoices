"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Building2, Check, Loader2 } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { RoleBadge } from "@/components/ui/role-badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { useCurrentUser } from "@/hooks/use-current-user"
import { getActiveBusinessId } from "@/lib/auth"

export default function ChooseBusinessPage() {
  const router = useRouter()
  const { user, loading } = useCurrentUser()
  const [selectedBusinessId, setSelectedBusinessId] = React.useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [activeBusinessId, setActiveBusinessId] = React.useState<string | null>(null)
  const [searchQuery, setSearchQuery] = React.useState("")

  // Filter businesses based on search query
  const filteredBusinesses = React.useMemo(() => {
    if (!searchQuery.trim()) return user?.businesses || []
    
    const query = searchQuery.toLowerCase()
    return user?.businesses.filter(business => 
      business.name.toLowerCase().includes(query) ||
      business.role.toLowerCase().includes(query)
    ) || []
  }, [user?.businesses, searchQuery])

  // Fetch active business when user is loaded
  React.useEffect(() => {
    if (!loading && user && user.businesses.length > 1) {
      // Check if there's an active business already set
      const checkActiveBusiness = async () => {
        try {
          const response = await fetch("/api/businesses/active")
          if (response.ok) {
            const data = await response.json()
            setActiveBusinessId(data.activeBusinessId)
          }
        } catch (error) {
          console.error("Failed to get active business:", error)
        }
      }
      checkActiveBusiness()
    }
  }, [loading, user])

  // If user has exactly 1 business, auto-select and redirect
  React.useEffect(() => {
    if (!loading && user) {
      if (user.businesses.length === 0) {
        router.replace("/no-business")
      } else if (user.businesses.length === 1) {
        // Auto-select the only business
        handleSelectBusiness(user.businesses[0])
      }
    }
  }, [loading, user])

  const handleSelectBusiness = async (business: { id: string; name: string; role: string }) => {
    if (isSubmitting) return
    
    setSelectedBusinessId(business.id)
    setIsSubmitting(true)

    try {
      const response = await fetch("/api/businesses/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId: business.id }),
      })

      if (response.ok) {
        // Store in localStorage for client-side reference
        if (typeof window !== "undefined") {
          localStorage.setItem("activeBusinessId", business.id)
        }
        router.replace("/dashboard")
      } else {
        console.error("Failed to set active business")
        setIsSubmitting(false)
        setSelectedBusinessId(null)
      }
    } catch (error) {
      console.error("Failed to set active business:", error)
      setIsSubmitting(false)
      setSelectedBusinessId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    router.replace("/auth")
    return null
  }

  if (user.businesses.length === 0) {
    return null // Will redirect to /no-business
  }

  if (user.businesses.length === 1) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Entering workspace...</p>
        </div>
      </div>
    )
  }

  // No need for these helper functions since we're using RoleBadge

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-2xl space-y-8">
        <div className="text-center space-y-2">
          <p className="text-lg text-muted-foreground">
            Welcome back, <span className="font-medium text-foreground">{user.name}</span>
          </p>
          <h1 className="text-3xl font-bold tracking-tight">Choose a Business</h1>
          <p className="text-muted-foreground">
            Select which business workspace you want to enter
          </p>
        </div>

        {user.businesses.length > 8 ? (
          // For many businesses, use a scrollable list with search
          <div className="space-y-4">
            <div className="relative">
              <input
                type="text"
                placeholder="Search businesses..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border rounded-md bg-background"
              />
            </div>
            <div className="max-h-96 overflow-y-auto space-y-2 border rounded-lg p-2">
              {filteredBusinesses.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No businesses found matching "{searchQuery}"
                </div>
              ) : (
                filteredBusinesses.map((business) => {
                  const isSelected = selectedBusinessId === business.id
                  const isActive = activeBusinessId === business.id
                  const isDisabled = isSubmitting && !isSelected

                  return (
                    <Card
                      key={business.id}
                      className={`cursor-pointer transition-all hover:border-primary/50 hover:shadow-md ${
                        isSelected ? "border-primary ring-2 ring-primary/20" : ""
                      } ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}`}
                      onClick={() => !isDisabled && handleSelectBusiness(business)}
                    >
                      <CardContent className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border bg-muted overflow-hidden">
                            {business.logo_path ? (
                              <img
                                src={business.logo_path}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <Building2 className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <h3 className="font-medium text-sm truncate">{business.name}</h3>
                                {isSelected && isSubmitting && (
                                  <Loader2 className="h-3 w-3 animate-spin text-primary shrink-0" />
                                )}
                                {isSelected && !isSubmitting && (
                                  <Check className="h-3 w-3 text-primary shrink-0" />
                                )}
                                {isActive && !isSelected && (
                                  <StatusBadge status="active" />
                                )}
                              </div>
                              <div className="shrink-0 ml-2">
                                <RoleBadge role={business.role} />
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })
              )}
            </div>
          </div>
        ) : (
          // For fewer businesses, use the grid layout
          <div className="space-y-4">
            {user.businesses.length > 4 && (
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search businesses..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2 border rounded-md bg-background"
                />
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
            {filteredBusinesses.map((business) => {
              const isSelected = selectedBusinessId === business.id
              const isActive = activeBusinessId === business.id
              const isDisabled = isSubmitting && !isSelected

              return (
                <Card
                  key={business.id}
                  className={`cursor-pointer transition-all hover:border-primary/50 hover:shadow-md ${
                    isSelected ? "border-primary ring-2 ring-primary/20" : ""
                  } ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}`}
                  onClick={() => !isDisabled && handleSelectBusiness(business)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border bg-muted overflow-hidden">
                        {business.logo_path ? (
                          <img
                            src={business.logo_path}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Building2 className="h-6 w-6 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold truncate">{business.name}</h3>
                          {isSelected && isSubmitting && (
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          )}
                          {isSelected && !isSubmitting && (
                            <Check className="h-4 w-4 text-primary" />
                          )}
                          {isActive && !isSelected && (
                            <StatusBadge status="active" />
                          )}
                        </div>
                        <div className="mt-2">
                          <RoleBadge role={business.role} />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
            </div>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground">
          You can switch between businesses anytime using the sidebar menu
        </p>
      </div>
    </div>
  )
}
