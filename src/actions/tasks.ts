"use server"

import { z } from "zod"
import { revalidatePath } from "next/cache"
import { requireProfile } from "@/lib/profile"
import { db } from "@/lib/db"

const title = z.string().trim().min(1, "Enter a task title.").max(200)
const taskStatus = z.enum(["TODO", "IN_PROGRESS", "DONE"])
const existing = z.object({ id: z.string().min(1), version: z.iso.datetime() })
const input = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("create"), title, requestId: z.uuid(), priority: z.enum(["LOW","MEDIUM","HIGH"]).default("MEDIUM") }),
  existing.extend({ intent: z.literal("delete") }),
  existing.extend({ intent: z.literal("status"), status: taskStatus }),
  existing.extend({ intent: z.literal("complete"), done: z.enum(["yes", "no"]) }),
  existing.extend({
    intent: z.literal("edit"), title, notes: z.string().max(5000),
    priority: z.enum(["LOW", "MEDIUM", "HIGH"]), status: taskStatus,
    date: z.union([z.literal(""), z.iso.date()]),
  }),
])

export async function saveTask(form: FormData) {
  const { id: userId } = await requireProfile()
  const parsed = input.safeParse(Object.fromEntries(form))
  if (!parsed.success) return parsed.error.issues[0].message
  const data = parsed.data
  try {
    if (data.intent === "create") {
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())
      await db.task.createMany({ data: {
        priority: data.priority, id: data.requestId, userId, title: data.title, dueDate: new Date(day + "T00:00:00+05:30"),
      }, skipDuplicates: true })
    } else {
      const where = { id: data.id, userId, updatedAt: new Date(data.version) }
      const task = await db.task.findFirst({ where, select: { completedAt: true } })
      if (!task) return "This task changed. Refresh the page to see its latest version."
      const status = "status" in data ? data.status : data.intent === "complete" && data.done === "yes" ? "DONE" : "TODO"
      const result = data.intent === "delete"
        ? await db.task.deleteMany({ where })
        : await db.task.updateMany({ where, data: {
          status, completedAt: status === "DONE" ? task.completedAt ?? new Date() : null,
          ...(data.intent === "edit" && {
            title: data.title, notes: data.notes || null, priority: data.priority,
            dueDate: data.date ? new Date(data.date + "T00:00:00+05:30") : null,
          }),
        } })
      if (!result.count) return "This task changed. Refresh the page before trying again."
    }
  } catch {
    return "Could not save your change. Please try again."
  }
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/tasks")
  return null
}
