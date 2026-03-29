"use client"

import { redirect } from "next/navigation"

export default function InvoiceSettingsPage() {
  redirect("/settings/preferences?section=invoice-settings")
}
