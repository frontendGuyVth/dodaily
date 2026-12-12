import { measureWorkspace } from "@/lib/workspace-timing"
import { WorkspaceOverview } from "@/components/workspace-overview"
import { CalendarDays } from "lucide-react"
import Link from "next/link"
import { readWorkspaceView } from "@/lib/profile"
import { db } from "@/lib/db"
import { serializeTaskPage, taskPageQuery } from "@/lib/task-list"
import { QuickAdd, TaskList } from "@/components/task-forms"
import { TaskWorkspace } from "@/components/task-workspace"

export default function Dashboard() {
  return measureWorkspace("dashboard", renderDashboard)
}

async function renderDashboard() {
  const profile = await readWorkspaceView("db.dashboard-view", supabaseUid => db.user.findUnique({
    where: { supabaseUid }, relationLoadStrategy: "join",
    select: {
      id: true, name: true, email: true, plan: true, timezone: true,
      streak: { select: { current: true, best: true } },
      tasks: taskPageQuery(),
      _count: { select: { goals: { where: { status: "ACTIVE" } } } },
    },
  }))
  const now = new Date()
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now)
  const start = new Date(day + "T00:00:00+05:30")
  const list = serializeTaskPage(profile.tasks)
  const goals = profile._count.goals
  let total = 0
  let done = 0
  if (list.hasMore) {
    const counts = await measureWorkspace("db.today-counts", () => db.task.groupBy({ by: ["status"], where: { userId: profile.id,
      dueDate: { gte: start, lt: new Date(start.getTime() + 86_400_000) } }, _count: true }))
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
