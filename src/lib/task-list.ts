import { Prisma } from "@prisma/client"
import { db } from "@/lib/db"

const dates = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" })

export function taskPageQuery(skip = 0, take = 30) {
  return {
    skip, take: take + 1,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }, { id: "asc" }],
    select: { id: true, title: true, notes: true, rolloverCount: true, priority: true, status: true, dueDate: true, updatedAt: true },
  } satisfies Prisma.TaskFindManyArgs
}

type SelectedTask = Prisma.TaskGetPayload<{ select: ReturnType<typeof taskPageQuery>["select"] }>
export function serializeTaskPage(tasks: SelectedTask[], take = 30) {
  return {
    hasMore: tasks.length > take,
    tasks: tasks.slice(0, take).map(({ dueDate, updatedAt, ...task }) => ({
      ...task, date: dueDate ? dates.format(dueDate) : "", version: updatedAt.toISOString(),
    })),
  }
}

async function readTaskList(userId: string, skip: number, take: number) {
  const tasks = await db.task.findMany({ where: { userId }, ...taskPageQuery(skip, take) })
  return serializeTaskPage(tasks, take)
}

export async function loadTaskList(userId: string, skip = 0, take = 30) {
  try {
    return await readTaskList(userId, skip, take)
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !["P1001", "P1017"].includes(error.code)) throw error
    return readTaskList(userId, skip, take)
  }
}

export type TaskRow = Awaited<ReturnType<typeof loadTaskList>>["tasks"][number]
