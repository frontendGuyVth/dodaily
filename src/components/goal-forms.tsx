"use client"

import { useOptimistic, useState, useTransition, type FormEvent } from "react"
import { CreateDialog } from "./create-dialog"
import { ProgressSummary } from "./progress-summary"
import { createGoal, saveGoalChange } from "@/actions/goals"

import { Pencil, Trash2 } from "lucide-react"
import { applyGoalChange, type BoardChange, type Goal, type GoalChange } from "@/lib/goal-changes"
import { GoalEditor, GoalPeriodField, type GoalEditorState } from "./goal-editor"

export function GoalBoard({ type, month, initial }: { type: "MONTHLY" | "YEARLY"; month: string; initial: Goal[] }) {
  const [goals, update] = useOptimistic(initial, applyGoalChange)
  const [, start] = useTransition()
  const [pending, setPending] = useState(new Set<string>())
  const [errors, setErrors] = useState<{ key: string; text: string; retry?: () => void }[]>([])
  const [editor, setEditor] = useState<GoalEditorState | null>(null)
  const title = type === "MONTHLY" ? "Monthly goals" : "Yearly goals"
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", year: "numeric", month: type === "MONTHLY" ? "long" : undefined })
  function save(key: string, change: BoardChange, action: () => Promise<string>, success?: () => void) {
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
  function modify(goal: Goal, change: GoalChange, success?: () => void) {
    save(goal.id, { kind: "modify", goal, change }, () => saveGoalChange(goal.id, goal.version, change), success)
  }
  function addGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const id = crypto.randomUUID()
    data.set("requestId", id)
    const goal = { id, version: "", title: String(data.get("title")).trim(), period: String(data.get("period")),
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
          <GoalPeriodField monthly={type === "MONTHLY"} period={type === "MONTHLY" ? month : month.slice(0, 4)} />
          <label>Milestones · one per line<textarea required name="milestones" rows={3} placeholder={"Write my case study\nPublish my portfolio"} /></label>
          <button className="action">Create goal</button>
        </form>
      </CreateDialog>
    </div>
    {pending.size > 0 && <p role="status" className="save-notice">Saving goal changes…</p>}
    {errors.filter(error => error.retry).map(error => <p role="alert" key={error.key}>{error.text} <button className="quiet" onClick={error.retry}>Retry</button></p>)}
    <ProgressSummary label={`Progress across ${title.toLowerCase()}`} done={done} total={total} unit="milestones" />
    <section className="goal-groups" aria-label={title}>
      {goals.map(goal => {
        const busy = !goal.version || pending.has(goal.id)
        return <article key={goal.id} className="paper goal-card" aria-busy={busy}>
          <small>{date.format(new Date(goal.period + (type === "MONTHLY" ? "-01" : "-01-01") + "T00:00:00Z"))}</small>
          <div className="goal-item-row"><h3>{goal.title}</h3>
            <div className="goal-item-tools">
              <button className="quiet" aria-label={`Edit goal: ${goal.title}`} disabled={busy} onClick={() => setEditor({ kind: "edit", goal })}><Pencil size={16} /> Edit</button>
              <button className="task-danger icon-only" aria-label={`Delete goal: ${goal.title}`} disabled={busy} onClick={() => setEditor({ kind: "delete", goal })}><Trash2 size={16} /></button>
            </div>
          </div>
          <div className="goal-checklist">
            <p>{goal.checked.length} of {goal.milestones.length} milestones complete</p>
            {goal.milestones.map((item, index) => (
              <div className="goal-item-row" key={index}>
                <label><input type="checkbox" checked={goal.checked.includes(index)} disabled={busy}
                  onChange={event => modify(goal, { kind: "toggle", index, done: event.currentTarget.checked })} />{item}</label>
                <div className="goal-item-tools">
                  <button className="quiet" aria-label={`Edit milestone: ${item}`} disabled={busy}
                    onClick={() => setEditor({ kind: "rename", goal, index })}><Pencil size={15} /></button>
                  <button className="task-danger icon-only" aria-label={`Delete milestone: ${item}`} disabled={busy}
                    onClick={() => setEditor({ kind: "remove", goal, index })}><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
            <form className="milestone-add" onSubmit={event => {
              event.preventDefault()
              const form = event.currentTarget
              const text = String(new FormData(form).get("milestone")).trim()
              if (!text) return
              modify(goal, { kind: "append", text }, () => form.reset())
            }}><input aria-label="New milestone" placeholder="New milestone" name="milestone" maxLength={200}
              required readOnly={pending.has(goal.id)} /><button className="quiet" disabled={busy}>Add</button></form>
            {errors.filter(error => error.key === goal.id || error.key.startsWith(goal.id + ":"))
              .map(error => <p key={error.key} role="alert">{error.text}</p>)}
          </div>
        </article>
      })}
      {!goals.length && <div className="paper empty"><h3>No {title.toLowerCase()} yet</h3><p>Add a goal and choose the milestones you want to complete.</p></div>}
    </section>
    {editor && <GoalEditor editor={editor} monthly={type === "MONTHLY"} onClose={() => setEditor(null)}
      onSave={change => modify(editor.goal, change)} />}
  </>
}
