"use client"

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react"

export interface FormatPreferences {
  dateFormat: "dmy" | "mdy" | "ymd" | "relative"
  timeFormat: "12h" | "24h"
  numberFormat: "comma" | "dot" | "space"
  firstDayOfWeek: "monday" | "sunday" | "saturday"
}

const DEFAULT_FORMAT: FormatPreferences = {
  dateFormat: "dmy",
  timeFormat: "24h",
  numberFormat: "comma",
  firstDayOfWeek: "monday",
}

const STORAGE_KEY = "format-preferences"

interface FormatContextValue {
  format: FormatPreferences
  updateFormat: (updates: Partial<FormatPreferences>) => void
  resetFormat: () => void
  formatDate: (dateString: string) => string
  formatTime: (dateString: string) => string
  formatDateTime: (dateString: string) => string
  formatNumber: (value: number, decimals?: number) => string
  formatCurrency: (amount: number, currencyCode?: string) => string
}

const FormatContext = createContext<FormatContextValue | null>(null)

function formatDateValue(dateString: string, fmt: FormatPreferences["dateFormat"]): string {
  const date = new Date(dateString)
  if (isNaN(date.getTime())) return dateString

  if (fmt === "relative") {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    if (diffDays === 0) return "Today"
    if (diffDays === 1) return "Yesterday"
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`
    return `${Math.floor(diffDays / 365)} years ago`
  }

  const day = date.getDate()
  const month = date.toLocaleDateString("en-GB", { month: "short" })
  const year = date.getFullYear()
  const dd = String(day).padStart(2, "0")
  const mm = String(date.getMonth() + 1).padStart(2, "0")

  switch (fmt) {
    case "dmy":
      return `${dd}/${mm}/${year}`
    case "mdy":
      return `${mm}/${dd}/${year}`
    case "ymd":
      return `${year}-${mm}-${dd}`
    default:
      return `${dd}/${mm}/${year}`
  }
}

function formatTimeValue(dateString: string, fmt: FormatPreferences["timeFormat"]): string {
  const date = new Date(dateString)
  if (isNaN(date.getTime())) return dateString

  if (fmt === "24h") {
    return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false })
  }
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
}

function formatNumberValue(value: number, decimals: number, fmt: FormatPreferences["numberFormat"]): string {
  const parts = value.toFixed(decimals).split(".")
  const intPart = parts[0]
  const decPart = parts[1]

  let formattedInt: string
  let separator: string
  let decimalChar: string

  switch (fmt) {
    case "dot":
      separator = "."
      decimalChar = ","
      break
    case "space":
      separator = " "
      decimalChar = ","
      break
    case "comma":
    default:
      separator = ","
      decimalChar = "."
      break
  }

  // Add thousands separator
  formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator)

  if (decPart !== undefined && decimals > 0) {
    return `${formattedInt}${decimalChar}${decPart}`
  }
  return formattedInt
}

export function FormatProvider({ children }: { children: ReactNode }) {
  const [format, setFormat] = useState<FormatPreferences>(DEFAULT_FORMAT)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        setFormat({ ...DEFAULT_FORMAT, ...parsed })
      }
    } catch {
      // ignore
    }
  }, [])

  const updateFormat = useCallback((updates: Partial<FormatPreferences>) => {
    setFormat(prev => {
      const next = { ...prev, ...updates }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const resetFormat = useCallback(() => {
    setFormat(DEFAULT_FORMAT)
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }, [])

  const formatDate = useCallback(
    (dateString: string) => formatDateValue(dateString, format.dateFormat),
    [format.dateFormat]
  )

  const formatTime = useCallback(
    (dateString: string) => formatTimeValue(dateString, format.timeFormat),
    [format.timeFormat]
  )

  const formatDateTime = useCallback(
    (dateString: string) => `${formatDateValue(dateString, format.dateFormat)} ${formatTimeValue(dateString, format.timeFormat)}`,
    [format.dateFormat, format.timeFormat]
  )

  const formatNumber = useCallback(
    (value: number, decimals = 2) => formatNumberValue(value, decimals, format.numberFormat),
    [format.numberFormat]
  )

  const formatCurrency = useCallback(
    (amount: number, currencyCode = "GBP") => {
      const symbol = { USD: "$", EUR: "€", GBP: "£" }[currencyCode] || currencyCode + " "
      return `${symbol}${formatNumberValue(amount, 2, format.numberFormat)}`
    },
    [format.numberFormat]
  )

  return (
    <FormatContext.Provider
      value={{
        format,
        updateFormat,
        resetFormat,
        formatDate,
        formatTime,
        formatDateTime,
        formatNumber,
        formatCurrency,
      }}
    >
      {children}
    </FormatContext.Provider>
  )
}

export function useFormat() {
  const ctx = useContext(FormatContext)
  if (!ctx) {
    throw new Error("useFormat must be used within a FormatProvider")
  }
  return ctx
}
