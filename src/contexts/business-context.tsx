"use client"

import * as React from "react"

type Business = {
  id: string
  name: string
  segment?: string
}

type BusinessContextType = {
  activeBusiness: Business | null
  setActiveBusiness: (business: Business) => void
  isLoading: boolean
  setIsLoading: (loading: boolean) => void
}

const BusinessContext = React.createContext<BusinessContextType | undefined>(undefined)

export function BusinessProvider({ 
  children,
  initialBusiness,
}: { 
  children: React.ReactNode
  initialBusiness?: Business | null
}) {
  const [activeBusiness, setActiveBusinessState] = React.useState<Business | null>(initialBusiness ?? null)
  const [isLoading, setIsLoading] = React.useState(false)

  const setActiveBusiness = React.useCallback((business: Business) => {
    setIsLoading(true)
    // Store in localStorage for persistence
    if (typeof window !== "undefined") {
      localStorage.setItem("activeBusinessId", business.id)
    }
    setActiveBusinessState(business)
    // Small delay to show loading state, then reload page to get fresh data
    setTimeout(() => {
      window.location.reload()
    }, 500)
  }, [])

  // On mount, restore active business from localStorage
  React.useEffect(() => {
    if (typeof window !== "undefined" && !initialBusiness) {
      const storedId = localStorage.getItem("activeBusinessId")
      if (storedId && activeBusiness?.id !== storedId) {
        // Will be handled by parent component
      }
    }
  }, [initialBusiness, activeBusiness?.id])

  return (
    <BusinessContext.Provider value={{ activeBusiness, setActiveBusiness, isLoading, setIsLoading }}>
      {children}
    </BusinessContext.Provider>
  )
}

export function useBusinessContext() {
  const context = React.useContext(BusinessContext)
  if (context === undefined) {
    throw new Error("useBusinessContext must be used within a BusinessProvider")
  }
  return context
}

export function getStoredBusinessId(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("activeBusinessId")
  }
  return null
}
