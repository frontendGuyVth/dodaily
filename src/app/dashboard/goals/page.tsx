import { GoalView } from "@/components/goal-view"

export const metadata = { title: "Monthly goals · DoDaily" }

export default function GoalsPage() {
  return <GoalView type="MONTHLY" />
}
