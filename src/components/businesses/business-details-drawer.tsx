"use client"

import * as React from "react"
import {
  Building2,
  Users,
  FileText,
  Mail,
  Phone,
  Globe,
  MapPin,
  Hash,
  CreditCard,
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  XIcon,
  ListFilterIcon,
  Info,
  Eye,
  ExternalLink,
} from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { BusinessOverviewStats, type BusinessStats } from "@/components/businesses/business-overview-stats"
import { UserInspectDrawer } from "@/components/businesses/user-inspect-drawer"

interface Business {
  id: string
  name: string
  logo_path: string | null
  email: string | null
  phone: string | null
  created_at: string
  user_count: number
  client_count: number
  product_count: number
  invoice_count: number
  last_action: string | null
  last_action_at: string | null
  last_action_user: string | null
  user_role: string
}

interface BusinessDetails {
  id: string
  name: string
  logo_path: string | null
  email: string | null
  phone: string | null
  website: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  identification_number: string | null
  bank_account: string | null
  currency_code: string | null
  created_at: string
}


interface TeamMember {
  id: string
  name: string
  email: string
  role: string
  job_title?: string | null
  profile_image?: string | null
  thumbnail_path?: string | null
}

interface AuditLog {
  id: string
  action: string
  details: string
  created_at: string
  user_name: string
}

interface BusinessDetailsDrawerProps {
  business: Business | null
  open: boolean
  onOpenChange: (open: boolean) => void
  activeTab?: "details" | "users" | "logs"
}

const PAGE_SIZE = 10

const formatDateTime = (dateString: string) => {
  const date = new Date(dateString)
  return {
    date: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
    time: date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
  }
}

const formatAction = (action: string) => {
  return action.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

export function BusinessDetailsDrawer({
  business,
  open,
  onOpenChange,
  activeTab = "details",
}: BusinessDetailsDrawerProps) {
  const [tab, setTab] = React.useState(activeTab)
  const [details, setDetails] = React.useState<BusinessDetails | null>(null)
  const [stats, setStats] = React.useState<BusinessStats | null>(null)
  const [team, setTeam] = React.useState<TeamMember[]>([])
  const [logs, setLogs] = React.useState<AuditLog[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  
  // Team filters
  const [teamSearch, setTeamSearch] = React.useState("")
  const [teamRoleFilter, setTeamRoleFilter] = React.useState("all")
  const [teamPage, setTeamPage] = React.useState(1)
  
  // Logs filters
  const [logsSearch, setLogsSearch] = React.useState("")
  const [logsPage, setLogsPage] = React.useState(1)
  
  // User inspect
  const [inspectUser, setInspectUser] = React.useState<{ id: string; name: string; email: string; role: string; job_title?: string | null; profile_image?: string | null; thumbnail_path?: string | null } | null>(null)
  const [inspectOpen, setInspectOpen] = React.useState(false)

  React.useEffect(() => {
    setTab(activeTab)
  }, [activeTab])

  React.useEffect(() => {
    if (open && business) {
      setIsLoading(true)
      setTeamSearch("")
      setTeamRoleFilter("all")
      setTeamPage(1)
      setLogsSearch("")
      setLogsPage(1)
      
      Promise.all([
        fetch(`/api/businesses/${business.id}`).then(res => res.json()),
        fetch(`/api/businesses/${business.id}/users`).then(res => res.json()),
        fetch(`/api/businesses/${business.id}/logs`).then(res => res.json()),
      ])
        .then(([detailsData, teamData, logsData]) => {
          setDetails(detailsData.business || detailsData)
          
          // Transform stats to match BusinessOverviewStats expected format
          const originalStats = detailsData.stats
          if (originalStats) {
            // Ensure all values are numbers - API returns { total, lastAdded } for each category
            const transformedStats: BusinessStats = {
              users: {
                total: Number(originalStats.users?.total || 0),
                lastAdded: originalStats.users?.lastAdded || null
              },
              invoices: {
                total: Number(originalStats.invoices?.total || 0),
                lastAdded: originalStats.invoices?.lastAdded || null
              },
              clients: {
                total: Number(originalStats.clients?.total || 0),
                lastAdded: originalStats.clients?.lastAdded || null
              },
              products: {
                total: Number(originalStats.products?.total || 0),
                lastAdded: originalStats.products?.lastAdded || null
              }
            }
            setStats(transformedStats)
          } else {
            setStats(null)
          }
          
          setTeam(teamData.users || [])
          setLogs(logsData.logs || [])
        })
        .catch(console.error)
        .finally(() => setIsLoading(false))
    }
  }, [open, business])

  // Filtered team
  const filteredTeam = React.useMemo(() => {
    let filtered = team
    if (teamRoleFilter !== "all") {
      filtered = filtered.filter(m => m.role === teamRoleFilter)
    }
    if (teamSearch.trim()) {
      const q = teamSearch.toLowerCase()
      filtered = filtered.filter(m => 
        m.name.toLowerCase().includes(q) || 
        m.email.toLowerCase().includes(q)
      )
    }
    return filtered
  }, [team, teamSearch, teamRoleFilter])

  const teamTotalPages = Math.ceil(filteredTeam.length / PAGE_SIZE)
  const paginatedTeam = filteredTeam.slice((teamPage - 1) * PAGE_SIZE, teamPage * PAGE_SIZE)

  // Filtered logs
  const filteredLogs = React.useMemo(() => {
    if (!logsSearch.trim()) return logs
    const q = logsSearch.toLowerCase()
    return logs.filter(log => 
      formatAction(log.action).toLowerCase().includes(q) ||
      (log.details || "").toLowerCase().includes(q) ||
      log.user_name.toLowerCase().includes(q)
    )
  }, [logs, logsSearch])

  const logsTotalPages = Math.ceil(filteredLogs.length / PAGE_SIZE)
  const paginatedLogs = filteredLogs.slice((logsPage - 1) * PAGE_SIZE, logsPage * PAGE_SIZE)

  // Reset pages on filter change
  React.useEffect(() => { setTeamPage(1) }, [teamSearch, teamRoleFilter])
  React.useEffect(() => { setLogsPage(1) }, [logsSearch])

  if (!business) return null

  const fullAddress = details ? [details.address_line, details.city, details.state, details.postal_code, details.country].filter(Boolean).join(", ") : ""

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-lg w-full p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-4">
            <div className="flex size-14 items-center justify-center rounded-xl border bg-muted overflow-hidden">
              {business.logo_path ? (
                <img src={business.logo_path} alt="" className="size-full object-cover" />
              ) : (
                <Building2 className="size-7 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <SheetTitle className="text-lg font-semibold truncate">{business.name}</SheetTitle>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                  #{business.id.slice(0, 8)}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="outline" className="text-xs capitalize">
                  {business.user_role}
                </Badge>
                <span className="text-xs text-muted-foreground">•</span>
                <span className="text-xs text-muted-foreground">{business.user_count} members</span>
              </div>
            </div>
          </div>
        </SheetHeader>

        {/* Tabs */}
        <div className="px-6 pt-3 pb-3 border-b">
          <div className="flex gap-1 bg-muted/50 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setTab("details")}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 text-xs font-medium py-1.5 rounded-md transition-all",
                tab === "details"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Info className="size-3.5" />
              Details
            </button>
            <button
              type="button"
              onClick={() => setTab("users")}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 text-xs font-medium py-1.5 rounded-md transition-all",
                tab === "users"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Users className="size-3.5" />
              Users
              {team.length > 0 && (
                <span className="ml-0.5 inline-flex items-center justify-center size-4 rounded-full bg-primary text-primary-foreground text-[9px] font-bold">
                  {team.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("logs")}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 text-xs font-medium py-1.5 rounded-md transition-all",
                tab === "logs"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileText className="size-3.5" />
              Logs
              {logs.length > 0 && (
                <span className="ml-0.5 inline-flex items-center justify-center size-4 rounded-full bg-primary text-primary-foreground text-[9px] font-bold">
                  {logs.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          ) : (
            <>
              {/* Details Tab */}
              {tab === "details" && details && (
                <div className="p-6 space-y-6">
                  {/* Overview Stats */}
                  {stats && <BusinessOverviewStats stats={stats} />}

                  {stats && <Separator />}

                  <section className="space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Contact Information</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Mail className="h-3 w-3" />
                          Email
                        </span>
                        <p className="text-sm font-medium">{details.email || "—"}</p>
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Phone className="h-3 w-3" />
                          Phone
                        </span>
                        <p className="text-sm font-medium">{details.phone || "—"}</p>
                      </div>
                    </div>
                    {details.website && (
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Globe className="h-3 w-3" />
                          Website
                        </span>
                        <a href={details.website} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline">
                          {details.website}
                        </a>
                      </div>
                    )}
                  </section>

                  <Separator />

                  <section className="space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Address</h3>
                    <div className="space-y-1.5">
                      <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <MapPin className="h-3 w-3" />
                        Location
                      </span>
                      <p className="text-sm font-medium">{fullAddress || "—"}</p>
                    </div>
                  </section>

                  <Separator />

                  <section className="space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Business Information</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Hash className="h-3 w-3" />
                          Tax ID / IČO
                        </span>
                        <p className="text-sm font-medium font-mono">{details.identification_number || "—"}</p>
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <CreditCard className="h-3 w-3" />
                          Bank Account
                        </span>
                        <p className="text-sm font-medium font-mono">{details.bank_account || "—"}</p>
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <CreditCard className="h-3 w-3" />
                          Currency
                        </span>
                        <p className="text-sm font-medium">{details.currency_code || "—"}</p>
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Calendar className="h-3 w-3" />
                          Created
                        </span>
                        <p className="text-sm font-medium">{formatDate(details.created_at)}</p>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {/* Users Tab */}
              {tab === "users" && (
                <div className="flex flex-col h-full">
                  {/* Search and filter */}
                  <div className="px-6 py-3 border-b space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative flex-1 min-w-[180px]">
                        <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
                        <Input
                          value={teamSearch}
                          onChange={(e) => setTeamSearch(e.target.value)}
                          placeholder="Search by name or email..."
                          className={cn("ps-9", teamSearch && "pe-9")}
                        />
                        {teamSearch && (
                          <button
                            className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center text-muted-foreground/80 hover:text-foreground"
                            onClick={() => setTeamSearch("")}
                            type="button"
                          >
                            <XIcon size={16} />
                          </button>
                        )}
                      </div>
                      <Select value={teamRoleFilter} onValueChange={setTeamRoleFilter}>
                        <SelectTrigger className="w-[140px]">
                          <SelectValue placeholder="All roles" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All roles</SelectItem>
                          <SelectItem value="owner">Owner</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="employee">Employee</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6">
                    {paginatedTeam.length > 0 ? (
                      <div className="space-y-3">
                        {paginatedTeam.map((member) => (
                          <div key={member.id} className="flex items-center gap-4 p-4 rounded-xl border bg-card hover:bg-muted/50 transition-colors">
                            <Avatar className="size-10">
                              {(member.thumbnail_path || member.profile_image) && (
                                <AvatarImage src={member.thumbnail_path || member.profile_image!} alt={member.name} />
                              )}
                              <AvatarFallback>
                                {member.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{member.name}</p>
                              <p className="text-xs text-muted-foreground truncate">{member.email}</p>
                              {member.job_title && (
                                <p className="text-xs text-muted-foreground">{member.job_title}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge variant="secondary" className="capitalize text-xs">
                                {member.role}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8"
                                onClick={() => {
                                  setInspectUser(member)
                                  setInspectOpen(true)
                                }}
                                title="Inspect user"
                              >
                                <Eye className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
                        <Users className="size-12 text-muted-foreground mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground">
                          {teamSearch ? "No members match your search" : "No team members found"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Logs Tab */}
              {tab === "logs" && (
                <div className="flex flex-col h-full">
                  {/* Search */}
                  <div className="px-6 py-3 border-b">
                    <div className="relative">
                      <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
                      <Input
                        value={logsSearch}
                        onChange={(e) => setLogsSearch(e.target.value)}
                        placeholder="Search by action, details, or user..."
                        className={cn("ps-9", logsSearch && "pe-9")}
                      />
                      {logsSearch && (
                        <button
                          className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center text-muted-foreground/80 hover:text-foreground"
                          onClick={() => setLogsSearch("")}
                          type="button"
                        >
                          <XIcon size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6">
                    {paginatedLogs.length > 0 ? (
                      <div className="space-y-3">
                        {paginatedLogs.map((log) => {
                          const { date, time } = formatDateTime(log.created_at)
                          return (
                            <div key={log.id} className="flex items-start gap-4 p-4 rounded-xl border bg-card hover:bg-muted/50 transition-colors">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <p className="font-medium text-sm">{formatAction(log.action)}</p>
                                  <time className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {date} {time}
                                  </time>
                                </div>
                                {log.details && (
                                  <p className="text-xs text-muted-foreground leading-relaxed">{log.details}</p>
                                )}
                                <p className="text-xs text-muted-foreground mt-1">by {log.user_name}</p>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
                        <Clock className="size-12 text-muted-foreground mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground">
                          {logsSearch ? "No logs match your search" : "No activity logs found"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer with pagination */}
        <div className="border-t p-4 flex items-center justify-between">
          {tab === "users" && filteredTeam.length > 0 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{(teamPage - 1) * PAGE_SIZE + 1}-{Math.min(teamPage * PAGE_SIZE, filteredTeam.length)} of {filteredTeam.length}</span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={teamPage === 1} onClick={() => setTeamPage(p => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={teamPage >= teamTotalPages} onClick={() => setTeamPage(p => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          {tab === "logs" && filteredLogs.length > 0 && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{(logsPage - 1) * PAGE_SIZE + 1}-{Math.min(logsPage * PAGE_SIZE, filteredLogs.length)} of {filteredLogs.length}</span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={logsPage === 1} onClick={() => setLogsPage(p => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={logsPage >= logsTotalPages} onClick={() => setLogsPage(p => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
          {tab === "details" && <div />}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>

      <UserInspectDrawer
        user={inspectUser}
        open={inspectOpen}
        onOpenChange={setInspectOpen}
      />
    </Sheet>
  )
}
