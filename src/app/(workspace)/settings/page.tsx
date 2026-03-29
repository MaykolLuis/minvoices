"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { 
  User, 
  Building2, 
  ScrollText, 
  Shield, 
  Settings,
  Sparkles,
  SlidersHorizontal,
  ChevronRight,
  ExternalLink,
  Bell,
} from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { cn } from "@/lib/utils"

// ── Sidebar navigation items ──

interface NavItem {
  id: string
  label: string
  icon: React.ElementType
  href?: string
  disabled?: boolean
  badge?: string
  external?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Account",
    items: [
      { id: "profile", label: "Personal Profile", icon: User, href: "/settings/profile" },
      { id: "security", label: "Security", icon: Shield, disabled: true, badge: "Soon" },
    ],
  },
  {
    label: "Workspace",
    items: [
      { id: "business", label: "Business Profile", icon: Building2, href: "/settings/business" },
      { id: "audit-logs", label: "Audit Logs", icon: ScrollText, href: "/logs" },
    ],
  },
  {
    label: "Preferences",
    items: [
      { id: "preferences", label: "Preferences", icon: SlidersHorizontal, href: "/settings/preferences" },
      { id: "notifications", label: "Notification Management", icon: Bell, href: "/settings/notifications" },
    ],
  },
]

// ── Descriptions for the welcome panel ──

const SECTION_DESCRIPTIONS: Record<string, { title: string; description: string; icon: React.ElementType }> = {
  profile: { title: "Personal Profile", description: "Manage your personal information, name, email, and avatar.", icon: User },
  security: { title: "Security", description: "Password, two-factor authentication, and login activity.", icon: Shield },
  business: { title: "Business Profile", description: "Company details, branding, logo, and financial settings.", icon: Building2 },
  "audit-logs": { title: "Audit Logs", description: "Track all account activity, security events, and user actions.", icon: ScrollText },
  preferences: { title: "Preferences", description: "Default views, pagination, column visibility, appearance, and notification settings.", icon: SlidersHorizontal },
  notifications: { title: "Notification Management", description: "View, search, filter, and manage all your notifications.", icon: Bell },
}

export default function SettingsPage() {
  const router = useRouter()
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)

  const handleItemClick = (item: NavItem) => {
    if (item.disabled || !item.href) return
    router.push(item.href)
  }

  const activeDesc = hoveredItem ? SECTION_DESCRIPTIONS[hoveredItem] : null

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Settings" },
        ]}
      />
      
      <section className="flex-1 flex">
        {/* Sidebar */}
        <aside className="w-60 shrink-0 border-r bg-muted/30 p-4 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map(group => (
            <div key={group.label}>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70 px-2 mb-1.5">
                {group.label}
              </p>
              <nav className="space-y-0.5">
                {group.items.map(item => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.disabled}
                      onClick={() => handleItemClick(item)}
                      onMouseEnter={() => setHoveredItem(item.id)}
                      onMouseLeave={() => setHoveredItem(null)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors text-left",
                        "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                        item.disabled && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className="truncate flex-1">{item.label}</span>
                      {item.badge && (
                        <span className="ml-auto inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                          <Sparkles className="size-2" />
                          {item.badge}
                        </span>
                      )}
                      {!item.disabled && !item.badge && (
                        <ChevronRight className="size-3.5 text-muted-foreground/40 shrink-0" />
                      )}
                    </button>
                  )
                })}
              </nav>
            </div>
          ))}
        </aside>

        {/* Content area */}
        <div className="flex-1 p-8">
          {activeDesc ? (
            <div className="max-w-lg">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <activeDesc.icon className="size-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{activeDesc.title}</h2>
                  <p className="text-sm text-muted-foreground">{activeDesc.description}</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">Click to navigate to this section.</p>
            </div>
          ) : (
            <div className="max-w-xl">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary">
                  <Settings className="size-5" />
                </div>
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
                  <p className="text-sm text-muted-foreground">
                    Manage your account, workspace, and preferences
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {NAV_GROUPS.flatMap(g => g.items).filter(i => !i.disabled && i.href).map(item => {
                  const desc = SECTION_DESCRIPTIONS[item.id]
                  if (!desc) return null
                  const Icon = desc.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className="w-full flex items-center gap-4 rounded-lg border p-4 text-left transition-colors hover:bg-accent/50 group"
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="size-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{desc.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{desc.description}</p>
                      </div>
                      <ExternalLink className="size-4 text-muted-foreground/40 shrink-0 group-hover:text-foreground/60 transition-colors" />
                    </button>
                  )
                })}
              </div>

              <div className="mt-8 rounded-lg border bg-muted/30 p-4 flex items-start gap-3">
                <Sparkles className="size-4 text-primary shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Use the sidebar to quickly navigate between settings sections. Each section opens on its dedicated page.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
