"use server"

import { revalidatePath } from "next/cache"

import { deleteAuditLog } from "@/lib/audit"
import { requireUser } from "@/lib/auth"

export async function deleteLogAction(formData: FormData) {
  const user = await requireUser()
  if (user.role !== "owner") {
    return
  }

  const logId = String(formData.get("logId") ?? "")
  if (!logId) {
    return
  }

  deleteAuditLog(logId)
  revalidatePath("/logs")
}
