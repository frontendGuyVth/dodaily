export type Checklist = { milestones: string[]; checked: number[] }
export type Goal = Checklist & { id: string; title: string; period: string; version: string }
export type ChecklistChange =
  | { kind: "append"; text: string }
  | { kind: "toggle"; index: number; done: boolean }
  | { kind: "rename"; index: number; text: string }
  | { kind: "remove"; index: number }

export type GoalChange = ChecklistChange | { kind: "edit"; title: string; period: string } | { kind: "delete" }

export function changeChecklist({ milestones, checked }: Checklist, change: ChecklistChange): Checklist {
  if (change.kind === "append") return { checked, milestones: [...milestones, change.text] }
  const index = change.index
  if (!Number.isInteger(index) || index < 0 || index >= milestones.length) throw new Error("Unknown milestone")
  if (change.kind === "rename") return { checked, milestones: milestones.map((text, i) => i === index ? change.text : text) }
  if (change.kind === "remove") return {
    milestones: milestones.filter((_, i) => i !== index),
    checked: checked.filter(i => i !== index).map(i => i > index ? i - 1 : i),
  }
  const next = new Set(checked)
  if (change.done) next.add(index)
  else next.delete(index)
  return { milestones, checked: [...next] }
}

export function goalPeriod(type: "MONTHLY" | "YEARLY", period: string) {
  const valid = type === "MONTHLY" ? /^\d{4}-(0[1-9]|1[0-2])$/ : /^\d{4}$/
  if (!valid.test(period)) return null
  const [year, month] = period.split("-").map(Number)
  if (year < 1900) return null
  const offset = 330 * 60_000
  return {
    startDate: new Date(Date.UTC(year, (month || 1) - 1, 1) - offset),
    endDate: new Date(Date.UTC(year, month || 12, 1) - offset - 1),
  }
}

export type BoardChange = { kind: "create"; goal: Goal } | { kind: "modify"; goal: Goal; change: GoalChange }

export function applyGoalChange(goals: Goal[], update: BoardChange): Goal[] {
  if (update.kind === "create") {
    return goals.some(goal => goal.id === update.goal.id) ? goals : [update.goal, ...goals]
  }
  const { change } = update
  return goals.flatMap(goal => {
    if (goal.id !== update.goal.id || goal.version !== update.goal.version) return [goal]
    if (change.kind === "delete") return []
    if (change.kind === "edit") return [{ ...goal, title: change.title, period: change.period }]
    return [{ ...goal, ...changeChecklist(goal, change) }]
  })
}
