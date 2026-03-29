"use client"

import * as React from "react"
import { createPortal } from "react-dom"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export type OwnershipTransferPayload = {
  email: string
  identificationNumber: string
  bankAccount: string
}

export type OwnershipTransferDialogProps = {
  open: boolean
  onConfirm: (
    details: OwnershipTransferPayload,
  ) => Promise<{ success: boolean; message?: string }>
  onCancel: () => void
}

export function OwnershipTransferDialog({
  open,
  onConfirm,
  onCancel,
}: OwnershipTransferDialogProps) {
  const [email, setEmail] = React.useState("")
  const [identificationNumber, setIdentificationNumber] = React.useState("")
  const [bankAccount, setBankAccount] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [status, setStatus] = React.useState<
    "idle" | "verifying" | "success" | "error"
  >("idle")
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (open) {
      setEmail("")
      setIdentificationNumber("")
      setBankAccount("")
      setError(null)
      setStatus("idle")
      setStatusMessage(null)
    }
  }, [open])

  if (typeof document === "undefined" || !open) {
    return null
  }

  const checkValidIco = (value: string) => /^[0-9]{8}$/.test(value.trim())
  const checkValidBank = (value: string) => /^(?:\d{1,6}-)?\d{2,10}\/\d{4}$/.test(value.trim())

  const handleConfirm = async () => {
    if (status === "success") {
      onCancel()
      return
    }
    if (!email.trim()) {
      setError("Enter the teammate email who will become owner.")
      setStatus("error")
      return
    }
    if (!checkValidIco(identificationNumber) || !checkValidBank(bankAccount)) {
      setError("Provide a valid 8-digit IČO and bank account in the format #####/########/####.")
      setStatus("error")
      return
    }
    setStatus("verifying")
    setError(null)
    setStatusMessage("Verifying teammate and credentials…")
    const result = await onConfirm({
      email: email.trim(),
      identificationNumber: identificationNumber.trim(),
      bankAccount: bankAccount.trim(),
    })
    if (!result.success) {
      setStatus("error")
      setError(result.message ?? "Unable to transfer ownership.")
      setStatusMessage(null)
      return
    }
    setStatus("success")
    setStatusMessage(result.message ?? "Ownership transfer confirmed.")
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur">
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">Assign a new owner</h2>
          <p className="text-sm text-muted-foreground">
            Before you downgrade your role, choose the teammate who should take full
            control of this workspace. They will receive owner permissions
            immediately.
          </p>
        </div>

        <div className="mt-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="new-owner-email">Teammate email</Label>
            <Input
              id="new-owner-email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError(null)
              }}
              placeholder="teammate@example.com"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-owner-ico">Identification Number (IČO)</Label>
            <Input
              id="new-owner-ico"
              value={identificationNumber}
              onChange={(event) => {
                setIdentificationNumber(event.target.value)
                setError(null)
              }}
              placeholder="00-0000000"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-owner-bank">Bank account information</Label>
            <Input
              id="new-owner-bank"
              value={bankAccount}
              onChange={(event) => {
                setBankAccount(event.target.value)
                setError(null)
              }}
              placeholder="IBAN / account number"
            />
          </div>

          {error ? <p className="text-xs text-destructive">{error}</p> : null}
          {statusMessage ? (
            <p
              className={`text-xs ${
                status === "success" ? "text-green-600" : "text-muted-foreground"
              }`}
            >
              {statusMessage}
            </p>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={status === "verifying"}
          >
            Keep owner role
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={status === "verifying"}
          >
            {status === "verifying"
              ? "Verifying…"
              : status === "success"
                ? "Close dialog"
                : "Continue"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
