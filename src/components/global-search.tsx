"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  FileText,
  Package,
  Users,
  CircleUser,
  Search,
  Loader2,
  Layers,
} from "lucide-react"

interface SearchResult {
  id: string
  type: string
  category: string
  name?: string
  invoice_number?: string
  url: string
  subtitle?: string
  status_name?: string
  status_color?: string
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  Clients: CircleUser,
  Products: Package,
  Bundles: Layers,
  Invoices: FileText,
  Users: Users,
}

export function GlobalSearch() {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = React.useState(false)
  const debounceRef = React.useRef<NodeJS.Timeout | null>(null)

  // Cmd+K / Ctrl+K shortcut
  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  // Reset on close
  React.useEffect(() => {
    if (!open) {
      setQuery("")
      setResults([])
    }
  }, [open])

  // Debounced search
  React.useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)

    if (!query || query.length < 2) {
      setResults([])
      setIsSearching(false)
      return
    }

    setIsSearching(true)
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`)
        if (res.ok) {
          const data = await res.json()
          setResults(data.results || [])
        }
      } catch (err) {
        console.error("Search failed:", err)
      } finally {
        setIsSearching(false)
      }
    }, 300)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query])

  const handleSelect = (url: string) => {
    setOpen(false)
    router.push(url)
  }

  // Group results by category
  const grouped = React.useMemo(() => {
    const map = new Map<string, SearchResult[]>()
    for (const r of results) {
      const group = map.get(r.category) || []
      group.push(r)
      map.set(r.category, group)
    }
    return map
  }, [results])

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 h-9 w-full max-w-sm rounded-md border border-input bg-background px-3 text-sm text-muted-foreground hover:bg-accent/50 transition-colors"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Search...</span>
        <kbd className="pointer-events-none hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground sm:flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search clients, products, invoices, users..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {isSearching ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : query.length < 2 ? (
            <CommandEmpty>Type at least 2 characters to search...</CommandEmpty>
          ) : results.length === 0 ? (
            <CommandEmpty>No results found for "{query}"</CommandEmpty>
          ) : (
            Array.from(grouped.entries()).map(([category, items], idx) => {
              const Icon = CATEGORY_ICONS[category] || FileText
              return (
                <React.Fragment key={category}>
                  {idx > 0 && <CommandSeparator />}
                  <CommandGroup heading={category}>
                    {items.map((item) => (
                      <CommandItem
                        key={`${item.type}-${item.id}`}
                        value={`${item.name || item.invoice_number || ""} ${item.subtitle || ""}`}
                        onSelect={() => handleSelect(item.url)}
                        className="flex items-center gap-3 cursor-pointer"
                      >
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">
                            {item.name || item.invoice_number || item.id.slice(0, 8)}
                          </p>
                          {item.subtitle && (
                            <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                          )}
                        </div>
                        {item.status_name && (
                          <span
                            className="text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                            style={{
                              backgroundColor: `${item.status_color}20`,
                              color: item.status_color,
                            }}
                          >
                            {item.status_name}
                          </span>
                        )}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </React.Fragment>
              )
            })
          )}
        </CommandList>
      </CommandDialog>
    </>
  )
}
