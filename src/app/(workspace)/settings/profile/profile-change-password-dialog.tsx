"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { useFormStatus } from "react-dom"

import { Loader2, Key, Lock, Shield } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { changePasswordAction, type PasswordFormState } from "./actions"

type ChangePasswordDialogProps = {
  open: boolean
  onClose: () => void
  onSuccess: (message?: string) => void
}

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="min-w-32">
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Updating…
        </>
      ) : (
        "Save password"
      )}
    </Button>
  )
}

export function ChangePasswordDialog({
  open,
  onClose,
  onSuccess,
}: ChangePasswordDialogProps) {
  const [state, formAction] = React.useActionState<PasswordFormState, FormData>(
    changePasswordAction,
    { status: undefined, message: undefined, nonce: 0 },
  )
  const lastNonceRef = React.useRef<number>(0)
  const formRef = React.useRef<HTMLFormElement | null>(null)
  const [visiblePasswords, setVisiblePasswords] = React.useState({
    current: false,
    next: false,
    confirm: false,
  })

  React.useEffect(() => {
    if (!open) {
      formRef.current?.reset()
      lastNonceRef.current = 0
    }
  }, [open])

  React.useEffect(() => {
    if (!state.status || !state.nonce || state.nonce === lastNonceRef.current) {
      return
    }
    lastNonceRef.current = state.nonce
    if (state.status === "success") {
      formRef.current?.reset()
      onSuccess(state.message)
    }
  }, [state.status, state.message, state.nonce, onSuccess])

  if (typeof document === "undefined" || !open) {
    return null
  }

  const toggleVisibility = (field: "current" | "next" | "confirm") => {
    setVisiblePasswords((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">Change password</h2>
          <p className="text-sm text-muted-foreground">
            Enter your current password and choose a new one that&apos;s at least 8 characters.
          </p>
        </div>

        <form
          ref={formRef}
          action={formAction}
          className="mt-6 space-y-5"
        >
          <div className="space-y-2">
            <Label htmlFor="currentPassword">Current password</Label>
            <div className="relative">
              <Key className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
              <Input
                id="currentPassword"
                name="currentPassword"
                type={visiblePasswords.current ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your current password"
                className="pl-10 pr-16"
                required
              />
              <button
                type="button"
                className="absolute inset-y-0 right-3 flex items-center text-xs font-medium text-primary"
                onClick={() => toggleVisibility("current")}
              >
                {visiblePasswords.current ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="newPassword">New password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
              <Input
                id="newPassword"
                name="newPassword"
                type={visiblePasswords.next ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                placeholder="Create a strong new password"
                className="pl-10 pr-16"
                required
              />
              <button
                type="button"
                className="absolute inset-y-0 right-3 flex items-center text-xs font-medium text-primary"
                onClick={() => toggleVisibility("next")}
              >
                {visiblePasswords.next ? "Hide" : "Show"}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Use at least 8 characters. Longer passphrases are even better.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <div className="relative">
              <Shield className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type={visiblePasswords.confirm ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Confirm your new password"
                className="pl-10 pr-16"
                required
              />
              <button
                type="button"
                className="absolute inset-y-0 right-3 flex items-center text-xs font-medium text-primary"
                onClick={() => toggleVisibility("confirm")}
              >
                {visiblePasswords.confirm ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {state.status === "error" && state.message ? (
            <p className="text-sm text-destructive">{state.message}</p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <SubmitButton />
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
