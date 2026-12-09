import { WorkspaceOverview } from "@/components/workspace-overview"
import { ProgressSummary } from "@/components/progress-summary"
import { CalendarDays } from "lucide-react"
import Link from "next/link"
import { requireProfile } from "@/lib/profile"
import { loadTaskList } from "@/lib/task-list"
import { QuickAdd, TaskList } from "@/components/task-forms"

export default async function Dashboard() {
  const profile = await requireProfile()
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
  const list = await loadTaskList(profile.id)
  const today = list.tasks.filter(task => task.date === day)
  const done = today.filter(task => task.status === "DONE").length
  const pending = today.length - done
  const goals = list.activeGoals
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full" }).format(new Date())

  return (
    <>
      <header className="workspace-title">
        <p className="workspace-date"><CalendarDays size={16} aria-hidden="true" />{date}</p>
        <div className="view-heading"><h1>Your workspace</h1><QuickAdd /></div>
      </header>
      <ProgressSummary label="Today’s progress" done={done} total={today.length} unit="tasks" />
      <WorkspaceOverview profile={profile} pending={pending} goals={goals} />
        <section aria-labelledby="tasks-title">
          <header className="task-section-heading">
            <h2 id="tasks-title">Your tasks</h2>
            <Link className="task-link" href="/dashboard/tasks">View all tasks →</Link>
          </header>
          <TaskList tasks={list.tasks} />
        </section>
    </>
  )
}
