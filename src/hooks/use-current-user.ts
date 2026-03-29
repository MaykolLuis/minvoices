"use client"

import { useEffect, useState, useCallback } from "react"
import { type CurrentUser } from "@/lib/auth"

export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchUser = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/me")
      if (response.ok) {
        const userData = await response.json()
        setUser(userData)
      }
    } catch (error) {
      console.error("Failed to fetch user:", error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUser()
  }, [fetchUser])

  const refetch = useCallback(() => {
    setLoading(true)
    fetchUser()
  }, [fetchUser])

  return { user, loading, refetch }
}
