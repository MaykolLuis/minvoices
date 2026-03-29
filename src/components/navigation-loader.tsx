"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { PageLoader } from "@/components/ui/page-loader"

/**
 * Intercepts internal link clicks and shows a loading overlay
 * while waiting for the new page to render. Uses a delay threshold
 * to avoid flashing on fast (prefetched) navigations.
 */
export function NavigationLoader({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [isNavigating, setIsNavigating] = React.useState(false)
  const delayRef = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const pathnameRef = React.useRef(pathname)

  // When pathname changes → navigation complete → hide loader
  React.useEffect(() => {
    pathnameRef.current = pathname
    clearTimeout(delayRef.current)
    setIsNavigating(false)
  }, [pathname])

  // Listen for clicks on internal links
  React.useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement).closest("a[href]")
      if (!anchor) return

      const href = anchor.getAttribute("href")
      if (!href) return
      // Skip external links, hash links, and same-page links
      if (href.startsWith("http") || href.startsWith("#") || href.startsWith("mailto:")) return
      // Skip if modifier keys are held (new tab, etc.)
      if (e.metaKey || e.ctrlKey || e.shiftKey) return

      // Normalize: strip query/hash for comparison
      const targetPath = href.split("?")[0].split("#")[0]
      const currentPath = pathnameRef.current

      if (targetPath === currentPath) return

      // Show loader after a short delay (avoids flash for prefetched routes)
      clearTimeout(delayRef.current)
      delayRef.current = setTimeout(() => {
        setIsNavigating(true)
      }, 120)
    }

    document.addEventListener("click", handleClick, true)
    return () => document.removeEventListener("click", handleClick, true)
  }, [])

  // Safety: auto-hide after 5s in case navigation gets stuck
  React.useEffect(() => {
    if (!isNavigating) return
    const safety = setTimeout(() => setIsNavigating(false), 5000)
    return () => clearTimeout(safety)
  }, [isNavigating])

  return (
    <div className="relative flex min-h-screen w-full flex-col">
      {children}
      {isNavigating && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/60 backdrop-blur-[2px] transition-opacity animate-in fade-in duration-150">
          <PageLoader />
        </div>
      )}
    </div>
  )
}
