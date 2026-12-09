import { ProgressSummary } from "@/components/progress-summary"
import { requireProfile } from "@/lib/profile"
import { db } from "@/lib/db"
import { GoalComposer, Milestones } from "@/components/goal-forms"



export async function GoalView({ type }: { type: "MONTHLY" | "YEARLY" }) {
  const profile = await requireProfile()
  const userId = profile.id
  const goals = await db.goal.findMany({ where: { userId, type, status: { not: "ARCHIVED" } }, orderBy: [{ startDate: "desc" }, { createdAt: "desc" }] })
  const zone = "Asia/Kolkata"
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit" }).format(new Date())
  const title = type === "MONTHLY" ? "Monthly goals" : "Yearly goals"
  const done = goals.reduce((sum, goal) => sum + goal.checked.length, 0)
  const total = goals.reduce((sum, goal) => sum + goal.milestones.length, 0)
  return <>
    <div className="view-heading"><h1>{title}</h1><GoalComposer month={month} type={type} /></div>
    <ProgressSummary label={`Progress across ${title.toLowerCase()}`} done={done} total={total} unit="milestones" />
    <div className="goals-view">
      <section className="goal-groups" aria-label={title}>{goals.length ? goals.map(goal => <article key={goal.id} className="paper goal-card">
            <small>{new Intl.DateTimeFormat("en-IN", { timeZone: zone, year: "numeric", month: type === "MONTHLY" ? "long" : undefined }).format(goal.startDate)}</small>
            <h3>{goal.title}</h3><Milestones id={goal.id} items={goal.milestones} checked={goal.checked} />
          </article>) : <p className="paper">No {type.toLowerCase()} goals yet.</p>}</section></div>
  </>
}
