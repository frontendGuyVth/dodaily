"use server"

import { revalidatePath } from "next/cache"
import { db } from "@/lib/db"
import { claimWorkspaceWrite, writeLimitMessage } from "@/lib/workspace-write"

export async function setEmailPreference(enabled: boolean) {
  if (typeof enabled !== "boolean") return "Choose an email preference."
  const userId = await claimWorkspaceWrite()
  if (!userId) return writeLimitMessage
  await db.user.update({ where: { id: userId }, data: { emailPrefs: enabled } })
  revalidatePath("/dashboard")
  return ""
}
