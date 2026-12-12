"use client"

import { createContext, useContext, useEffect, useOptimistic, useState, useTransition, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { dayStart, istDay } from "@/lib/streak"
import { saveTask } from "@/actions/tasks"
import type { TaskRow } from "@/lib/task-list"

type VisibleTask = TaskRow & { saving?: boolean }
type Change = { id: string; row: TaskRow | null }
function applyChange(rows: VisibleTask[], change: Change): VisibleTask[] {
  if (!change.row) return rows.filter(task => task.id !== change.id)
  const row = { ...change.row, saving: true }
  return rows.some(task => task.id === row.id)
    ? rows.map(task => task.id === row.id ? row : task)
    : [row, ...rows]
}
function todayCounts(rows: TaskRow[], day: string) {
  const today = rows.filter(task => task.date === day)
  const picks = today.filter(task => task.isTop3)
  return { total: today.length, done: today.filter(task => task.status === "DONE").length,
    selected: picks.length, selectedDone: picks.filter(task => task.status === "DONE").length }

}

type Workspace = {
  rows: VisibleTask[]; day: string; done: number; total: number; selected: number; selectedDone: number
  save: (data: FormData, change: Change, onError?: () => void) => void
}
const Context = createContext<Workspace | null>(null)
export function useTasks() {
  const value = useContext(Context)
  if (!value) throw new Error("Task controls require a workspace")
  return value
}

export function TaskWorkspace({ tasks, day, done = 0, total = 0, selected = 0, selectedDone = 0, children }: {
  tasks: TaskRow[]; day: string; done?: number; total?: number; selected?: number; selectedDone?: number; children: ReactNode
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
  const [rows, update] = useOptimistic<VisibleTask[], Change>(tasks, applyChange)
  const [, start] = useTransition()
  const [errors, setErrors] = useState<{ id: string; message: string; retry?: () => void }[]>([])
  function save(data: FormData, change: Change, onError?: () => void) {
    setErrors(previous => previous.filter(error => error.id !== change.id))
    start(async () => {
      update(change)
      let message: string | null
      try { message = await saveTask(data) }
      catch { message = "Could not reach the server." }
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
    selected: selected + preview.selected - baseline.selected, selectedDone: selectedDone + preview.selectedDone - baseline.selectedDone,
    total: total + preview.total - baseline.total, done: done + preview.done - baseline.done }}>
    {errors.map(error => <p key={error.id} role="alert">{error.message} {error.retry && <button className="quiet" onClick={error.retry}>Retry</button>}</p>)}
    {children}
  </Context.Provider>
}
