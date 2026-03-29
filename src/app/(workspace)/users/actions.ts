"use server"

import { revalidatePath } from "next/cache"

import {
  ROLE_VALUES,
  type RoleValue,
  requireUser,
  suspendWorkspaceUser,
  unsuspendWorkspaceUser,
  updateWorkspaceUserRole,
  getActiveBusinessId,
} from "@/lib/auth"

const assertRoleValue = (role: string): RoleValue =>
  ROLE_VALUES.includes(role as RoleValue) ? (role as RoleValue) : "employee"

export async function changeUserRoleAction(formData: FormData) {
  const actor = await requireUser()
  if (actor.role === "employee") {
    throw new Error("You do not have permission to change roles.")
  }

  const targetUserId = String(formData.get("targetUserId") ?? "").trim()
  const nextRole = String(formData.get("nextRole") ?? "").trim() as RoleValue

  if (!targetUserId) {
    throw new Error("Select a teammate to update.")
  }

  if (!ROLE_VALUES.includes(nextRole)) {
    throw new Error("Choose a valid role option.")
  }

  const activeBusinessId = await getActiveBusinessId()
  if (!activeBusinessId) {
    throw new Error("No active business selected.")
  }

  await updateWorkspaceUserRole({
    actor: { ...actor, role: assertRoleValue(actor.role) },
    targetUserId,
    nextRole,
    businessId: activeBusinessId,
  })

  revalidatePath("/workspace/users")
}

export async function toggleSuspensionAction(formData: FormData) {
  const actor = await requireUser()
  if (actor.role === "employee") {
    throw new Error("You do not have permission to manage users.")
  }

  const targetUserId = String(formData.get("targetUserId") ?? "").trim()
  const intent = String(formData.get("intent") ?? "suspend")

  if (!targetUserId) {
    throw new Error("Select a teammate to update.")
  }

  const actorContext = { ...actor, role: assertRoleValue(actor.role) }

  if (intent === "unsuspend") {
    await unsuspendWorkspaceUser({ actor: actorContext, targetUserId })
  } else {
    await suspendWorkspaceUser({ actor: actorContext, targetUserId })
  }

  revalidatePath("/workspace/users")
}
