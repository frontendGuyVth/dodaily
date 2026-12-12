import { db } from "@/lib/db"
import { dayStart, istDay } from "@/lib/streak"
import Link from "next/link"
import { TaskWorkspace } from "@/components/task-workspace"
import { loadTaskList } from "@/lib/task-list"
import { requireProfileId } from "@/lib/profile"
import { QuickAdd, TaskList } from "@/components/task-forms"

export const metadata = { title: "Your tasks · DoDaily" }

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const requested = Number((await searchParams).page)
  const page = Number.isSafeInteger(requested) && requested > 0 && requested < 1000000 ? requested : 1
  const userId = await requireProfileId()
  const day = istDay(new Date())
  const [{ tasks, hasMore }, score] = await Promise.all([
    loadTaskList(userId, (page - 1) * 30),
    db.dailyStat.findUnique({ where: { userId_date: { userId, date: dayStart(day) } }, select: { top3Selected: true } }),
  ])
  return <TaskWorkspace day={day} tasks={tasks} selected={score?.top3Selected}>
    <div className="view-heading"><h1>Your tasks</h1><QuickAdd /></div>
    <TaskList />
    {(page > 1 || hasMore) && <nav aria-label="Task pages" className="task-edit-actions">
      {page > 1 && <Link className="task-link" href={`?page=${page - 1}`}>Previous</Link>}
      {hasMore && <Link className="task-link" href={`?page=${page + 1}`}>Next</Link>}
    </nav>}
  </TaskWorkspace>
}
