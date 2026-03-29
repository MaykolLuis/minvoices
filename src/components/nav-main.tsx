"use client"

import { AlertTriangle, ChevronRight, Clock, type LucideIcon, Wallet } from "lucide-react"
import { usePathname, useSearchParams } from "next/navigation"
import Link from "next/link"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar"

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon?: LucideIcon
    isActive?: boolean
    items?: {
      title: string
      url: string
      color?: string
      icon?: string
      badge?: number
      separator?: boolean
    }[]
  }[]
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { state } = useSidebar()
  const isCollapsed = state === "collapsed"
  
  // Build full URL with search params for comparison
  const currentFullUrl = pathname + (searchParams.toString() ? `?${searchParams.toString()}` : "")

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Platform</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          const isParentActive = pathname?.startsWith(item.url) || 
            item.items?.some(subItem => currentFullUrl === subItem.url || pathname === subItem.url) ||
            item.isActive

          // In collapsed mode, use dropdown menu
          if (isCollapsed) {
            return (
              <SidebarMenuItem key={item.title}>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <SidebarMenuButton 
                      tooltip={item.title} 
                      isActive={isParentActive}
                    >
                      {item.icon && <item.icon />}
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent 
                    side="right" 
                    align="start"
                    className="min-w-[180px]"
                  >
                    <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {item.items?.map((subItem, idx) => {
                      if (subItem.separator) {
                        return <DropdownMenuSeparator key={`sep-${idx}`} />
                      }
                      const isSubActive = currentFullUrl === subItem.url || pathname === subItem.url
                      const SmartIcon = subItem.icon === "overdue" ? AlertTriangle : subItem.icon === "due_soon" ? Clock : subItem.icon === "unpaid" ? Wallet : null
                      return (
                        <DropdownMenuItem key={subItem.url && subItem.url !== '#' ? subItem.url : `item-${idx}`} asChild>
                          <Link 
                            href={subItem.url}
                            className={isSubActive ? "bg-accent font-medium" : ""}
                          >
                            {SmartIcon && <SmartIcon className="size-3.5 shrink-0 text-muted-foreground" />}
                            {subItem.color && (
                              <span
                                className="size-2 rounded-full shrink-0"
                                style={{ backgroundColor: subItem.color }}
                              />
                            )}
                            <span className="flex-1">{subItem.title}</span>
                            {subItem.badge != null && subItem.badge > 0 && (
                              <span className="ml-auto text-[0.625rem] font-medium text-muted-foreground">{subItem.badge}</span>
                            )}
                          </Link>
                        </DropdownMenuItem>
                      )
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            )
          }

          // In expanded mode, use collapsible
          return (
            <Collapsible
              key={item.title}
              asChild
              defaultOpen={isParentActive}
              className="group/collapsible"
            >
              <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuButton tooltip={item.title} isActive={isParentActive}>
                    {item.icon && <item.icon />}
                    <span>{item.title}</span>
                    <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                  </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.items?.map((subItem, idx) => {
                      if (subItem.separator) {
                        return (
                          <li key={`sep-${idx}`} className="px-2 py-1">
                            <Separator />
                          </li>
                        )
                      }
                      const isSubActive = currentFullUrl === subItem.url || pathname === subItem.url
                      const SmartIcon = subItem.icon === "overdue" ? AlertTriangle : subItem.icon === "due_soon" ? Clock : subItem.icon === "unpaid" ? Wallet : null
                      return (
                        <SidebarMenuSubItem key={subItem.url && subItem.url !== '#' ? subItem.url : `item-${idx}`}>
                          <SidebarMenuSubButton asChild isActive={isSubActive}>
                            <Link href={subItem.url}>
                              {SmartIcon && <SmartIcon className="size-3.5 shrink-0 text-muted-foreground" />}
                              {subItem.color && (
                                <span
                                  className="size-2 rounded-full shrink-0"
                                  style={{ backgroundColor: subItem.color }}
                                />
                              )}
                              <span className="flex-1">{subItem.title}</span>
                              {subItem.badge != null && subItem.badge > 0 && (
                                <span className="ml-auto text-[0.625rem] font-medium text-muted-foreground">{subItem.badge}</span>
                              )}
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      )
                    })}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
