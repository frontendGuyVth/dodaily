import { Prisma } from "@prisma/client"
import { db } from "@/lib/db"
import { readWorkspaceView } from "@/lib/profile"

const dates = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" })

export function taskPageQuery(skip = 0, take = 30) {
  return {
    skip, take: take + 1,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }, { id: "asc" }],
    select: { id: true, title: true, notes: true, rolloverCount: true, priority: true, status: true, dueDate: true, completedAt: true, updatedAt: true },
  } satisfies Prisma.TaskFindManyArgs
}

export type SelectedTask = Prisma.TaskGetPayload<{ select: ReturnType<typeof taskPageQuery>["select"] }>
export function serializeTaskPage(tasks: SelectedTask[], take = 30) {
  return {
    hasMore: tasks.length > take,
    tasks: tasks.slice(0, take).map(({ dueDate, completedAt, updatedAt, ...task }) => ({
      ...task, completedDay: task.status === "DONE" ? dates.format(completedAt ?? updatedAt) : null,
      date: dueDate ? dates.format(dueDate) : "", version: updatedAt.toISOString(),
    })),
  }
}

export async function loadTaskList(skip = 0, take = 30) {
  const view = await readWorkspaceView("db.task-list", supabaseUid => db.user.findUnique({
    where: { supabaseUid }, relationLoadStrategy: "join",
    select: { email: true, tasks: taskPageQuery(skip, take) },
  }))
  return serializeTaskPage(view.tasks, take)
}

export type TaskRow = ReturnType<typeof serializeTaskPage>["tasks"][number]
