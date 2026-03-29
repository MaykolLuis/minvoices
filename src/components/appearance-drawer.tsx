"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Sun, Moon, Monitor, Palette } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const PRIMARY_COLORS = [
  { value: "zinc", label: "Zinc", color: "#18181b", darkColor: "#e4e4e7" },
  { value: "blue", label: "Blue", color: "#2563eb", darkColor: "#3b82f6" },
  { value: "green", label: "Green", color: "#16a34a", darkColor: "#22c55e" },
  { value: "violet", label: "Violet", color: "#7c3aed", darkColor: "#8b5cf6" },
  { value: "rose", label: "Rose", color: "#e11d48", darkColor: "#f43f5e" },
  { value: "orange", label: "Orange", color: "#ea580c", darkColor: "#f97316" },
]

const DENSITY_LINE_WIDTHS: Record<string, number[]> = {
  compact: [85, 65, 90],
  default: [80, 95, 70, 60],
  comfortable: [75, 90, 60, 85, 70],
}

interface AppearanceDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AppearanceDrawer({ open, onOpenChange }: AppearanceDrawerProps) {
  const { theme, setTheme } = useTheme()
  const [primaryColor, setPrimaryColor] = React.useState("zinc")
  const [density, setDensity] = React.useState("default")
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
    const savedColor = localStorage.getItem("primary-color") || "zinc"
    const savedDensity = localStorage.getItem("display-density") || "default"
    setPrimaryColor(savedColor)
    setDensity(savedDensity)
  }, [])

  const handleThemeChange = (value: string) => {
    setTheme(value)
  }

  const handlePrimaryColorChange = (value: string) => {
    setPrimaryColor(value)
    localStorage.setItem("primary-color", value)
    document.documentElement.setAttribute("data-primary", value)
  }

  const handleDensityChange = (value: string) => {
    setDensity(value)
    localStorage.setItem("display-density", value)
    document.documentElement.setAttribute("data-density", value)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-[420px] w-full p-0 flex flex-col gap-0 h-full">
        <SheetHeader className="px-6 pt-6 pb-4 shrink-0">
          <SheetTitle className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Palette className="size-4" />
            </div>
            Appearance
          </SheetTitle>
          <SheetDescription>
            Customize the look and feel of the application
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 px-6">
          <div className="space-y-6 pb-6">
            {/* Theme */}
            <div>
              <h3 className="text-sm font-medium mb-1">Theme</h3>
              <p className="text-xs text-muted-foreground mb-3">Select your preferred color theme</p>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: "light", label: "Light", icon: Sun, description: "Light background" },
                  { value: "dark", label: "Dark", icon: Moon, description: "Dark background" },
                  { value: "system", label: "System", icon: Monitor, description: "Match device" },
                ].map(t => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => handleThemeChange(t.value)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border-2 p-4 transition-colors hover:bg-accent/50",
                      mounted && theme === t.value ? "border-primary bg-primary/5" : "border-muted"
                    )}
                  >
                    <t.icon className={cn("size-5", mounted && theme === t.value ? "text-primary" : "text-muted-foreground")} />
                    <span className="text-sm font-medium">{t.label}</span>
                    <span className="text-[11px] text-muted-foreground">{t.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <Separator />

            {/* Primary Color */}
            <div>
              <h3 className="text-sm font-medium mb-1">Primary Color</h3>
              <p className="text-xs text-muted-foreground mb-3">Choose the accent color used throughout the interface</p>
              <div className="grid grid-cols-3 gap-3">
                {PRIMARY_COLORS.map(c => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => handlePrimaryColorChange(c.value)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border-2 p-3 transition-colors hover:bg-accent/50",
                      mounted && primaryColor === c.value ? "border-primary bg-primary/5" : "border-muted"
                    )}
                  >
                    <div
                      className="size-8 rounded-full border-2 border-background shadow-sm"
                      style={{ backgroundColor: c.color }}
                    />
                    <span className="text-xs font-medium">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <Separator />

            {/* Density */}
            <div>
              <h3 className="text-sm font-medium mb-1">Display Density</h3>
              <p className="text-xs text-muted-foreground mb-3">Controls the spacing and size of UI elements</p>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: "compact", label: "Compact" },
                  { value: "default", label: "Default" },
                  { value: "comfortable", label: "Comfortable" },
                ].map(d => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => handleDensityChange(d.value)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border-2 p-4 transition-colors hover:bg-accent/50",
                      mounted && density === d.value ? "border-primary bg-primary/5" : "border-muted"
                    )}
                  >
                    <div className="flex flex-col gap-1 w-full">
                      {(DENSITY_LINE_WIDTHS[d.value] || []).map((w, i) => (
                        <div
                          key={i}
                          className="h-1 rounded-full bg-muted-foreground/20"
                          style={{ width: `${w}%` }}
                        />
                      ))}
                    </div>
                    <span className="text-sm font-medium">{d.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </ScrollArea>

        <div className="border-t px-6 py-3 flex items-center justify-end shrink-0">
          <Button variant="outline" size="sm" className="text-xs h-8" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
