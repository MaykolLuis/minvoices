"use client"

import * as React from "react"
import { Building2, ChevronsUpDown, Plus, Check } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { CreateBusinessDialog } from "@/components/create-business-dialog"

type Business = {
  id?: string
  name: string
  logo?: React.ElementType
  logo_path?: string | null
  segment?: string
}

export function BusinessSwitcher({
  businesses = [],
  canSwitch = true,
  isOwner = false,
  onBusinessCreated,
  activeBusiness,
  onBusinessSwitch,
}: {
  businesses?: Business[]
  canSwitch?: boolean
  isOwner?: boolean
  onBusinessCreated?: () => void
  activeBusiness?: { id: string; name: string; segment?: string; logo_path?: string | null } | null
  onBusinessSwitch?: (business: { id: string; name: string; segment?: string; logo_path?: string | null }) => void
}) {
  const { isMobile } = useSidebar()
  const fallbackBusiness: Business = {
    id: "default",
    name: "Minvoice HQ",
    segment: "Default",
    logo: Building2,
  }
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)
  const [logoOverride, setLogoOverride] = React.useState<string | null | undefined>(undefined)

  // Listen for logo update events
  React.useEffect(() => {
    const handleLogoUpdate = (event: CustomEvent<{ businessId: string; logoPath: string | null }>) => {
      if (activeBusiness?.id === event.detail.businessId) {
        setLogoOverride(event.detail.logoPath)
      }
    }

    window.addEventListener("business-logo-updated", handleLogoUpdate as EventListener)
    return () => {
      window.removeEventListener("business-logo-updated", handleLogoUpdate as EventListener)
    }
  }, [activeBusiness?.id])

  // Keyboard shortcuts for switching businesses (Ctrl/Cmd + 1-9)
  React.useEffect(() => {
    if (!canSwitch || businesses.length === 0) return

    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for Ctrl (Windows/Linux) or Cmd (Mac) + number key
      if ((event.ctrlKey || event.metaKey) && event.key >= "1" && event.key <= "9") {
        const index = parseInt(event.key) - 1
        if (index < businesses.length) {
          const business = businesses[index]
          if (business.id && business.id !== activeBusiness?.id) {
            event.preventDefault()
            onBusinessSwitch?.({ 
              id: business.id, 
              name: business.name, 
              segment: business.segment, 
              logo_path: business.logo_path 
            })
          }
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [businesses, activeBusiness?.id, canSwitch, onBusinessSwitch])

  // Find the full business object from businesses array to get the logo
  const currentBusiness = activeBusiness 
    ? businesses.find(b => b.id === activeBusiness.id) ?? { ...activeBusiness, logo: Building2 }
    : fallbackBusiness
  const displayBusiness = currentBusiness
  const DisplayLogo = ((displayBusiness as Business).logo ?? Building2) as React.ElementType
  // Use logoOverride if set, otherwise use the business logo_path
  const displayLogoPath = logoOverride !== undefined ? logoOverride : (displayBusiness as Business).logo_path

  const showDropdown = canSwitch && (businesses.length > 0 || isOwner)

  const button = (
    <SidebarMenuButton
      size="lg"
      className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
    >
      <div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg overflow-hidden">
        {displayLogoPath ? (
          <img src={displayLogoPath} alt="" className="size-full object-cover" />
        ) : (
          <DisplayLogo className="size-4" />
        )}
      </div>
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{displayBusiness.name}</span>
        <span className="truncate text-xs">
          {displayBusiness.segment ?? "Workspace"}
        </span>
      </div>
      {showDropdown ? <ChevronsUpDown className="ml-auto" /> : null}
    </SidebarMenuButton>
  )

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        {showDropdown ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
              align="start"
              side={isMobile ? "bottom" : "right"}
              sideOffset={4}
            >
              <DropdownMenuLabel className="text-muted-foreground text-xs">
                Businesses
              </DropdownMenuLabel>
              {(businesses.length > 0 ? businesses : [fallbackBusiness]).map(
                (business, index) => {
                  const ItemLogo = (business.logo ?? Building2) as React.ElementType
                  // Use logoOverride for the active business in dropdown
                  const itemLogoPath = business.id === activeBusiness?.id && logoOverride !== undefined
                    ? logoOverride
                    : business.logo_path
                  const isSelected = business.id === activeBusiness?.id
                  return (
                    <DropdownMenuItem
                      key={business.id ?? business.name}
                      onClick={() => {
                        if (business.id && business.id !== activeBusiness?.id) {
                          onBusinessSwitch?.({ id: business.id, name: business.name, segment: business.segment, logo_path: business.logo_path })
                        }
                      }}
                      className={`gap-2 p-2 ${isSelected ? "bg-accent" : ""}`}
                    >
                      <div className="flex size-6 items-center justify-center rounded-md border overflow-hidden">
                        {itemLogoPath ? (
                          <img src={itemLogoPath} alt="" className="size-full object-cover" />
                        ) : (
                          <ItemLogo className="size-3.5 shrink-0" />
                        )}
                      </div>
                      <span className="flex-1">{business.name}</span>
                      {isSelected && <Check className="size-4 text-emerald-500" />}
                      <DropdownMenuShortcut>⌘{index + 1}</DropdownMenuShortcut>
                    </DropdownMenuItem>
                  )
                },
              )}
              {isOwner && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem 
                    className="gap-2 p-2"
                    onClick={() => setIsDialogOpen(true)}
                  >
                    <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                      <Plus className="size-4" />
                    </div>
                    <div className="text-muted-foreground font-medium">
                      Add business
                    </div>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          button
        )}
      </SidebarMenuItem>

      <CreateBusinessDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onBusinessCreated={onBusinessCreated}
      />
    </SidebarMenu>
  )
}
