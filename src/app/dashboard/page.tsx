import { WorkspaceOverview } from "@/components/workspace-overview"
import { CalendarDays } from "lucide-react"
import Link from "next/link"
import { requireProfile } from "@/lib/profile"
import { db } from "@/lib/db"
import { loadTaskList } from "@/lib/task-list"
import { QuickAdd, TaskList } from "@/components/task-forms"
import { TaskWorkspace } from "@/components/task-workspace"

export default async function Dashboard() {
  const profile = await requireProfile()
  const now = new Date()
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now)
  const start = new Date(day + "T00:00:00+05:30")
  const [list, goals] = await Promise.all([
    loadTaskList(profile.id),
    db.goal.count({ where: { userId: profile.id, status: "ACTIVE" } }),
  ])
  let total = 0
  let done = 0
  if (list.hasMore) {
    const counts = await db.task.groupBy({ by: ["status"], where: { userId: profile.id,
      dueDate: { gte: start, lt: new Date(start.getTime() + 86_400_000) } }, _count: true })
    total = counts.reduce((sum, row) => sum + row._count, 0)
    done = counts.find(row => row.status === "DONE")?._count ?? 0
  } else {
    const today = list.tasks.filter(task => task.date === day)
    total = today.length
    done = today.filter(task => task.status === "DONE").length
  }
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full" }).format(now)
  return <TaskWorkspace tasks={list.tasks} day={day} done={done} total={total}>
    <header className="workspace-title">
      <p className="workspace-date"><CalendarDays size={16} aria-hidden="true" />{date}</p>
      <div className="view-heading"><h1>Your workspace</h1><QuickAdd /></div>
    </header>
    <WorkspaceOverview profile={{ name: profile.name, email: profile.email, plan: profile.plan, timezone: profile.timezone,
      streak: profile.streak && { current: profile.streak.current, best: profile.streak.best } }} goals={goals} />
    <section aria-labelledby="tasks-title">
      <header className="task-section-heading">
        <h2 id="tasks-title">Your tasks</h2>
        <Link className="task-link" href="/dashboard/tasks">View all tasks →</Link>
      </header>
      <TaskList />
    </section>
  </TaskWorkspace>
}
