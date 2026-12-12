"use client"

import type { TaskRow } from "@/lib/task-list"
import { isSuccessfulDay, type computeStreak } from "@/lib/streak"
import { useTasks } from "./task-workspace"
import { ProgressSummary } from "./progress-summary"
import { Flame, ListTodo, Target, Trophy } from "lucide-react"
import type { requireProfile } from "@/lib/profile"

type Profile = Pick<Awaited<ReturnType<typeof requireProfile>>, "name" | "email" | "plan" | "timezone">

export function WorkspaceOverview({ profile, goals, history, extraPicks }: { profile: Profile; goals: number; history: ReturnType<typeof computeStreak>; extraPicks: Pick<TaskRow, "id" | "title" | "status">[] }) {
  const { rows, day, done, total, selected, selectedDone } = useTasks()
  const picks = [...rows.filter(task => task.date === day && task.isTop3), ...extraPicks]
  const earned = isSuccessfulDay({ done, total, selected, selectedDone })
  const current = history.current + Number(earned)
  const pending = total - done
  const metrics = [
    { label: "Pending today", value: pending, icon: ListTodo },
    { label: "Active goals", value: goals, icon: Target },
    { label: "Current streak", value: current, icon: Flame, unit: "days" },
    { label: "Best streak", value: Math.max(current, history.best), icon: Trophy, unit: "days" },
  ]
  const account = { Name: profile.name || "—", Email: profile.email, Plan: profile.plan, Timezone: profile.timezone }

  return <>
    <ProgressSummary label="Today’s progress" done={done} total={total} unit="tasks" />
    <section className="paper daily-focus" aria-label="Daily Top 3">
      <div><h2>Daily Top 3</h2><strong>{selected} of 3 selected</strong></div>
      <p>{selected ? `${selectedDone} of ${selected} must-dos complete.` : "Use the star on today’s tasks to pick your must-dos."}</p>
      {picks.length > 0 && <ul className="daily-picks">{picks.map(task =>
        <li key={task.id}><span>{task.title}</span><small>{task.status === "DONE" ? "Done" : task.status === "IN_PROGRESS" ? "In progress" : "To do"}</small></li>)}</ul>}
      <p>{earned ? "Today counts toward your streak." : "Complete all your picks or half of today’s tasks to earn the day."}</p>
      <small>{history.freezesLeft} of 2 monthly freezes available · Days reset at midnight IST</small>
    </section>
    <div className="overview-grid">
      <dl className="metrics">
        {metrics.map(({ label, value, icon: Icon, unit }) => (
          <div className="paper metric" key={label}>
            <dt><span className="metric-icon"><Icon size={18} aria-hidden="true" /></span>{label}</dt>
            <dd>{value}{unit && <small>{unit}</small>}</dd>
          </div>
        ))}
      </dl>
        <section className="paper profile" aria-labelledby="account-title">
          <h2 id="account-title">Account overview</h2>
          <dl className="account">
            {Object.entries(account).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </section>
  </div></>
}
