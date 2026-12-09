"use client"

import { CreateDialog } from "@/components/create-dialog"
import { useState, useTransition } from "react"
import { createGoal, updateChecklist } from "@/actions/goals"

function useGoalChange() {
  const [pending, start] = useTransition()
  const [error, setError] = useState("")
  function save(action: () => Promise<string>, success?: () => void) {
    setError("")
    start(async () => {
      try {
        const message = await action()
        setError(message)
        if (!message) success?.()
      } catch {
        setError("Unable to save. Please try again.")
      }
    })
  }
  return { pending, error, save }
}

type GoalPeriod = { month: string; type: "MONTHLY" | "YEARLY" }

export function GoalComposer(props: GoalPeriod) {
  const title = props.type === "MONTHLY" ? "Add monthly goal" : "Add yearly goal"
  return <CreateDialog title={title}><GoalForm {...props} /></CreateDialog>
}

function GoalForm({ month, type }: GoalPeriod) {
  const { pending, error, save } = useGoalChange()
  return <form className="fields goal-form" aria-busy={pending} onSubmit={event => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    save(() => createGoal(data), () => form.closest("dialog")?.close())
  }}>
    <label>Goal title<input autoFocus required name="title" maxLength={200} placeholder="Finish my portfolio" /></label>
    <input name="type" type="hidden" value={type} />
      <label>{type === "MONTHLY" ? "Month" : "Year"}{type === "MONTHLY"
        ? <input key="month" name="period" type="month" required defaultValue={month} />
        : <input key="year" name="period" type="number" min="1900" max="9999" required defaultValue={month.slice(0,4)} />}</label>
    <label>Milestones · one per line<textarea required name="milestones" rows={3} placeholder={"Write my case study\nPublish my portfolio"} /></label>
    <button className="action" disabled={pending}>{pending ? "Creating…" : "Create goal"}</button>
    {error && <p role="alert">{error}</p>}
  </form>
}

export function Milestones({ id, items, checked }: { id: string; items: string[]; checked: number[] }) {
  const { pending, error, save } = useGoalChange()
  return <div className="goal-checklist" aria-busy={pending}>
    <p>{checked.length} of {items.length} milestones complete</p>
    {items.map((item, index) => <label key={index}><input type="checkbox" checked={checked.includes(index)} disabled={pending}
      onChange={event => { const done = event.target.checked; save(() => updateChecklist(id, index, done)) }} />{item}</label>)}
    <form className="milestone-add" onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      const text = String(new FormData(form).get("milestone"))
      save(() => updateChecklist(id, text, false), () => form.reset())
    }}><input aria-label="New milestone" placeholder="New milestone" name="milestone" maxLength={200} required /><button className="quiet" disabled={pending}>Add</button></form>
    {error && <p role="alert">{error}</p>}
  </div>
}
