import { Prisma } from "@prisma/client"
import { db } from "@/lib/db"

async function readTaskList(userId: string) {
  const [tasks, activeGoals] = await db.$transaction([
    db.task.findMany({ where: { userId }, orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }] }),
    db.goal.count({ where: { userId, status: "ACTIVE" } }),
  ])
  const dates = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" })
  return { activeGoals, tasks: tasks.map(task => ({
    id: task.id, title: task.title, notes: task.notes, priority: task.priority, status: task.status,
    date: task.dueDate ? dates.format(task.dueDate) : "", version: task.updatedAt.toISOString(),
  })) }
}

export async function loadTaskList(userId: string) {
  try {
    return await readTaskList(userId)
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !["P1001", "P1017"].includes(error.code)) throw error
    return readTaskList(userId)
  }
}

export type TaskRow = Awaited<ReturnType<typeof loadTaskList>>["tasks"][number]
