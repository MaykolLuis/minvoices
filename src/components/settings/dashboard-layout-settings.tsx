"use client"

import * as React from "react"
import { Switch } from "@/components/ui/switch"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Eye, LayoutDashboard, RotateCcw, Check,
  ChevronUp, ChevronDown,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  DASHBOARD_GADGETS, DASHBOARD_SECTIONS, getGadgetsForSection, getDefaultOrder,
  type DashboardGadget, type DashboardSection,
} from "@/lib/dashboard-config"

interface SectionPrefs {
  order: string[]
  hidden: string[]
}

type AllDashboardPrefs = Record<DashboardSection, SectionPrefs>

function defaultPrefsForSection(section: DashboardSection): SectionPrefs {
  return { order: getDefaultOrder(section), hidden: [] }
}

function defaultAllPrefs(): AllDashboardPrefs {
  return {
    overview: defaultPrefsForSection("overview"),
    financial: defaultPrefsForSection("financial"),
    inventory: defaultPrefsForSection("inventory"),
  }
}

function buildRowGroups(gadgets: (DashboardGadget & { isHidden: boolean })[]) {
  const visible = gadgets.filter(g => !g.isHidden)
  const rows: { row: number; gadgets: typeof visible }[] = []
  let currentRow = 0
  let currentGadgets: typeof visible = []
  let colCount = 0

  for (const g of visible) {
    if (colCount + g.colSpan > 4 || (currentRow > 0 && g.row !== currentRow && colCount > 0)) {
      if (currentGadgets.length > 0) rows.push({ row: currentRow, gadgets: [...currentGadgets] })
      currentGadgets = [g]
      colCount = g.colSpan
      currentRow = g.row
    } else {
      currentGadgets.push(g)
      colCount += g.colSpan
      currentRow = g.row
    }
  }
  if (currentGadgets.length > 0) rows.push({ row: currentRow, gadgets: currentGadgets })
  return rows
}

export function DashboardLayoutSettings() {
  const [prefs, setPrefs] = React.useState<AllDashboardPrefs>(defaultAllPrefs())
  const [activeSection, setActiveSection] = React.useState<DashboardSection>("overview")
  const [loaded, setLoaded] = React.useState(false)
  const [saved, setSaved] = React.useState(false)

  // Load preferences
  React.useEffect(() => {
    fetch("/api/user-preferences")
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        const pref = (Array.isArray(data) ? data : []).find((p: any) => p.page_key === "dashboard_layout")
        if (pref?.column_visibility) {
          const stored = pref.column_visibility as Partial<AllDashboardPrefs> & { order?: string[]; hidden?: string[] }
          // Handle legacy format (flat order/hidden for overview only)
          if (stored.order && !stored.overview) {
            setPrefs({
              overview: { order: stored.order, hidden: stored.hidden || [] },
              financial: defaultPrefsForSection("financial"),
              inventory: defaultPrefsForSection("inventory"),
            })
          } else {
            setPrefs({
              overview: stored.overview?.order?.length ? stored.overview : defaultPrefsForSection("overview"),
              financial: stored.financial?.order?.length ? stored.financial : defaultPrefsForSection("financial"),
              inventory: stored.inventory?.order?.length ? stored.inventory : defaultPrefsForSection("inventory"),
            })
          }
        }
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [])

  const savePrefs = React.useCallback((next: AllDashboardPrefs) => {
    setPrefs(next)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
    fetch("/api/user-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageKey: "dashboard_layout", columnVisibility: next }),
    }).catch(() => {})
  }, [])

  const sectionGadgets = getGadgetsForSection(activeSection)

  // Ensure order array contains all gadget IDs (handles new gadgets added after save)
  const sectionPrefs = React.useMemo(() => {
    const raw = prefs[activeSection]
    const allIds = sectionGadgets.map(g => g.id)
    const existingOrder = raw.order.filter(id => allIds.includes(id))
    const missingIds = allIds.filter(id => !existingOrder.includes(id))
    const fullOrder = [...existingOrder, ...missingIds]
    return { ...raw, order: fullOrder }
  }, [prefs, activeSection, sectionGadgets])

  const toggleVisibility = (id: string) => {
    const hidden = sectionPrefs.hidden.includes(id)
      ? sectionPrefs.hidden.filter(h => h !== id)
      : [...sectionPrefs.hidden, id]
    savePrefs({ ...prefs, [activeSection]: { order: sectionPrefs.order, hidden } })
  }

  const moveUp = (idx: number) => {
    if (idx <= 0) return
    const order = [...sectionPrefs.order]
    const temp = order[idx - 1]
    order[idx - 1] = order[idx]
    order[idx] = temp
    savePrefs({ ...prefs, [activeSection]: { order, hidden: sectionPrefs.hidden } })
  }

  const moveDown = (idx: number) => {
    if (idx >= sectionPrefs.order.length - 1) return
    const order = [...sectionPrefs.order]
    const temp = order[idx]
    order[idx] = order[idx + 1]
    order[idx + 1] = temp
    savePrefs({ ...prefs, [activeSection]: { order, hidden: sectionPrefs.hidden } })
  }

  const resetSection = () => {
    savePrefs({ ...prefs, [activeSection]: defaultPrefsForSection(activeSection) })
  }

  const showAllSection = () => {
    savePrefs({ ...prefs, [activeSection]: { order: sectionPrefs.order, hidden: [] } })
  }

  const visibleCount = sectionPrefs.order.length - sectionPrefs.hidden.length

  if (!loaded) return null

  // Build ordered gadget list for active section
  const orderedGadgets: (DashboardGadget & { isHidden: boolean })[] = sectionPrefs.order
    .map(id => sectionGadgets.find(g => g.id === id))
    .filter((g): g is DashboardGadget => !!g)
    .map(g => ({ ...g, isHidden: sectionPrefs.hidden.includes(g.id) }))

  const rowGroups = buildRowGroups(orderedGadgets)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <LayoutDashboard className="size-3.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Dashboard Layout</h2>
            <p className="text-xs text-muted-foreground">
              Configure which cards appear on each dashboard page.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <Badge variant="secondary" className="gap-1 text-[10px]">
              <Check className="size-3" /> Saved
            </Badge>
          )}
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-muted/50 border">
        {DASHBOARD_SECTIONS.map(sec => (
          <button
            key={sec.id}
            onClick={() => setActiveSection(sec.id)}
            className={cn(
              "flex-1 rounded-md px-3 py-2 text-xs font-medium transition-all text-center",
              activeSection === sec.id
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-background/50"
            )}
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* Section info + actions */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {DASHBOARD_SECTIONS.find(s => s.id === activeSection)?.description} — {visibleCount} of {sectionGadgets.length} visible
        </p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="text-xs gap-1.5 h-7" onClick={showAllSection}>
            <Eye className="size-3" /> Show All
          </Button>
          <Button variant="outline" size="sm" className="text-xs gap-1.5 h-7" onClick={resetSection}>
            <RotateCcw className="size-3" /> Reset
          </Button>
        </div>
      </div>

      {/* Live preview */}
      <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">Layout Preview</p>
        {rowGroups.map((rg, ri) => (
          <div key={ri} className="grid grid-cols-4 gap-1">
            {rg.gadgets.map(g => {
              const Icon = g.icon
              return (
                <div
                  key={g.id}
                  className={cn(
                    "rounded-md bg-background border px-2 py-1.5 flex items-center gap-1.5 transition-all",
                    g.colSpan === 2 && "col-span-2",
                    g.colSpan === 3 && "col-span-3",
                    g.colSpan === 4 && "col-span-4",
                  )}
                >
                  <Icon className="size-2.5 text-muted-foreground shrink-0" />
                  <span className="text-[9px] text-muted-foreground truncate">{g.name}</span>
                </div>
              )
            })}
          </div>
        ))}
        {rowGroups.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">All gadgets are hidden</p>
        )}
      </div>

      {/* Gadget list */}
      <div className="space-y-1">
        {orderedGadgets.map((gadget, idx) => {
          const Icon = gadget.icon
          return (
            <div
              key={gadget.id}
              className={cn(
                "flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-all",
                gadget.isHidden ? "opacity-50 bg-muted/30" : "bg-background",
              )}
            >
              <span className="text-[10px] text-muted-foreground/50 w-4 text-center shrink-0 font-mono">{idx + 1}</span>

              <div className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-md",
                gadget.isHidden ? "bg-muted" : "bg-primary/10"
              )}>
                <Icon className={cn("size-3.5", gadget.isHidden ? "text-muted-foreground" : "text-primary")} />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{gadget.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{gadget.description}</p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  onClick={() => moveUp(idx)}
                  disabled={idx === 0}
                >
                  <ChevronUp className="size-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  onClick={() => moveDown(idx)}
                  disabled={idx === orderedGadgets.length - 1}
                >
                  <ChevronDown className="size-3.5" />
                </Button>
              </div>

              <Switch
                checked={!gadget.isHidden}
                onCheckedChange={() => toggleVisibility(gadget.id)}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
