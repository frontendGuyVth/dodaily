import { db } from "@/lib/db"
import { measureWorkspace } from "@/lib/workspace-timing"
import { WorkspaceOverview } from "@/components/workspace-overview"
import { CalendarDays } from "lucide-react"
import Link from "next/link"
import { readWorkspaceView } from "@/lib/profile"
import { computeStreak, isSuccessfulDay, dayStart, istDay } from "@/lib/streak"
import { serializeTaskPage, taskPageQuery } from "@/lib/task-list"
import { QuickAdd, TaskList } from "@/components/task-forms"
import { TaskWorkspace } from "@/components/task-workspace"

export default function Dashboard() {
  return measureWorkspace("dashboard", renderDashboard)
}

async function renderDashboard() {
  const now = new Date()
  const day = istDay(now)
  const start = dayStart(day)
  const profile = await readWorkspaceView("db.dashboard-view", supabaseUid => db.user.findUnique({
    where: { supabaseUid }, relationLoadStrategy: "join",
    select: {
      emailPrefs: true, name: true, email: true, plan: true, timezone: true,
      dailyStats: {
        where: { OR: [{ date: start }, { date: { lt: start }, isSuccessful: true }] },
        select: { date: true, totalTasks: true, completedTasks: true },
      },
      tasks: taskPageQuery(),
      _count: { select: { goals: { where: { status: "ACTIVE" } } } },
    },
  }))
  const list = serializeTaskPage(profile.tasks)
  const goals = profile._count.goals
  const today = profile.dailyStats.find(stat => stat.date.getTime() === start.getTime())
  const history = computeStreak(profile.dailyStats.filter(stat => stat.date < start && isSuccessfulDay({ total: stat.totalTasks, done: stat.completedTasks })).map(stat => istDay(stat.date)), day)
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full" }).format(now)
  return <TaskWorkspace tasks={list.tasks} day={day} done={today?.completedTasks} total={today?.totalTasks}>
    <header className="workspace-title">
      <p className="workspace-date"><CalendarDays size={16} aria-hidden="true" />{date}</p>
      <div className="view-heading"><h1>Your workspace</h1><QuickAdd /></div>
    </header>
    <WorkspaceOverview emailPrefs={profile.emailPrefs} profile={{ name: profile.name, email: profile.email, plan: profile.plan, timezone: profile.timezone }} history={history} goals={goals} />
    <section aria-labelledby="tasks-title">
      <header className="task-section-heading">
        <h2 id="tasks-title">Your tasks</h2>
        <Link className="task-link" href="/dashboard/tasks">View all tasks →</Link>
      </header>
      <TaskList />
    </section>
  </TaskWorkspace>
}
