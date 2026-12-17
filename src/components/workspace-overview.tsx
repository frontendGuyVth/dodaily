"use client"

import { isSuccessfulDay, type computeStreak } from "@/lib/streak"
import { EmailPreference } from "./email-preference"
import { useTasks } from "./task-workspace"
import { ProgressSummary } from "./progress-summary"
import { Flame, ListTodo, Target, Trophy } from "lucide-react"
import type { requireProfile } from "@/lib/profile"

type Profile = Pick<Awaited<ReturnType<typeof requireProfile>>, "name" | "email" | "plan" | "timezone">

export function WorkspaceOverview({ profile, goals, history, emailPrefs }: { emailPrefs: boolean; profile: Profile; goals: number; history: ReturnType<typeof computeStreak> }) {
  const { done, total } = useTasks()
  const earned = isSuccessfulDay({ done, total })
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
    <ProgressSummary label="Today’s progress" done={done} total={total} unit="tasks">
      <p>{earned ? "Today counts toward your streak." : "Complete at least half of today’s tasks to earn the day."}</p>
      <small>{history.freezesLeft} of 2 monthly freezes available · Days reset at midnight IST</small>
    </ProgressSummary>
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
          <EmailPreference enabled={emailPrefs} />
        </section>
  </div></>
}
