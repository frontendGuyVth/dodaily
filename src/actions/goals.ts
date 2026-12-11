"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { db } from "@/lib/db"
import { claimWorkspaceWrite, writeLimitMessage } from "@/lib/workspace-write"

const line = z.string().trim().min(1).max(200)
const create = z.object({
  requestId: z.uuid(), title: line,
  type: z.enum(["MONTHLY", "YEARLY"]),
  period: z.string().regex(/^\d{4}(-(?:0[1-9]|1[0-2]))?$/),
  milestones: z.array(line).min(1).max(100),
})

function refreshGoals(type: "MONTHLY" | "YEARLY", activeCountChanged: boolean) {
  revalidatePath(type === "MONTHLY" ? "/dashboard/goals" : "/dashboard/goals/yearly")
  if (activeCountChanged) revalidatePath("/dashboard")
}

export async function createGoal(form: FormData) {
  const result = create.safeParse({
    ...Object.fromEntries(form),
    milestones: String(form.get("milestones") ?? "").split(/\r?\n/).map(value => value.trim()).filter(Boolean),
  })
  if (!result.success) return "Enter a title, a period and 1–100 milestones of up to 200 characters each."
  const { requestId, title, type, period, milestones } = result.data
  const [year, month] = period.split("-").map(Number)
  if (year < 1900 || year > 9999 || (type === "MONTHLY") !== Boolean(month)) return "Choose a valid period."
  const userId = await claimWorkspaceWrite()
  if (!userId) return writeLimitMessage
  const startMonth = month || 1
  const offset = 330 * 60_000
  const startDate = new Date(Date.UTC(year, startMonth - 1, 1) - offset)
  const endDate = new Date(Date.UTC(year, month ? month : 12, 1) - offset - 1)
  await db.goal.createMany({ skipDuplicates: true, data: { id: requestId, userId, title, type, milestones, startDate, endDate } })
  refreshGoals(type, true)
  return ""
}

export async function updateChecklist(id: string, index: number | string, done: boolean) {
  const userId = await claimWorkspaceWrite()
  if (!userId) return writeLimitMessage
  const goal = await db.goal.findFirst({ where: { id, userId },
    select: { checked: true, milestones: true, type: true, status: true, updatedAt: true } })
  if (!goal) return "This goal is unavailable."
  const milestones = [...goal.milestones]
  const checked = new Set(goal.checked)
  if (typeof index === "string") {
    const parsed = line.safeParse(index)
    if (!parsed.success || milestones.length >= 100) return "Use a milestone of 1–200 characters, up to 100 per goal."
    milestones.push(parsed.data)
  } else {
    if (!Number.isInteger(index) || index < 0 || index >= milestones.length) return "Unknown milestone."
    if (done === checked.has(index)) return ""
    if (done) checked.add(index)
    else checked.delete(index)
  }
  const result = await db.goal.updateMany({
    where: { id, userId, updatedAt: goal.updatedAt }, data: {
      checked: [...checked], milestones, status: checked.size === milestones.length ? "COMPLETED" : "ACTIVE",
    },
  })
  refreshGoals(goal.type, result.count > 0 && (goal.status === "ACTIVE") !== (checked.size < milestones.length))
  return result.count ? "" : "This checklist just changed. Please try again."
}
