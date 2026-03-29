"use server"

import { revalidatePath } from "next/cache"

import {
  ROLE_VALUES,
  changeUserPassword,
  findUserByEmail,
  isValidCzechBankAccount,
  isValidCzechICO,
  isValidCzechPostalCode,
  isValidEmail,
  isValidInternationalPhone,
  type RoleValue,
  requireUser,
  transferOwnership,
  updateUserProfile,
  getActiveBusinessId,
} from "@/lib/auth"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { db } from "@/lib/db"

export type ProfileFormState = {
  status?: "success" | "error"
  message?: string
  nonce?: number
}

export type PasswordFormState = {
  status?: "success" | "error"
  message?: string
  nonce?: number
}

export async function saveProfileAction(
  _prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const user = await requireUser()

  const currentRole: RoleValue = ROLE_VALUES.includes(user.role as RoleValue)
    ? (user.role as RoleValue)
    : "employee"

  const requestedRoleRaw = String(formData.get("role") ?? "")
  const requestedRole: RoleValue = ROLE_VALUES.includes(
    requestedRoleRaw as RoleValue,
  )
    ? (requestedRoleRaw as RoleValue)
    : currentRole

  const isDowngradingOwner =
    currentRole === "owner" && requestedRole !== "owner"

  if (currentRole !== requestedRole && currentRole !== "owner") {
    return {
      status: "error",
      message: "Only owners can change workspace roles.",
      nonce: Date.now(),
    }
  }

  const payload = {
    userId: user.id,
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    jobTitleId: String(formData.get("jobTitleId") ?? "") || null,
    phone: String(formData.get("phone") ?? ""),
    addressLine: String(formData.get("addressLine") ?? ""),
    city: String(formData.get("city") ?? ""),
    state: String(formData.get("state") ?? ""),
    postalCode: String(formData.get("postalCode") ?? ""),
    country: String(formData.get("country") ?? ""),
    identificationNumber: String(formData.get("identificationNumber") ?? ""),
    bankAccount: String(formData.get("bankAccount") ?? ""),
    role: requestedRole,
  }
  const changedFields: string[] = []
  const trackChange = (label: string, next: string, prev?: string | null) => {
    if ((next ?? "").trim() !== (prev ?? "").trim()) {
      changedFields.push(label)
    }
  }

  trackChange("name", payload.name, user.name)
  trackChange("email", payload.email, user.email)
  trackChange("job title", payload.jobTitleId || "", user.job_title_id)
  trackChange("phone", payload.phone, user.phone)
  trackChange("address", payload.addressLine, user.address_line)
  trackChange("city", payload.city, user.city)
  trackChange("state", payload.state, user.state)
  trackChange("postal code", payload.postalCode, user.postal_code)
  trackChange("country", payload.country, user.country)
  trackChange("identification number", payload.identificationNumber, user.identification_number)
  trackChange("bank account", payload.bankAccount, user.bank_account)
  if (payload.role !== currentRole) {
    changedFields.push("workspace role")
  }

  if (!isValidEmail(payload.email)) {
    return {
      status: "error",
      message: "Enter a valid email address.",
      nonce: Date.now(),
    }
  }

  if (!isValidInternationalPhone(payload.phone ?? "")) {
    return {
      status: "error",
      message: "Phone numbers must include digits and may start with +.",
      nonce: Date.now(),
    }
  }

  if (!isValidCzechPostalCode(payload.postalCode ?? "")) {
    return {
      status: "error",
      message: "Postal code must be 5 digits (#####).",
      nonce: Date.now(),
    }
  }

  if (
    requestedRole === "owner" &&
    (!payload.identificationNumber.trim() || !payload.bankAccount.trim())
  ) {
    return {
      status: "error",
      message:
        "Owners must provide both an identification number and bank account details.",
      nonce: Date.now(),
    }
  }

  if (
    requestedRole === "owner" &&
    (!isValidCzechICO(payload.identificationNumber) ||
      !isValidCzechBankAccount(payload.bankAccount))
  ) {
    return {
      status: "error",
      message:
        "Enter a valid 8-digit IČO and a Czech bank account in the format #####/########/####.",
      nonce: Date.now(),
    }
  }

  if (isDowngradingOwner) {
    const newOwnerEmail = String(formData.get("newOwnerEmail") ?? "").trim()
    const newOwnerIdentification = String(
      formData.get("newOwnerIdentification") ?? "",
    ).trim()
    const newOwnerBankAccount = String(
      formData.get("newOwnerBankAccount") ?? "",
    ).trim()

    if (!newOwnerEmail) {
      return {
        status: "error",
        message: "Enter the email of the teammate who will become owner.",
        nonce: Date.now(),
      }
    }
    const targetUser = findUserByEmail(newOwnerEmail)
    if (!targetUser) {
      return {
        status: "error",
        message: "That teammate email does not exist in this workspace.",
        nonce: Date.now(),
      }
    }
    if (targetUser.id === user.id) {
      return {
        status: "error",
        message: "Enter a teammate's email, not your own.",
        nonce: Date.now(),
      }
    }
    try {
      if (
        !isValidCzechICO(newOwnerIdentification) ||
        !isValidCzechBankAccount(newOwnerBankAccount)
      ) {
        return {
          status: "error",
          message:
            "New owner credentials must include a valid 8-digit IČO and Czech bank account.",
          nonce: Date.now(),
        }
      }
      const { ipAddress, userAgent } = await getRequestMetadata()
      transferOwnership({
        currentOwnerId: user.id,
        currentOwnerEmail: user.email,
        targetEmail: newOwnerEmail,
        identificationNumber: newOwnerIdentification,
        bankAccount: newOwnerBankAccount,
        ipAddress,
        userAgent,
      })
      payload.identificationNumber = ""
      payload.bankAccount = ""
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to transfer ownership."
      return { status: "error", message, nonce: Date.now() }
    }
  }

  try {
    updateUserProfile(payload)
    
    // Get business ID with fallback to ensure audit logs always have business context
    let businessId = await getActiveBusinessId()
    if (!businessId) {
      // Fallback: Get user's first business if cookie is not available
      const userBusiness = db.prepare(`
        SELECT business_id FROM user_businesses 
        WHERE user_id = ? 
        ORDER BY rowid ASC 
        LIMIT 1
      `).get(user.id) as { business_id: string } | undefined
      
      if (userBusiness) {
        businessId = userBusiness.business_id
      }
    }
    
    // Translate field names to user-friendly descriptions
    const getFieldDescription = (field: string) => {
      const fieldDescriptions: Record<string, string> = {
        "name": "name",
        "email": "email address", 
        "job title": "job profession",
        "phone": "phone number",
        "address": "street address",
        "city": "city",
        "state": "state/province",
        "postal code": "postal code",
        "country": "country",
        "identification number": "identification number",
        "bank account": "bank account",
        "workspace role": "workspace role"
      }
      return fieldDescriptions[field] || field
    }
    
    logAuditEvent({
      userId: user.id,
      action: "profile_updated",
      details:
        changedFields.length > 0
          ? `Updated ${changedFields.map(getFieldDescription).join(", ")}`
          : undefined,
      businessId,
    })
    revalidatePath("/settings/profile")
    return {
      status: "success",
      message: "The profile has been updated.",
      nonce: Date.now(),
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to update profile."
    return { status: "error", message, nonce: Date.now() }
  }
}

export async function changePasswordAction(
  _prevState: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const user = await requireUser()
  const currentPassword = String(formData.get("currentPassword") ?? "")
  const newPassword = String(formData.get("newPassword") ?? "")
  const confirmPassword = String(formData.get("confirmPassword") ?? "")

  if (!currentPassword || !newPassword || !confirmPassword) {
    return {
      status: "error",
      message: "Fill in every password field.",
      nonce: Date.now(),
    }
  }

  if (newPassword.length < 8) {
    return {
      status: "error",
      message: "New password must be at least 8 characters.",
      nonce: Date.now(),
    }
  }

  if (newPassword !== confirmPassword) {
    return {
      status: "error",
      message: "New passwords do not match.",
      nonce: Date.now(),
    }
  }

  if (currentPassword === newPassword) {
    return {
      status: "error",
      message: "New password must be different than the current one.",
      nonce: Date.now(),
    }
  }

  try {
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    changeUserPassword({
      userId: user.id,
      currentPassword,
      newPassword,
      ipAddress,
      userAgent,
    })
    
    return {
      status: "success",
      message: "Password updated successfully.",
      nonce: Date.now(),
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to change password."
    return { status: "error", message, nonce: Date.now() }
  }
}
