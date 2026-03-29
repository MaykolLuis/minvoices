"use client"

import * as React from "react"

type UserContextType = {
  refetchUser: () => void
}

const UserContext = React.createContext<UserContextType | undefined>(undefined)

export function UserProvider({ 
  children,
  refetchUser,
}: { 
  children: React.ReactNode
  refetchUser: () => void
}) {
  return (
    <UserContext.Provider value={{ refetchUser }}>
      {children}
    </UserContext.Provider>
  )
}

export function useUserContext() {
  const context = React.useContext(UserContext)
  if (context === undefined) {
    throw new Error("useUserContext must be used within a UserProvider")
  }
  return context
}
