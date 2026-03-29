"use client"

import * as React from "react"
import { createPortal } from "react-dom"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

type BackupSteps = {
  title: string
  description: string
  hint?: string
}

const DEFAULT_STEPS: BackupSteps[] = [
  {
    title: "Locate the data folder",
    description:
      "On Windows the database is stored next to the app in `data/minvoices.db`. If you installed Minvoices at `C:\\Apps\\Minvoices`, the file lives at `C:\\Apps\\Minvoices\\data\\minvoices.db`.",
    hint: "Use the File Explorer search bar to jump to the folder quickly.",
  },
  {
    title: "Make a copy while the app is closed",
    description:
      "Close Minvoices and copy the `minvoices.db` file to a safe location (e.g., external drive, cloud sync folder). This ensures the SQLite database isn’t mid-write when you back it up.",
  },
  {
    title: "Schedule regular backups",
    description:
      "Repeat the copy daily or weekly depending on how often you edit invoices. Keep multiple versions so you can roll back if needed.",
  },
  {
    title: "Optional: export invoices",
    description:
      "In addition to the database file, periodically export PDF/CSV invoices for an extra layer of redundancy.",
  },
]

type BackupDialogProps = {
  open: boolean
  onClose: () => void
  steps?: BackupSteps[]
}

export function BackupInstructionsDialog({
  open,
  onClose,
  steps = DEFAULT_STEPS,
}: BackupDialogProps) {
  if (!open || typeof document === "undefined") {
    return null
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur">
      <div className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-xl">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">Backup instructions</h2>
          <p className="text-sm text-muted-foreground">
            Keep a fresh copy of your SQLite database so hardware failures can’t wipe your records.
          </p>
        </div>

        <Separator className="my-4" />

        <ol className="space-y-4 text-sm">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-xl border bg-muted/40 p-3">
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "mt-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                    "bg-primary/10 text-primary",
                  )}
                >
                  {index + 1}
                </div>
                <div className="space-y-1">
                  <p className="font-medium">{step.title}</p>
                  <p className="text-muted-foreground">{step.description}</p>
                  {step.hint ? (
                    <p className="text-xs text-muted-foreground/80">Hint: {step.hint}</p>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex justify-end">
          <Button onClick={onClose}>Got it</Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
