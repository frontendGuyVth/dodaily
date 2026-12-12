"use client"

import { CreateDialog } from "@/components/create-dialog"
import { Check, ChevronDown, Pencil, Star, Trash2 } from "lucide-react"
import { useId, useRef, useState, type FormEvent } from "react"
import type { TaskRow } from "@/lib/task-list"
import { useTasks } from "@/components/task-workspace"

export function QuickAdd() {
  return <CreateDialog title="Add task"><TaskComposer /></CreateDialog>
}

function TaskComposer() {
  const { save, day } = useTasks()
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const id = crypto.randomUUID()
    data.set("requestId", id)
    data.set("intent", "create")
    const title = String(data.get("title")).trim()
    if (!title) { form.querySelector("input")?.focus(); return }
    const priority = data.get("priority")
    save(data, { id, row: { id, title, priority: priority === "HIGH" || priority === "LOW" ? priority : "MEDIUM",
      isTop3: false, notes: null, date: day, status: "TODO", version: "" } })
    form.reset()
    form.closest("dialog")?.close()
  }
  return <form className="quick-add" onSubmit={add}>
    <label htmlFor="quick-title">Add a task for today</label>
    <div><input autoFocus id="quick-title" name="title" maxLength={200} required placeholder="What needs doing?" /></div>
    <div className="quick-options">
      <label>Priority<select name="priority" defaultValue="MEDIUM"><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>
    </div>
    <button className="action">Add task</button>
  </form>
}

type TaskStatus = TaskRow["status"]
const statusLabels = { TODO: "To do", IN_PROGRESS: "In progress", DONE: "Done" } satisfies Record<TaskStatus, string>

function isTaskStatus(value: string): value is TaskStatus {
  return Object.hasOwn(statusLabels, value)
}

export function TaskList() {
  const { rows: tasks } = useTasks()
  if (!tasks.length) return <div className="paper empty">No tasks yet. Add your first task above.</div>
  return <ul className="task-list">{tasks.map(task => <TaskItem key={task.id} task={task} busy={Boolean(task.saving)} />)}</ul>
}

function TaskItem({ task, busy }: { task: TaskRow; busy: boolean }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<TaskRow | null>(null)
  const { save, day, selected } = useTasks()
  const status = task.status
  const checked = status === "DONE"
  const confirmation = useRef<HTMLDialogElement>(null)
  const confirmationId = useId()
  function changeStatus(next: TaskStatus) {
    const data = new FormData()
    data.set("status", next)
    change("status", data)
  }
  function change(intent: "status" | "delete" | "edit" | "focus", data = new FormData()) {
    data.set("intent", intent)
    data.set("id", task.id)
    data.set("version", task.version)
    const next = { ...task }
    const value = String(data.get("status"))
    if (isTaskStatus(value)) next.status = value
    if (intent === "focus") next.isTop3 = data.get("selected") === "yes"
    if (intent === "edit") {
      next.title = String(data.get("title")).trim()
      next.notes = String(data.get("notes")) || null
      next.date = String(data.get("date"))
      if (next.date !== task.date) next.isTop3 = false
      const priority = data.get("priority")
      if (priority === "LOW" || priority === "MEDIUM" || priority === "HIGH") next.priority = priority
    }
    setDraft(null)
    save(data, { id: task.id, row: intent === "delete" ? null : next }, () => {
      if (intent === "edit") { setDraft(next); setEditing(true) }
    })
    setEditing(false)
  }
  function requestDelete() {
    confirmation.current?.showModal()
  }
  function confirmDelete() {
    confirmation.current?.close()
    change("delete")
  }
  return <li className="paper task-row">
    <div className="task-summary">
      <label className="completion-control">
        <input type="checkbox" aria-label={`Mark ${task.title} ${checked ? "incomplete" : "complete"}`}
          checked={checked} disabled={busy || editing} onChange={() => changeStatus(checked ? "TODO" : "DONE")} />
        <span aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
      </label>
      <div className="task-copy"><strong className={checked ? "completed-title" : undefined}>{task.title}</strong><p>{task.priority.toLowerCase()} priority · {task.date || "No due date"}</p></div>
      <div className="task-tools">
        {task.date === day && <button type="button" className="focus-pick" aria-pressed={task.isTop3}
          aria-label={`Top 3 for ${task.title}`} disabled={busy || editing || (!task.isTop3 && selected >= 3)}
          onClick={() => {
            const data = new FormData()
            data.set("selected", task.isTop3 ? "no" : "yes")
            change("focus", data)
          }}><Star size={16} fill={task.isTop3 ? "currentColor" : "none"} aria-hidden="true" />Top 3</button>}
        <span className="stage-badge inline-stage" data-stage={status}>
        <select aria-label={`Status for ${task.title}`} value={status} disabled={busy || editing}
          onChange={event => {
            const value = event.currentTarget.value
            if (isTaskStatus(value)) changeStatus(value)
          }}>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select><ChevronDown size={13} aria-hidden="true" />
      </span>
      <button className="quiet" disabled={busy} aria-expanded={editing} onClick={() => { setDraft(null); setEditing(!editing) }}><Pencil size={15} aria-hidden="true" />{editing ? "Close" : "Edit"}</button>
      {!editing && <button type="button" className="task-danger icon-only" title="Delete task" aria-label={`Delete ${task.title}`} disabled={busy} aria-haspopup="dialog" onClick={requestDelete}><Trash2 size={17} aria-hidden="true" /></button>}
      </div>
    </div>
    {editing && <form className="fields task-edit" onSubmit={event => { event.preventDefault(); void change("edit", new FormData(event.currentTarget)) }}>
      <label>Title<input name="title" required maxLength={200} defaultValue={draft?.title ?? task.title} /></label>
      <label>Notes<textarea name="notes" maxLength={5000} defaultValue={(draft ?? task).notes ?? ""} /></label>
      <label>Due date (IST)<input type="date" name="date" defaultValue={draft?.date ?? task.date} /></label>
      <label>Priority<select name="priority" defaultValue={draft?.priority ?? task.priority}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>
      <fieldset className="stage-picker">
        <legend>Status</legend>
        {Object.entries(statusLabels).map(([value, label]) => <label key={value} data-stage={value}>
          <input type="radio" name="status" value={value} defaultChecked={(draft ?? task).status === value} />
          <span>{label}</span>
        </label>)}
      </fieldset>
      <div className="task-edit-actions">
        <button type="button" className="task-danger" disabled={busy} aria-haspopup="dialog" onClick={requestDelete}><Trash2 size={16} aria-hidden="true" />Delete task</button>
        <button type="submit" className="action" disabled={busy}><Check size={17} aria-hidden="true" />Save changes</button>
      </div>
    </form>}
    <dialog className="create-dialog delete-dialog" ref={confirmation} role="alertdialog"
      aria-labelledby={confirmationId} aria-describedby={confirmationId + "-description"}
      onCancel={event => { if (busy) event.preventDefault() }}>
      <div className="delete-dialog-body"><span className="delete-symbol"><Trash2 size={22} aria-hidden="true" /></span>
      <h2 id={confirmationId}>Delete task?</h2>
      <p id={confirmationId + "-description"}><strong>{task.title}</strong><span>This task will be permanently deleted.</span></p>
      </div>
      <div className="delete-actions">
        <button className="cancel-delete" autoFocus disabled={busy} onClick={() => confirmation.current?.close()}>Cancel</button>
        <button className="confirm-delete" disabled={busy} onClick={confirmDelete}>{busy ? "Deleting…" : "Delete task"}</button>
      </div>
    </dialog>
  </li>
}
