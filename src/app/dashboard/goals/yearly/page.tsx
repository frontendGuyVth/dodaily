import { GoalView } from "@/components/goal-view"

export const metadata = { title: "Yearly goals · DoDaily" }

export default function GoalsPage() {
  return <GoalView type="YEARLY" />
}
