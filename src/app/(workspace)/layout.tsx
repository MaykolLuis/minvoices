"use client"

import type { ReactNode } from "react"
import * as React from "react"
import { useRouter, usePathname } from "next/navigation"
import { Loader2 } from "lucide-react"
import { Toaster, toast } from "sonner"
import { PageLoader } from "@/components/ui/page-loader"

import { AppSidebar } from "@/components/app-sidebar"
import { NavigationLoader } from "@/components/navigation-loader"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { useCurrentUser } from "@/hooks/use-current-user"
import { BusinessProvider } from "@/contexts/business-context"
import { UserProvider } from "@/contexts/user-context"
import { FormatProvider } from "@/contexts/format-context"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export default function WorkspaceLayout({
  children,
}: {
  children: ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const { user, loading, refetch } = useCurrentUser()
  const [isSwitching, setIsSwitching] = React.useState(false)
  const [activeBusiness, setActiveBusinessState] = React.useState<{ id: string; name: string; segment?: string; logo_path?: string | null } | null>(null)
  const [productCategories, setProductCategories] = React.useState<{ id: string; name: string; parent_id: string | null; is_active: number; productCount?: number }[]>([])
  const [clientTags, setClientTags] = React.useState<{ id: string; name: string; color: string; clientCount: number }[]>([])
  const [invoiceStatuses, setInvoiceStatuses] = React.useState<{ id: string; name: string; color: string; invoiceCount?: number }[]>([])
  const [smartFilterCounts, setSmartFilterCounts] = React.useState<{ overdue: number; due_soon: number; unpaid: number }>({ overdue: 0, due_soon: 0, unpaid: 0 })
  const [workspaceCounts, setWorkspaceCounts] = React.useState<{ users: number; jobTitles: number; clients: number; tiers: number; clientTags: number; clientStatuses: number; products: number; units: number; categories: number; currencies: number; taxRates: number; countries: number; paymentMethods: number; invoiceStatuses: number; storageLocations: number; movements: number; shipments: number; shipmentsAll: number; stockTakes: number; bundles: number }>({ users: 0, jobTitles: 0, clients: 0, tiers: 0, clientTags: 0, clientStatuses: 0, products: 0, units: 0, categories: 0, currencies: 0, taxRates: 0, countries: 0, paymentMethods: 0, invoiceStatuses: 0, storageLocations: 0, movements: 0, shipments: 0, shipmentsAll: 0, stockTakes: 0, bundles: 0 })
  const [lowStockCount, setLowStockCount] = React.useState(0)
  const [outOfStockCount, setOutOfStockCount] = React.useState(0)
  const [reorderSuggestionsEnabled, setReorderSuggestionsEnabled] = React.useState(false)
  const [badgeVisibility, setBadgeVisibility] = React.useState<Record<string, boolean>>({})
  const [sectionVisibility, setSectionVisibility] = React.useState<Record<string, boolean>>({})
  const [isCheckingBusiness, setIsCheckingBusiness] = React.useState(true)

  // Initialize active business from cookie (server source of truth) or redirect if needed
  React.useEffect(() => {
    if (loading) return
    
    if (!user) {
      router.replace("/auth")
      return
    }
    
    if (user.businesses.length === 0) {
      router.replace("/no-business")
      return
    }

    // Fetch active business from cookie via API
    fetch("/api/businesses/active")
      .then(res => res.json())
      .then(data => {
        const activeId = data.activeBusinessId
        const activeBusiness = activeId 
          ? user.businesses.find(b => b.id === activeId)
          : null
        
        // If no active business cookie and user has multiple businesses, redirect to choose-business
        if (!activeBusiness && user.businesses.length > 1) {
          router.replace("/choose-business")
          return
        }
        
        // Use active business from cookie, or fallback to first business (for single-business users)
        const business = activeBusiness || user.businesses[0]
        
        // Sync localStorage with cookie
        if (typeof window !== "undefined") {
          localStorage.setItem("activeBusinessId", business.id)
        }
        
        setActiveBusinessState({
          id: business.id,
          name: business.name,
          segment: business.role === "owner" ? "Owner" : business.role.charAt(0).toUpperCase() + business.role.slice(1),
          logo_path: business.logo_path,
        })
        setIsCheckingBusiness(false)
      })
      .catch(() => {
        // Fallback to first business if API fails
        const business = user.businesses[0]
        setActiveBusinessState({
          id: business.id,
          name: business.name,
          segment: business.role === "owner" ? "Owner" : business.role.charAt(0).toUpperCase() + business.role.slice(1),
          logo_path: business.logo_path,
        })
        setIsCheckingBusiness(false)
      })
  }, [user, loading, router])

  // Listen for business changes (order, deletion, creation) to refresh the sidebar
  React.useEffect(() => {
    const handleBusinessChanged = () => {
      refetch()
    }

    window.addEventListener("business-order-changed", handleBusinessChanged)
    window.addEventListener("business-deleted", handleBusinessChanged)
    window.addEventListener("business-created", handleBusinessChanged)
    return () => {
      window.removeEventListener("business-order-changed", handleBusinessChanged)
      window.removeEventListener("business-deleted", handleBusinessChanged)
      window.removeEventListener("business-created", handleBusinessChanged)
    }
  }, [refetch])

  // Fetch product categories for sidebar
  const fetchProductCategories = React.useCallback(() => {
    if (activeBusiness) {
      fetch("/api/product-categories?includeCounts=true")
        .then(res => res.json())
        .then(data => {
          setProductCategories(data.categories || [])
        })
        .catch(err => {
          console.error("Failed to fetch product categories:", err)
        })
    }
  }, [activeBusiness])

  // Fetch client tags for sidebar
  const fetchClientTags = React.useCallback(() => {
    if (activeBusiness) {
      fetch("/api/client-tags")
        .then(res => {
          if (res.ok) return res.json()
          return { tags: [] }
        })
        .then(data => {
          const tags = data.tags || []
          setClientTags(tags.filter((t: any) => !t.archived_at).map((t: any) => ({ id: t.id, name: t.name, color: t.color, clientCount: t.clientCount || 0 })))
        })
        .catch(err => {
          console.error("Failed to fetch client tags:", err)
        })
    }
  }, [activeBusiness])

  React.useEffect(() => {
    fetchClientTags()
  }, [fetchClientTags])

  React.useEffect(() => {
    fetchProductCategories()
  }, [fetchProductCategories])

  // Fetch invoice statuses + smart filter counts for sidebar
  const fetchInvoiceStatuses = React.useCallback(() => {
    if (activeBusiness) {
      fetch("/api/invoice-status?includeSmartFilters=true&includeCount=true")
        .then(res => {
          if (res.ok) return res.json()
          return { statuses: [], smartFilters: { overdue: 0, due_soon: 0, unpaid: 0 } }
        })
        .then(data => {
          // Handle both old format (array) and new format ({ statuses, smartFilters })
          const statuses = Array.isArray(data) ? data : (data.statuses || [])
          setInvoiceStatuses(statuses.filter((s: any) => s.is_active).map((s: any) => ({ id: s.id, name: s.name, color: s.color, invoiceCount: s.invoiceCount || 0 })))
          if (data.smartFilters) {
            setSmartFilterCounts(data.smartFilters)
          }
        })
        .catch(err => {
          console.error("Failed to fetch invoice statuses:", err)
        })
    }
  }, [activeBusiness])

  React.useEffect(() => {
    fetchInvoiceStatuses()
  }, [fetchInvoiceStatuses])

  // Listen for category changes to refresh sidebar
  React.useEffect(() => {
    const handleCategoriesChanged = () => {
      fetchProductCategories()
    }

    window.addEventListener("categories-changed", handleCategoriesChanged)
    return () => {
      window.removeEventListener("categories-changed", handleCategoriesChanged)
    }
  }, [fetchProductCategories])

  // Listen for client tag changes to refresh sidebar
  React.useEffect(() => {
    const handleTagsChanged = () => {
      fetchClientTags()
    }

    window.addEventListener("client-tags-changed", handleTagsChanged)
    return () => {
      window.removeEventListener("client-tags-changed", handleTagsChanged)
    }
  }, [fetchClientTags])

  // Listen for invoice status changes to refresh sidebar
  React.useEffect(() => {
    const handleInvoiceStatusChanged = () => {
      fetchInvoiceStatuses()
    }

    window.addEventListener("invoice-status-changed", handleInvoiceStatusChanged)
    return () => {
      window.removeEventListener("invoice-status-changed", handleInvoiceStatusChanged)
    }
  }, [fetchInvoiceStatuses])

  // Fetch low stock count for sidebar badge
  const fetchLowStockCount = React.useCallback(() => {
    if (activeBusiness) {
      fetch("/api/low-stock?countOnly=true")
        .then(res => res.ok ? res.json() : { count: 0, outOfStockCount: 0 })
        .then(data => {
          setLowStockCount(data.count || 0)
          setOutOfStockCount(data.outOfStockCount || 0)
        })
        .catch(() => {})
      fetch("/api/business-settings")
        .then(res => res.ok ? res.json() : { reorder_suggestions_enabled: false })
        .then((data: { reorder_suggestions_enabled?: boolean }) => setReorderSuggestionsEnabled(!!data.reorder_suggestions_enabled))
        .catch(() => {})
    }
  }, [activeBusiness])

  React.useEffect(() => {
    fetchLowStockCount()
  }, [fetchLowStockCount])

  // Trigger low stock notification generation once per session
  const lowStockNotifTriggered = React.useRef(false)
  React.useEffect(() => {
    if (lowStockNotifTriggered.current || !activeBusiness) return
    lowStockNotifTriggered.current = true
    fetch("/api/notifications/generate-low-stock", { method: "POST" }).catch(() => {})
  }, [activeBusiness])

  // Show a low stock toast once per session when there are low stock products
  const lowStockToastShown = React.useRef(false)
  React.useEffect(() => {
    if (lowStockToastShown.current || lowStockCount === 0) return
    lowStockToastShown.current = true
    const msg = `${lowStockCount} product${lowStockCount !== 1 ? "s" : ""} ${lowStockCount !== 1 ? "are" : "is"} below the low stock threshold.`

    if (reorderSuggestionsEnabled) {
      // Check if there are actual suggestions before mentioning them
      fetch("/api/inventory/suggestions?only_suggested=1&limit=1")
        .then(r => r.ok ? r.json() : { pagination: { total: 0 } })
        .then((data: { pagination?: { total?: number }; disabled?: boolean }) => {
          const sugCount = data.pagination?.total || 0
          if (sugCount > 0) {
            toast.warning("Low Stock Alert", {
              description: `${msg} ${sugCount} product${sugCount !== 1 ? "s" : ""} ${sugCount !== 1 ? "have" : "has"} reorder suggestions ready.`,
              duration: 10000,
              action: {
                label: "Suggested Orders",
                onClick: () => window.location.href = "/inventory/suggested-orders",
              },
            })
          } else {
            toast.warning("Low Stock Alert", {
              description: msg,
              duration: 8000,
              action: {
                label: "View",
                onClick: () => window.location.href = "/inventory/stock?filter=low-stock",
              },
            })
          }
        })
        .catch(() => {
          toast.warning("Low Stock Alert", {
            description: msg,
            duration: 8000,
            action: {
              label: "View",
              onClick: () => window.location.href = "/inventory/stock?filter=low-stock",
            },
          })
        })
    } else {
      toast.warning("Low Stock Alert", {
        description: msg,
        duration: 8000,
        action: {
          label: "View",
          onClick: () => window.location.href = "/inventory/stock?filter=low-stock",
        },
      })
    }
  }, [lowStockCount, reorderSuggestionsEnabled])

  // Refresh low stock count on inventory changes
  React.useEffect(() => {
    const handleInventoryChanged = () => fetchLowStockCount()
    window.addEventListener("inventory-changed", handleInventoryChanged)
    window.addEventListener("products-changed", handleInventoryChanged)
    return () => {
      window.removeEventListener("inventory-changed", handleInventoryChanged)
      window.removeEventListener("products-changed", handleInventoryChanged)
    }
  }, [fetchLowStockCount])

  // Fetch workspace entity counts for sidebar badges
  const fetchWorkspaceCounts = React.useCallback(() => {
    if (activeBusiness) {
      fetch("/api/workspace-counts")
        .then(res => {
          if (res.ok) return res.json()
          return null
        })
        .then(data => {
          if (data) setWorkspaceCounts(data)
        })
        .catch(err => {
          console.error("Failed to fetch workspace counts:", err)
        })
    }
  }, [activeBusiness])

  React.useEffect(() => {
    fetchWorkspaceCounts()
  }, [fetchWorkspaceCounts])

  // Refresh workspace counts and low stock on route change (covers management page CRUD)
  React.useEffect(() => {
    if (activeBusiness && pathname) {
      fetchWorkspaceCounts()
      fetchLowStockCount()
    }
  }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch sidebar badge visibility preferences
  const fetchBadgeVisibility = React.useCallback(() => {
    fetch("/api/user-preferences")
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        const prefs = Array.isArray(data) ? data : []
        const badgePref = prefs.find((p: any) => p.page_key === "sidebar_badges")
        if (badgePref?.column_visibility) setBadgeVisibility(badgePref.column_visibility)
        const sectionPref = prefs.find((p: any) => p.page_key === "sidebar_sections")
        if (sectionPref?.column_visibility) setSectionVisibility(sectionPref.column_visibility)
      })
      .catch(() => {})
  }, [])

  React.useEffect(() => {
    fetchBadgeVisibility()
  }, [fetchBadgeVisibility])

  // Listen for sidebar badge preference changes
  React.useEffect(() => {
    const handler = () => fetchBadgeVisibility()
    window.addEventListener("sidebar-badges-changed", handler)
    window.addEventListener("sidebar-sections-changed", handler)
    return () => {
      window.removeEventListener("sidebar-badges-changed", handler)
      window.removeEventListener("sidebar-sections-changed", handler)
    }
  }, [fetchBadgeVisibility])

  // Auto-archive old logs/movements on app load (fire-and-forget)
  React.useEffect(() => {
    if (activeBusiness) {
      fetch("/api/data-retention/archive", { method: "POST" }).catch(() => {})
    }
  }, [activeBusiness])

  // Listen for workspace data changes to refresh counts
  React.useEffect(() => {
    const handleWorkspaceChanged = () => {
      fetchWorkspaceCounts()
    }

    const events = [
      "client-tags-changed", "categories-changed", "invoice-status-changed",
      "clients-changed", "products-changed", "users-changed",
      "tiers-changed", "units-changed", "currencies-changed",
      "tax-rates-changed", "countries-changed", "payment-methods-changed",
      "job-titles-changed", "inventory-changed", "bundles-changed",
    ]
    events.forEach(evt => window.addEventListener(evt, handleWorkspaceChanged))
    return () => {
      events.forEach(evt => window.removeEventListener(evt, handleWorkspaceChanged))
    }
  }, [fetchWorkspaceCounts])

  const handleBusinessSwitch = React.useCallback(async (business: { id: string; name: string; segment?: string }) => {
    setIsSwitching(true)
    const startTime = Date.now()
    const MIN_DISPLAY_TIME = 1200 // Minimum 1.2 seconds to show the dialog
    
    try {
      // Set the active business cookie via API
      const response = await fetch("/api/businesses/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId: business.id }),
      })
      
      if (response.ok) {
        // Also store in localStorage for client-side reference
        if (typeof window !== "undefined") {
          localStorage.setItem("activeBusinessId", business.id)
        }
        
        // Ensure minimum display time for smooth UX
        const elapsed = Date.now() - startTime
        const remainingTime = Math.max(0, MIN_DISPLAY_TIME - elapsed)
        
        setTimeout(() => {
          // Reload to get fresh data for the new business
          window.location.reload()
        }, remainingTime)
      } else {
        setIsSwitching(false)
        console.error("Failed to switch business")
      }
    } catch (error) {
      setIsSwitching(false)
      console.error("Failed to switch business:", error)
    }
  }, [])

  if (loading || isCheckingBusiness) {
    return (
      <div className="flex min-h-screen">
        <PageLoader message="Loading workspace..." />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-sm text-muted-foreground">Unauthorized</div>
      </div>
    )
  }

  const sidebarUser = {
    name: user.name,
    email: user.email,
    avatar: user.thumbnail_path || user.profile_image || undefined,
  }

  const businesses =
    user.businesses.length > 0
      ? user.businesses.map((business) => ({
          id: business.id,
          name: business.name,
          logo_path: business.logo_path,
          segment:
            business.role === "owner"
              ? "Owner"
              : business.role.charAt(0).toUpperCase() + business.role.slice(1),
        }))
      : undefined

  // Get the user's role for the active business (not the global users.role)
  const activeBusinessRole = activeBusiness 
    ? user.businesses.find(b => b.id === activeBusiness.id)?.role || user.role
    : user.role

  return (
    <UserProvider refetchUser={refetch}>
      <BusinessProvider initialBusiness={activeBusiness}>
        <FormatProvider>
        <SidebarProvider>
          <AppSidebar 
            user={sidebarUser} 
            businesses={businesses} 
            userRole={activeBusinessRole} 
            onBusinessCreated={refetch}
            activeBusiness={activeBusiness}
            onBusinessSwitch={handleBusinessSwitch}
            productCategories={productCategories}
            clientTags={clientTags}
            invoiceStatuses={invoiceStatuses}
            smartFilterCounts={smartFilterCounts}
            workspaceCounts={workspaceCounts}
            lowStockCount={lowStockCount}
            outOfStockCount={outOfStockCount}
            reorderSuggestionsEnabled={reorderSuggestionsEnabled}
            badgeVisibility={badgeVisibility}
            sectionVisibility={sectionVisibility}
          />
          <SidebarInset className="bg-background/90 flex min-h-screen w-full flex-col">
            <NavigationLoader>
              {children}
            </NavigationLoader>
          </SidebarInset>

          <Dialog open={isSwitching}>
            <DialogContent className="sm:max-w-md" showCloseButton={false}>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Switching business...
                </DialogTitle>
                <DialogDescription>
                  Loading data for the selected business. Please wait.
                </DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
        </SidebarProvider>
        <Toaster position="bottom-right" richColors closeButton />
        </FormatProvider>
      </BusinessProvider>
    </UserProvider>
  )
}
