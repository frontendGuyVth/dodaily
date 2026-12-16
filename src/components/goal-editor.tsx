"use client"

import { useEffect, useId, useRef } from "react"
import type { Goal, GoalChange } from "@/lib/goal-changes"

export type GoalEditorState = { goal: Goal } & (
  { kind: "edit" | "delete" } | { kind: "rename" | "remove"; index: number }
)

export function GoalPeriodField({ monthly, period }: { monthly: boolean; period: string }) {
  return <label>{monthly ? "Month" : "Year"}
    <input name="period" type={monthly ? "month" : "number"} min={monthly ? "1900-01" : "1900"}
      max={monthly ? "9999-12" : "9999"} required defaultValue={period} />
  </label>
}

export function GoalEditor({ editor, monthly, onSave, onClose }: {
  editor: GoalEditorState; monthly: boolean; onSave: (change: GoalChange) => void; onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useEffect(() => { dialog.current?.showModal() }, [])
  const { goal } = editor
  const deleting = editor.kind === "delete" || editor.kind === "remove"
  const subject = "index" in editor ? "milestone" : "goal"
  const name = "index" in editor ? goal.milestones[editor.index] : goal.title
  const title = (deleting ? "Delete " : "Edit ") + subject
  return <dialog ref={dialog} className={deleting ? "create-dialog delete-dialog" : "create-dialog"}
    role={deleting ? "alertdialog" : "dialog"} aria-labelledby={heading}
    aria-describedby={deleting ? heading + "-message" : undefined} onClose={onClose}>
    <form className={deleting ? undefined : "fields"} onSubmit={event => {
      event.preventDefault()
      const form = event.currentTarget
      const data = new FormData(form)
      const text = String(data.get("title") ?? "").trim()
      if (!deleting && !text) {
        const input = form.elements.namedItem("title") as HTMLInputElement
        input.setCustomValidity("Enter a title.")
        input.reportValidity()
        return
      }
      switch (editor.kind) {
        case "edit": onSave({ kind: "edit", title: text, period: String(data.get("period")) }); break
        case "rename": onSave({ kind: "rename", index: editor.index, text }); break
        case "remove": onSave({ kind: "remove", index: editor.index }); break
        case "delete": onSave({ kind: "delete" }); break
      }
      dialog.current?.close()
    }}>
      <div className={deleting ? "delete-dialog-body" : "fields"}>
        <h2 id={heading}>{title}{deleting ? "?" : ""}</h2>
        {deleting ? <p id={heading + "-message"}><strong>{name}</strong><span>
          {editor.kind === "delete" ? "This goal and its milestones will be permanently deleted." : "This milestone will be permanently deleted."}
        </span></p> : <>
          <label>{subject === "goal" ? "Goal title" : "Milestone"}<input autoFocus required name="title"
            maxLength={200} defaultValue={name} onInput={event => event.currentTarget.setCustomValidity("")} /></label>
          {editor.kind === "edit" && <GoalPeriodField monthly={monthly} period={goal.period} />}
        </>}
      </div>
      <div className={deleting ? "delete-actions" : "task-edit-actions"}>
        <button type="button" className="cancel-delete" autoFocus={deleting} onClick={() => dialog.current?.close()}>Cancel</button>
        <button className={deleting ? "confirm-delete" : "action"}>{deleting ? title : "Save changes"}</button>
      </div>
    </form>
  </dialog>
}
