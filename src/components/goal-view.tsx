import { readWorkspaceView } from "@/lib/profile"
import { db } from "@/lib/db"
import { GoalBoard } from "@/components/goal-forms"

export async function GoalView({ type }: { type: "MONTHLY" | "YEARLY" }) {
  const { goals } = await readWorkspaceView("db.goal-view", supabaseUid => db.user.findUnique({
    where: { supabaseUid }, relationLoadStrategy: "join",
    select: {
      email: true,
      goals: {
        where: { type, status: { not: "ARCHIVED" } },
        orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
        select: { id: true, title: true, startDate: true, milestones: true, checked: true },
      },
    },
  }))
  const zone = "Asia/Kolkata"
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit" }).format(new Date())
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: type === "MONTHLY" ? "2-digit" : undefined })
  return <GoalBoard type={type} month={month} initial={goals.map(({ startDate, ...goal }) => ({ ...goal, period: date.format(startDate) }))} />
}
