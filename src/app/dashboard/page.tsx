import { db } from "@/lib/db"
import { measureWorkspace } from "@/lib/workspace-timing"
import { WorkspaceOverview } from "@/components/workspace-overview"
import { CalendarDays } from "lucide-react"
import Link from "next/link"
import { readWorkspaceView } from "@/lib/profile"
import { computeStreak, dayStart, istDay } from "@/lib/streak"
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
      id: true, name: true, email: true, plan: true, timezone: true,
      dailyStats: {
        where: { OR: [{ date: start }, { date: { lt: start }, isSuccessful: true }] },
        select: { date: true, totalTasks: true, completedTasks: true, top3Selected: true, top3Completed: true },
      },
      tasks: taskPageQuery(),
      _count: { select: { goals: { where: { status: "ACTIVE" } } } },
    },
  }))
  const list = serializeTaskPage(profile.tasks)
  const goals = profile._count.goals
  const today = profile.dailyStats.find(stat => stat.date.getTime() === start.getTime())
  const visiblePicks = list.tasks.filter(task => task.date === day && task.isTop3)
  const extraPicks = (today?.top3Selected ?? 0) > visiblePicks.length
    ? await db.task.findMany({ where: { userId: profile.id, isTop3: true, id: { notIn: visiblePicks.map(task => task.id) },
      dueDate: { gte: start, lt: new Date(start.getTime() + 86_400_000) } }, select: { id: true, title: true, status: true }, take: 3 })
    : []
  const history = computeStreak(profile.dailyStats.filter(stat => stat.date < start).map(stat => istDay(stat.date)), day)
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full" }).format(now)
  return <TaskWorkspace tasks={list.tasks} day={day} done={today?.completedTasks} total={today?.totalTasks}
    selected={today?.top3Selected} selectedDone={today?.top3Completed}>
    <header className="workspace-title">
      <p className="workspace-date"><CalendarDays size={16} aria-hidden="true" />{date}</p>
      <div className="view-heading"><h1>Your workspace</h1><QuickAdd /></div>
    </header>
    <WorkspaceOverview profile={{ name: profile.name, email: profile.email, plan: profile.plan, timezone: profile.timezone }} history={history} goals={goals} extraPicks={extraPicks} />
    <section aria-labelledby="tasks-title">
      <header className="task-section-heading">
        <h2 id="tasks-title">Your tasks</h2>
        <Link className="task-link" href="/dashboard/tasks">View all tasks →</Link>
      </header>
      <TaskList />
    </section>
  </TaskWorkspace>
}
