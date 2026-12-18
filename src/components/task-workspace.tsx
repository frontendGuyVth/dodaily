"use client"

import { createContext, startTransition, useContext, useEffect, useOptimistic, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { dayStart, istDay } from "@/lib/streak"
import { applyTaskChange } from "@/lib/optimistic-task"
import { saveTask } from "@/actions/tasks"
import type { TaskRow } from "@/lib/task-list"

type VisibleTask = TaskRow & { saving?: boolean }
type Change = { id: string; version: string | null; row: TaskRow | null }
function todayCounts(rows: TaskRow[], day: string) {
  const today = rows.filter(task => task.date === day)
  return { total: today.length, done: today.filter(task => task.status === "DONE").length }
}

type Workspace = {
  rows: VisibleTask[]; day: string; done: number; total: number
  save: (data: FormData, change: Change, onError?: () => void) => void
}
const Context = createContext<Workspace | null>(null)
export function useTasks() {
  const value = useContext(Context)
  if (!value) throw new Error("Task controls require a workspace")
  return value
}

export function TaskWorkspace({ tasks, day, done = 0, total = 0, children }: {
  tasks: TaskRow[]; day: string; done?: number; total?: number; children: ReactNode
}) {
  const router = useRouter()
  useEffect(() => {
    function refreshAfterMidnight() {
      if (document.visibilityState === "visible" && istDay(new Date()) !== day) router.refresh()
    }
    const midnight = dayStart(day).getTime() + 86_400_000
    const timeout = window.setTimeout(refreshAfterMidnight, Math.max(0, midnight - Date.now() + 1))
    document.addEventListener("visibilitychange", refreshAfterMidnight)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener("visibilitychange", refreshAfterMidnight)
    }
  }, [day, router])
  // Keep the committed row interactive while the background refresh replaces this overlay.
  const [confirmed, acknowledge] = useOptimistic(tasks, (base: TaskRow[], saved: TaskRow) =>
    base.some(task => task.id === saved.id) ? base : [saved, ...base])
  const [rows, update] = useOptimistic<VisibleTask[], Change>(confirmed, applyTaskChange)
  const [writesInFlight, setWritesInFlight] = useState(0)
  const [errors, setErrors] = useState<{ id: string; message: string; retry?: () => void }[]>([])
  function save(data: FormData, change: Change, onError?: () => void) {
    setErrors(previous => previous.filter(error => error.id !== change.id))
    setWritesInFlight(count => count + 1)
    startTransition(async () => {
      update(change)
      let message: string | null
      try {
        const result = await saveTask(data)
        if (result && typeof result !== "string") {
          startTransition(() => {
            acknowledge(result)
            router.refresh()
          })
          return
        }
        message = result
      }
      catch { message = "Could not reach the server." }
      finally { setWritesInFlight(count => count - 1) }
      if (message) {
        onError?.()
        const title = change.row?.title ?? tasks.find(task => task.id === change.id)?.title
        const retry = data.get("intent") === "create" ? () => save(data, change) : undefined
        setErrors(previous => [...previous, { id: change.id, message: (title ? title + " — " : "") + message, retry }])
      }
    })
  }
  const baseline = todayCounts(tasks, day)
  const preview = todayCounts(rows, day)
  return <Context.Provider value={{ rows, day, save,
    total: total + preview.total - baseline.total, done: done + preview.done - baseline.done }}>
    {writesInFlight > 0 && <p role="status" className="save-notice">Saving task changes…</p>}
    {errors.map(error => <p key={error.id} role="alert">{error.message} {error.retry && <button className="quiet" onClick={error.retry}>Retry</button>}</p>)}
    {children}
  </Context.Provider>
}
