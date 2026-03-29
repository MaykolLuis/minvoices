"use client"

import * as React from "react"
import Link from "next/link"

import {
  BadgeCheck,
  Bell,
  Building2,
  Briefcase,
  ChevronsUpDown,
  LogOut,
  Logs,
  Settings,
} from "lucide-react"

import { logoutAction } from "@/app/auth/actions"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { NotificationPanel, useUnreadCount } from "@/components/notification-panel"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

type NavUserProps = {
  user: {
    name: string
    email: string
    avatar?: string
  }
  userRole?: string
}

export function NavUser({ user, userRole }: NavUserProps) {
  const { isMobile } = useSidebar()
  const [notifOpen, setNotifOpen] = React.useState(false)
  const { unread, refetch: refetchUnread } = useUnreadCount()
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback className="rounded-lg">
                  {initials || "MV"}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs">{user.email}</span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage src={user.avatar} alt={user.name} />
                  <AvatarFallback className="rounded-lg">
                    {initials || "MV"}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium">{user.name}</span>
                  <span className="truncate text-xs">{user.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link
                  href="/settings/profile"
                  className="flex w-full items-center gap-2 text-left"
                >
                  <BadgeCheck />
                  Account
                </Link>
              </DropdownMenuItem>
              {userRole === "owner" && (
                <>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/businesses"
                      className="flex w-full items-center gap-2 text-left"
                    >
                      <Briefcase />
                      My Businesses
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link
                      href="/settings/business"
                      className="flex w-full items-center gap-2 text-left"
                    >
                      <Building2 />
                      Business Profile
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem asChild>
                <Link
                  href="/logs"
                  className="flex w-full items-center gap-2 text-left"
                >
                  <Logs />
                  Logs
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setNotifOpen(true)}
              >
                <Bell />
                Notifications
                {unread > 0 && (
                  <span className="ml-auto inline-flex items-center justify-center size-5 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href="/settings/preferences"
                  className="flex w-full items-center gap-2 text-left"
                >
                  <Settings />
                  Preferences
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <form action={logoutAction}>
              <DropdownMenuItem asChild className="focus:bg-destructive/10 focus:text-destructive">
                <button
                  type="submit"
                  className="flex w-full items-center gap-2 text-left"
                >
                  <LogOut className="focus:text-destructive"/>
                  Log out
                </button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
      <NotificationPanel
        open={notifOpen}
        onOpenChange={(open) => {
          setNotifOpen(open)
          if (!open) refetchUnread()
        }}
      />
    </SidebarMenu>
  )
}
