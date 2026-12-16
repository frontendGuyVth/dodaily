"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { db } from "@/lib/db"
import { claimWorkspaceWrite, writeLimitMessage } from "@/lib/workspace-write"
import { changeChecklist, goalPeriod, type GoalChange } from "@/lib/goal-changes"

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
  const dates = goalPeriod(type, period)
  if (!dates) return "Choose a valid period."
  const userId = await claimWorkspaceWrite()
  if (!userId) return writeLimitMessage
  await db.goal.createMany({ skipDuplicates: true, data: { id: requestId, userId, title, type, milestones, ...dates } })
  refreshGoals(type, true)
  return ""
}

const index = z.number().int().nonnegative()
const mutation = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("delete") }),
  z.object({ kind: z.literal("edit"), title: line, period: z.string().max(7) }),
  z.object({ kind: z.literal("rename"), index, text: line }),
  z.object({ kind: z.literal("remove"), index }),
  z.object({ kind: z.literal("append"), text: line }),
  z.object({ kind: z.literal("toggle"), index, done: z.boolean() }),
])

export async function saveGoalChange(id: string, version: string, change: GoalChange) {
  const parsed = mutation.safeParse(change)
  if (!parsed.success || !z.iso.datetime().safeParse(version).success || !z.string().min(1).safeParse(id).success) {
    return "Check the goal details and try again."
  }
  const userId = await claimWorkspaceWrite()
  if (!userId) return writeLimitMessage
  const where = { id, userId, updatedAt: new Date(version) }
  const goal = await db.goal.findFirst({ where, select: { milestones: true, checked: true, type: true, status: true } })
  const conflict = "This goal has changed. Refresh the page and try again."
  if (!goal) return conflict
  const data = parsed.data
  let result: { count: number }
  let activeChanged = false
  if (data.kind === "delete") {
    result = await db.goal.deleteMany({ where })
    activeChanged = goal.status === "ACTIVE"
  } else if (data.kind === "edit") {
    const dates = goalPeriod(goal.type, data.period)
    if (!dates) return "Choose a valid period."
    result = await db.goal.updateMany({ where, data: { title: data.title, ...dates } })
  } else {
    if (data.kind === "append" && goal.milestones.length >= 100) return "A goal can have up to 100 milestones."
    if ("index" in data && data.index >= goal.milestones.length) return conflict
    const checklist = changeChecklist(goal, data)
    const complete = checklist.milestones.length > 0 && checklist.checked.length === checklist.milestones.length
    const status = complete ? "COMPLETED" : "ACTIVE"
    result = await db.goal.updateMany({ where, data: { ...checklist, status } })
    activeChanged = goal.status !== status
  }
  refreshGoals(goal.type, activeChanged && result.count > 0)
  return result.count ? "" : conflict
}
