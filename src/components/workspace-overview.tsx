import { Flame, ListTodo, Target, Trophy } from "lucide-react"
import type { requireProfile } from "@/lib/profile"

type Profile = Awaited<ReturnType<typeof requireProfile>>

export function WorkspaceOverview({ profile, pending, goals }: { profile: Profile; pending: number; goals: number }) {
  const streak = profile.streak
  const metrics = [
    { label: "Pending today", value: pending, icon: ListTodo },
    { label: "Active goals", value: goals, icon: Target },
    { label: "Current streak", value: streak?.current ?? 0, icon: Flame, unit: "days" },
    { label: "Best streak", value: streak?.best ?? 0, icon: Trophy, unit: "days" },
  ]
  const account = { Name: profile.name || "—", Email: profile.email, Plan: profile.plan, Timezone: profile.timezone }

  return <div className="overview-grid">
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
  </div>
}
