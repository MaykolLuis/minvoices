"use client"

import * as React from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { Bell, Sun, Moon, PaletteIcon } from "lucide-react"
import {
  Breadcrumb,
  BreadcrumbItem as BreadcrumbItemUI,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { GlobalSearch } from "@/components/global-search"
import { NotificationPanel, useUnreadCount } from "@/components/notification-panel"
import { AppearanceDrawer } from "@/components/appearance-drawer"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export interface BreadcrumbItemType {
  label: string
  href?: string
}

interface PageHeaderProps {
  breadcrumbs: BreadcrumbItemType[]
}

export function PageHeader({ breadcrumbs }: PageHeaderProps) {
  const [notifOpen, setNotifOpen] = React.useState(false)
  const [appearanceOpen, setAppearanceOpen] = React.useState(false)
  const { unread, refetch: refetchUnread } = useUnreadCount()
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => { setMounted(true) }, [])

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark")
  }

  return (
    <header className="sticky top-0 z-50 flex h-16 shrink-0 items-center gap-2 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex items-center gap-2 px-4 w-full">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="mr-2 data-[orientation=vertical]:h-4"
        />
        <Breadcrumb>
          <BreadcrumbList>
            {breadcrumbs.map((item, index) => {
              const isLast = index === breadcrumbs.length - 1
              return (
                <span key={index} className="contents">
                  <BreadcrumbItemUI className={index === 0 ? "hidden md:block" : ""}>
                    {isLast ? (
                      <BreadcrumbPage>{item.label}</BreadcrumbPage>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link href={item.href || "#"}>{item.label}</Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItemUI>
                  {!isLast && (
                    <BreadcrumbSeparator className={index === 0 ? "hidden md:block" : ""} />
                  )}
                </span>
              )
            })}
          </BreadcrumbList>
        </Breadcrumb>
        <div className="ml-auto flex items-center gap-1">
          <div className="hidden sm:block">
            <GlobalSearch />
          </div>
          <TooltipProvider>
            {/* Theme toggle */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9"
                  onClick={toggleTheme}
                >
                  {mounted && resolvedTheme === "dark" ? (
                    <Moon className="size-4" />
                  ) : (
                    <Sun className="size-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Toggle theme</p>
              </TooltipContent>
            </Tooltip>

            {/* Appearance settings */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 hidden sm:inline-flex"
                  onClick={() => setAppearanceOpen(true)}
                >
                 <PaletteIcon className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Appearance settings</p>
              </TooltipContent>
            </Tooltip>

            {/* Notifications */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative size-9"
                  onClick={() => setNotifOpen(true)}
                >
                  <Bell className="size-4" />
                  {unread > 0 && (
                    <span className="absolute top-1 right-1.5 size-2 rounded-full bg-destructive ring-2 ring-background" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Notifications{unread > 0 ? ` (${unread} unread)` : ""}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
      <NotificationPanel
        open={notifOpen}
        onOpenChange={(open) => {
          setNotifOpen(open)
          if (!open) refetchUnread()
        }}
      />
      <AppearanceDrawer
        open={appearanceOpen}
        onOpenChange={setAppearanceOpen}
      />
    </header>
  )
}
