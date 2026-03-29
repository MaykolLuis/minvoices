"use client"

import * as React from "react"
import { Trash2 } from "lucide-react"

import { deleteLogAction } from "@/app/(workspace)/logs/actions"
import { Button } from "@/components/ui/button"

type DeleteLogButtonProps = {
  logId: string
}

export function DeleteLogButton({ logId }: DeleteLogButtonProps) {
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [isPending, startTransition] = React.useTransition()

  const handleDelete = () => {
    startTransition(async () => {
      const formData = new FormData()
      formData.append("logId", logId)
      await deleteLogAction(formData)
      setDialogOpen(false)
    })
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive"
        onClick={() => setDialogOpen(true)}
        aria-haspopup="dialog"
      >
        Delete
      </Button>

      {dialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4">
          <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full text-destructive">
                <Trash2 className="size-5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Delete audit log?</h3>
                <p className="text-sm text-muted-foreground">
                  Removing logs erases audit history permanently. In the future you won’t be able to
                  review who performed this action at this time.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={isPending}
                className="min-w-[110px]"
              >
                {isPending ? "Deleting…" : "Delete log"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
