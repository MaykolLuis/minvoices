"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { 
  ChevronLeftIcon, 
  ChevronRightIcon, 
  Clock, 
  FileText, 
  SearchIcon,
  XIcon,
  CheckIcon,
  ChevronDownIcon,
  ListFilterIcon
} from "lucide-react"

interface UserLogsDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: {
    id: string
    name: string
  } | null
}

const PAGE_SIZE = 10

// ActionSelect component (inline for consistency with logs page)
function ActionSelect({ 
  options, 
  value, 
  onValueChange, 
  placeholder = "All actions",
  searchPlaceholder = "Search actions...",
  emptyMessage = "No action found.",
  className 
}: { 
  options: { value: string; label: string }[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  className?: string
}) {
  const [open, setOpen] = React.useState(false)

  const selectedOption = options.find((option) => option.value === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-[180px] justify-between font-normal",
            !value && "text-muted-foreground",
            className
          )}
        >
          <span className="truncate">
            {selectedOption?.label || placeholder}
          </span>
          <ChevronDownIcon
            className="ml-2 h-4 w-4 shrink-0 opacity-50"
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-[220px] p-0" 
        align="start"
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  onSelect={(currentValue: string) => {
                    onValueChange(currentValue === value ? "all" : currentValue)
                    setOpen(false)
                  }}
                  keywords={[option.label]}
                >
                  {option.label}
                  {value === option.value && (
                    <CheckIcon className="ml-auto h-4 w-4" />
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export function UserLogsDrawer({ open, onOpenChange, user }: UserLogsDrawerProps) {
  const [logs, setLogs] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [actionFilter, setActionFilter] = React.useState<string>("all")
  const [currentPage, setCurrentPage] = React.useState(1)

  React.useEffect(() => {
    if (user && open) {
      fetchLogs(user.id)
      setSearchQuery("")
      setActionFilter("all")
      setCurrentPage(1)
    }
  }, [user, open])

  const fetchLogs = async (userId: string) => {
    setLoading(true)
    try {
      const response = await fetch(`/api/users/${userId}/recent-logs?limit=200`)
      if (response.ok) {
        const data = await response.json()
        setLogs(data)
      }
    } catch (error) {
      console.error("Failed to fetch logs:", error)
    } finally {
      setLoading(false)
    }
  }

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

  // Get unique actions for filter dropdown
  const uniqueActions = React.useMemo(() => {
    const actions = [{ value: "all", label: "All actions" }, ...[...new Set(logs.map((log) => log.action))].sort().map(action => ({
      value: action,
      label: formatAction(action)
    }))]
    return actions
  }, [logs])

  // Filter logs based on search query and action filter
  const filteredLogs = React.useMemo(() => {
    let filtered = logs

    // Apply action filter
    if (actionFilter !== "all") {
      filtered = filtered.filter((log) => log.action === actionFilter)
    }

    // Apply search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter((log) => {
        const action = formatAction(log.action).toLowerCase()
        const details = (log.details || "").toLowerCase()
        return action.includes(query) || details.includes(query)
      })
    }

    return filtered
  }, [logs, searchQuery, actionFilter])

  // Paginate filtered logs
  const totalPages = Math.ceil(filteredLogs.length / PAGE_SIZE)
  const paginatedLogs = React.useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredLogs.slice(start, start + PAGE_SIZE)
  }, [filteredLogs, currentPage])

  // Reset to page 1 when search or filter changes
  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, actionFilter])

  if (!user) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <FileText className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <SheetTitle className="text-lg font-semibold">Activity Logs</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                {user.name}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Search and filter bar */}
        <div className="px-6 py-3 border-b">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by action or details..."
                className={cn(
                  "peer min-w-60 ps-9",
                  Boolean(searchQuery) && "pe-9",
                )}
              />
              {Boolean(searchQuery) && (
                <button
                  aria-label="Clear filter"
                  className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => setSearchQuery("")}
                  type="button"
                >
                  <XIcon aria-hidden="true" size={16} />
                </button>
              )}
            </div>
            
            {/* Action filter */}
            <ActionSelect
              options={uniqueActions}
              value={actionFilter}
              onValueChange={setActionFilter}
              placeholder="All actions"
              searchPlaceholder="Search actions..."
            />
          </div>
          
          {/* Clear filters button */}
          {(actionFilter !== "all" || searchQuery) && (
            <div className="pt-3 border-t">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setActionFilter("all")
                  setSearchQuery("")
                }}
              >
                <XIcon className="mr-1 h-4 w-4" />
                Clear filters
              </Button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="p-6">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : paginatedLogs.length > 0 ? (
              <div className="space-y-3">
                {paginatedLogs.map((log) => {
                  const { date, time } = formatDateTime(log.created_at)
                  return (
                    <div
                      key={log.id}
                      className="flex items-start gap-4 p-4 rounded-xl border bg-card hover:bg-muted/50 transition-colors"
                    >
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <p className="font-medium text-sm">
                            {formatAction(log.action)}
                          </p>
                          <time className="text-xs text-muted-foreground whitespace-nowrap">
                            {date} {time}
                          </time>
                        </div>
                        {log.details ? (
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {log.details}
                          </p>
                        ) : null}
                        {log.ip_address && (
                          <p className="text-xs text-muted-foreground">IP: {log.ip_address}</p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
                <Clock className="size-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {searchQuery ? "No logs match your search" : "No activity logs found"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {searchQuery ? "Try adjusting your search terms" : "User actions will appear here once they perform activities"}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="border-t p-4 flex items-center justify-between">
          {/* Pagination */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {filteredLogs.length > 0 && (
              <>
                <span>
                  {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, filteredLogs.length)} of {filteredLogs.length}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeftIcon className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRightIcon className="h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
          </div>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
