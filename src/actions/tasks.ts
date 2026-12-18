"use server"

import { dayStart, istDay } from "@/lib/streak"
import { Priority, Status } from "@prisma/client"
import { z } from "zod"
import { revalidatePath } from "next/cache"
import { claimWorkspaceWrite, writeLimitMessage, writeExistingTask } from "@/lib/workspace-write"
import { db } from "@/lib/db"

const title = z.string().trim().min(1, "Enter a task title.").max(200)
const taskStatus = z.enum(Status)
const existing = z.object({ id: z.string().min(1), version: z.iso.datetime() })
const input = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("create"), title, requestId: z.uuid(), priority: z.enum(Priority).default("MEDIUM") }),
  existing.extend({ intent: z.literal("delete") }),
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
  if (data.intent === "create") {
    const userId = await claimWorkspaceWrite()
    if (!userId) return writeLimitMessage
    await db.task.createMany({ data: {
      priority: data.priority, id: data.requestId, userId, title: data.title, dueDate: dayStart(istDay(new Date())),
    }, skipDuplicates: true })
  } else {
    const change = data.intent === "complete"
      ? { intent: "status" as const, status: data.done === "yes" ? Status.DONE : Status.TODO }
      : data.intent === "edit" ? { ...data, dueDate: data.date ? dayStart(data.date) : null } : data
    const error = await writeExistingTask(data.id, new Date(data.version), change)
    if (error) return error
  }
  revalidatePath("/dashboard")
  revalidatePath("/dashboard/tasks")
  return null
}
