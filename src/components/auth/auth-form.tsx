"use client"

import * as React from "react"
import { useFormStatus } from "react-dom"

import {
  type AuthActionState,
  loginAction,
  signupAction,
} from "@/app/auth/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AccountSuspended } from "@/components/account-suspended"

type Mode = "login" | "signup"

const modeLabels: Record<Mode, string> = {
  login: "Sign in",
  signup: "Create account",
}

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <Button
      type="submit"
      className="w-full"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? `${label}…` : label}
    </Button>
  )
}

export function AuthFormCard({ allowSignup = true }: { allowSignup?: boolean }) {
  const [mode, setMode] = React.useState<Mode>(allowSignup ? "signup" : "login")
  const [suspendedDialogOpen, setSuspendedDialogOpen] = React.useState(false)
  const [suspendedInfo, setSuspendedInfo] = React.useState<{ suspendedBy: string | null; suspendedAt: string | null } | null>(null)
  const initialAuthState = React.useMemo<AuthActionState>(
    () => ({ error: undefined }),
    [],
  )
  const inputStyles =
    "bg-white text-slate-900 placeholder:text-slate-500 border border-slate-200 shadow-inner focus-visible:ring-2 focus-visible:ring-slate-500/40 focus-visible:border-slate-400"
  const [loginState, loginFormAction] = React.useActionState(
    loginAction,
    initialAuthState,
  )
  const [signupState, signupFormAction] = React.useActionState(
    signupAction,
    initialAuthState,
  )

  const activeState = mode === "login" ? loginState : signupState
  const action = mode === "login" ? loginFormAction : signupFormAction

  // Debug: Log which mode and action is being used
  React.useEffect(() => {
    console.log('🔍 AuthForm: Current mode:', mode)
    console.log('🔍 AuthForm: allowSignup:', allowSignup)
  }, [mode, allowSignup])

  // Show suspended dialog when login returns suspended error
  React.useEffect(() => {
    if (loginState.suspended) {
      setSuspendedInfo(loginState.suspended)
      setSuspendedDialogOpen(true)
    }
  }, [loginState.suspended])

  return (
    <div className="w-full max-w-md space-y-8">
      <div className="space-y-3 text-center">
        <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Local workspace
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold">
            {allowSignup && mode === "signup" ? "Create your first workspace" : "Welcome back"}
          </h1>
          <p className="text-muted-foreground">
            {allowSignup && mode === "signup"
              ? "The first account becomes the admin for your Minvoices install."
              : allowSignup
              ? "Sign in to manage invoices and businesses on this device."
              : "Sign in to manage invoices and businesses on this device. Contact your administrator for new account creation."}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border bg-card/90 p-6 shadow-lg shadow-black/5">
        {allowSignup && (
          <div className="mb-6 flex gap-2 rounded-full bg-muted p-1">
            {(["login", "signup"] as Mode[]).map((value) => {
              const isActive = value === mode
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  className={`flex-1 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-background text-foreground shadow"
                      : "text-muted-foreground"
                  }`}
                  aria-pressed={isActive}
                >
                  {modeLabels[value]}
                </button>
              )
            })}
          </div>
        )}

        <form action={action} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-2">
              <Label
                htmlFor="name"
                className="text-foreground text-sm font-semibold"
              >
                Full name
              </Label>
              <Input
                id="name"
                name="name"
                className={inputStyles}
                placeholder="Jane Doe"
                autoComplete="name"
                required
              />
            </div>
          )}

          <div className="space-y-2">
            <Label
              htmlFor="email"
              className="text-foreground text-sm font-semibold"
            >
              Email address
            </Label>
            <Input
              id="email"
              name="email"
              className={inputStyles}
              type="email"
              inputMode="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="password"
              className="text-foreground text-sm font-semibold"
            >
              Password
            </Label>
            <Input
              id="password"
              name="password"
              className={inputStyles}
              type="password"
              placeholder="Enter a secure password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={8}
              required
            />
          </div>

          {activeState.error ? (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {activeState.error}
            </p>
          ) : (
            <p className="text-muted-foreground text-xs">
              Passwords are stored locally using secure hashing. No internet
              connection is required.
            </p>
          )}

          <SubmitButton label={modeLabels[mode]} />
        </form>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Need to switch businesses later? Add more organizations inside Settings &gt;
        Business. Each business keeps a clean database.
      </p>

      <AccountSuspended
        open={suspendedDialogOpen}
        onOpenChange={setSuspendedDialogOpen}
        suspendedBy={suspendedInfo?.suspendedBy ?? null}
        suspendedAt={suspendedInfo?.suspendedAt ?? null}
      />
    </div>
  )
}
