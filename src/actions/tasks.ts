"use server"

import { dayStart, istDay } from "@/lib/streak"
import { Priority, Status } from "@prisma/client"
import { z } from "zod"
import { revalidatePath } from "next/cache"
import { claimWorkspaceWrite, writeLimitMessage, writeTaskStatus } from "@/lib/workspace-write"
import { db } from "@/lib/db"

const title = z.string().trim().min(1, "Enter a task title.").max(200)
const taskStatus = z.enum(Status)
const existing = z.object({ id: z.string().min(1), version: z.iso.datetime() })
const input = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("create"), title, requestId: z.uuid(), priority: z.enum(Priority).default("MEDIUM") }),
  existing.extend({ intent: z.literal("delete") }),
  existing.extend({ intent: z.literal("focus"), selected: z.enum(["yes", "no"]) }),
  existing.extend({ intent: z.literal("status"), status: taskStatus }),
  existing.extend({ intent: z.literal("complete"), done: z.enum(["yes", "no"]) }),
  existing.extend({
    intent: z.literal("edit"), title, notes: z.string().max(5000),
    priority: z.enum(Priority), status: taskStatus,
    date: z.union([z.literal(""), z.iso.date()]),
  }),
])

export async function saveTask(form: FormData) {
  const parsed = input.safeParse(Object.fromEntries(form))
  if (!parsed.success) return parsed.error.issues[0].message
  const data = parsed.data
  if (data.intent === "status" || data.intent === "complete") {
    const status = data.intent === "status" ? data.status : data.done === "yes" ? "DONE" : "TODO"
    const error = await writeTaskStatus(data.id, new Date(data.version), status)
    if (error) return error
  } else {
    const userId = await claimWorkspaceWrite()
    if (!userId) return writeLimitMessage
    try {
      if (data.intent === "create") {
        const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
        await db.task.createMany({ data: {
          priority: data.priority, id: data.requestId, userId, title: data.title, dueDate: new Date(day + "T00:00:00+05:30"),
        }, skipDuplicates: true })
      } else if (data.intent === "focus") {
        const start = dayStart(istDay(new Date()))
        const changed = await db.task.updateMany({
          where: { userId, id: data.id, updatedAt: new Date(data.version),
            dueDate: { gte: start, lt: new Date(start.getTime() + 86_400_000) } },
          data: { isTop3: data.selected === "yes" },
        })
        if (!changed.count) return "Refresh your tasks. Only today's tasks can be selected."
      } else if (data.intent === "delete") {
        const result = await db.task.deleteMany({ where: { id: data.id, userId, updatedAt: new Date(data.version) } })
        if (!result.count) return "This task changed. Refresh the page before trying again."
      } else {
        const where = { id: data.id, userId, updatedAt: new Date(data.version) }
        const status = data.status
        const previous = await db.task.findFirst({ where, select: { dueDate: true, completedAt: true } })
        if (!previous) return "This task changed. Refresh the page before trying again."
        const result = await db.task.updateMany({ where, data: {
          status, completedAt: status === "DONE" ? previous?.completedAt ?? new Date() : null,
          title: data.title, notes: data.notes || null, priority: data.priority,
          ...((previous.dueDate ? istDay(previous.dueDate) : "") !== data.date && { isTop3: false }),
          dueDate: data.date ? new Date(data.date + "T00:00:00+05:30") : null,
        } })
        if (!result.count) return "This task changed. Refresh the page before trying again."
      }
    } catch (error) {
      if (data.intent === "focus" && error instanceof Error && error.message.includes("daily_stats_top_three_limit")) {
        return "Your Top 3 is full. Remove one pick before adding another."
      }
      return "Could not save your change. Please try again."
    }
  }
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/tasks")
  return null
}
