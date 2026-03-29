"use client"

import { useEffect, useRef, useCallback, useState } from "react"
import type { VisibilityState, PaginationState } from "@tanstack/react-table"

interface UseTablePreferencesOptions {
  pageKey: string
  defaultPageSize?: number
  defaultColumnVisibility?: VisibilityState
}

interface UseTablePreferencesReturn {
  loaded: boolean
  pageSize: number
  columnVisibility: VisibilityState
  onPageSizeChange: (size: number) => void
  onColumnVisibilityChange: (visibility: VisibilityState) => void
}

/**
 * Hook that bidirectionally syncs TanStack Table pagination and column visibility
 * with the user preferences API (`/api/user-preferences`).
 *
 * - On mount it fetches the saved preference for `pageKey` and returns the stored
 *   `pageSize` and `columnVisibility`.
 * - When `onPageSizeChange` or `onColumnVisibilityChange` are called it persists
 *   the new value to the API (fire-and-forget).
 */
export function useTablePreferences({
  pageKey,
  defaultPageSize = 10,
  defaultColumnVisibility = {},
}: UseTablePreferencesOptions): UseTablePreferencesReturn {
  const [loaded, setLoaded] = useState(false)
  const [pageSize, setPageSize] = useState(defaultPageSize)
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(defaultColumnVisibility)

  // Keep a ref so save callbacks always see latest values without re-creating
  const latestRef = useRef({ pageSize, columnVisibility })
  latestRef.current = { pageSize, columnVisibility }

  // Load preferences on mount
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch("/api/user-preferences")
        if (!res.ok) return
        const prefs = await res.json()
        const pref = (prefs as any[]).find((p: any) => p.page_key === pageKey)
        if (pref && !cancelled) {
          if (pref.page_size) setPageSize(pref.page_size)
          if (pref.column_visibility && typeof pref.column_visibility === "object") {
            setColumnVisibility(pref.column_visibility)
          }
        }
      } catch {
        // silent
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }
    load()
    return () => { cancelled = true }
  }, [pageKey])

  // Persist helper (fire-and-forget)
  const persist = useCallback(
    (updates: { pageSize?: number; columnVisibility?: VisibilityState }) => {
      const body: Record<string, unknown> = { pageKey }
      if (updates.pageSize !== undefined) body.viewMode = undefined // not changing viewMode
      if (updates.pageSize !== undefined) body.pageSize = updates.pageSize
      if (updates.columnVisibility !== undefined) body.columnVisibility = updates.columnVisibility
      fetch("/api/user-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).catch(() => {})
    },
    [pageKey],
  )

  const onPageSizeChange = useCallback(
    (size: number) => {
      setPageSize(size)
      persist({ pageSize: size })
    },
    [persist],
  )

  const onColumnVisibilityChange = useCallback(
    (visibility: VisibilityState) => {
      setColumnVisibility(visibility)
      persist({ columnVisibility: visibility })
    },
    [persist],
  )

  return { loaded, pageSize, columnVisibility, onPageSizeChange, onColumnVisibilityChange }
}
