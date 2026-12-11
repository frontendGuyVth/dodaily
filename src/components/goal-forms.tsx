"use client"

import { useMemo, useOptimistic, useState, useTransition, type FormEvent } from "react"
import { CreateDialog } from "./create-dialog"
import { ProgressSummary } from "./progress-summary"
import { createGoal, updateChecklist } from "@/actions/goals"

type Goal = { id: string; title: string; period: string; milestones: string[]; checked: number[] }
type Change =
  | { kind: "create"; goal: Goal }
  | { kind: "append"; id: string; at: number; text: string }
  | { kind: "toggle"; id: string; index: number; done: boolean }

function applyChange(goals: Goal[], change: Change): Goal[] {
  if (change.kind === "create") {
    return goals.some(goal => goal.id === change.goal.id) ? goals : [change.goal, ...goals]
  }
  return goals.map(goal => {
    if (goal.id !== change.id) return goal
    if (change.kind === "append") {
      return goal.milestones.length === change.at
        ? { ...goal, milestones: [...goal.milestones, change.text] } : goal
    }
    const checked = new Set(goal.checked)
    if (change.done) checked.add(change.index)
    else checked.delete(change.index)
    return { ...goal, checked: [...checked] }
  })
}

export function GoalBoard({ type, month, initial }: { type: "MONTHLY" | "YEARLY"; month: string; initial: Goal[] }) {
  const savedGoals = useMemo(() => new Map(initial.map(goal => [goal.id, goal])), [initial])
  const [goals, update] = useOptimistic(initial, applyChange)
  const [, start] = useTransition()
  const [pending, setPending] = useState(new Set<string>())
  const [errors, setErrors] = useState<{ key: string; text: string; retry?: () => void }[]>([])
  const title = type === "MONTHLY" ? "Monthly goals" : "Yearly goals"
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", year: "numeric", month: type === "MONTHLY" ? "long" : undefined })
  function save(key: string, change: Change, action: () => Promise<string>, success?: () => void) {
    setPending(ids => new Set(ids).add(key))
    setErrors(errors => errors.filter(error => error.key !== key))
    start(async () => {
      update(change)
      let message: string
      try { message = await action() }
      catch { message = "Unable to save. Please try again." }
      if (message) {
        const retry = change.kind === "create" ? () => save(key, change, action) : undefined
        const text = change.kind === "create" ? change.goal.title + " — " + message : message
        setErrors(errors => [...errors, { key, text, retry }])
      }
      else success?.()
      setPending(ids => { const next = new Set(ids); next.delete(key); return next })
    })
  }
  function addGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const id = crypto.randomUUID()
    data.set("requestId", id)
    const goal = { id, title: String(data.get("title")).trim(), period: String(data.get("period")),
      milestones: String(data.get("milestones")).split(/\r?\n/).map(text => text.trim()).filter(Boolean), checked: [] }
    if (!goal.title || !goal.milestones.length) {
      const field = form.elements.namedItem(goal.title ? "milestones" : "title")
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        field.setCustomValidity("Enter at least one non-blank line.")
        field.reportValidity()
        field.setCustomValidity("")
      }
      return
    }
    save("create:" + id, { kind: "create", goal }, () => createGoal(data))
    form.closest("dialog")?.close()
  }
  const total = goals.reduce((sum, goal) => sum + goal.milestones.length, 0)
  const done = goals.reduce((sum, goal) => sum + goal.checked.length, 0)
  return <>
    <div className="view-heading"><h1>{title}</h1>
      <CreateDialog title={type === "MONTHLY" ? "Add monthly goal" : "Add yearly goal"}>
        <form className="fields goal-form" onSubmit={addGoal}>
          <label>Goal title<input autoFocus required name="title" maxLength={200} placeholder="Finish my portfolio" /></label>
          <input name="type" type="hidden" value={type} />
            <label>{type === "MONTHLY" ? "Month" : "Year"}{type === "MONTHLY"
              ? <input key="month" name="period" type="month" min="1900-01" max="9999-12" required defaultValue={month} />
              : <input key="year" name="period" type="number" min="1900" max="9999" required defaultValue={month.slice(0,4)} />}</label>
          <label>Milestones · one per line<textarea required name="milestones" rows={3} placeholder={"Write my case study\nPublish my portfolio"} /></label>
          <button className="action">Create goal</button>
        </form>
      </CreateDialog>
    </div>
    {errors.filter(error => error.retry).map(error => <p role="alert" key={error.key}>{error.text} <button className="quiet" onClick={error.retry}>Retry</button></p>)}
    <ProgressSummary label={`Progress across ${title.toLowerCase()}`} done={done} total={total} unit="milestones" />
    <section className="goal-groups" aria-label={title}>
      {goals.map(goal => {
        const saved = savedGoals.get(goal.id)
        return <article key={goal.id} className="paper goal-card">
          <small>{date.format(new Date(goal.period + (type === "MONTHLY" ? "-01" : "-01-01") + "T00:00:00Z"))}</small>
          <h3>{goal.title}</h3>
          <div className="goal-checklist">
            <p>{goal.checked.length} of {goal.milestones.length} milestones complete</p>
            {goal.milestones.map((item, index) => {
              const key = goal.id + ":" + index
              return <label key={index}><input type="checkbox" checked={goal.checked.includes(index)}
                disabled={!saved || index >= saved.milestones.length || pending.has(key)}
                onChange={event => {
                  const done = event.currentTarget.checked
                  save(key, { kind: "toggle", id: goal.id, index, done }, () => updateChecklist(goal.id, index, done))
                }} />{item}</label>
            })}
            <form className="milestone-add" onSubmit={event => {
              event.preventDefault()
              const form = event.currentTarget
              const text = String(new FormData(form).get("milestone")).trim()
              if (!text) return
              save(goal.id, { kind: "append", id: goal.id, at: goal.milestones.length, text },
                () => updateChecklist(goal.id, text, false), () => form.reset())
            }}><input aria-label="New milestone" placeholder="New milestone" name="milestone" maxLength={200}
              required readOnly={pending.has(goal.id)} /><button className="quiet" disabled={!saved || pending.has(goal.id)}>Add</button></form>
            {errors.filter(error => error.key === goal.id || error.key.startsWith(goal.id + ":"))
              .map(error => <p key={error.key} role="alert">{error.text}</p>)}
          </div>
        </article>
      })}
      {!goals.length && <p className="paper">No {title.toLowerCase()} yet.</p>}
    </section>
  </>
}
