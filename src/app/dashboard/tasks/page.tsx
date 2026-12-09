import { loadTaskList } from "@/lib/task-list"
import { requireProfile } from "@/lib/profile"
import { QuickAdd, TaskList } from "@/components/task-forms"

export const metadata = { title: "Your tasks · DoDaily" }

export default async function TasksPage() {
  const { id: userId } = await requireProfile()
  const { tasks } = await loadTaskList(userId)
  return <>
    <div className="view-heading"><h1>Your tasks</h1><QuickAdd /></div>
    <TaskList tasks={tasks} />
  </>
}
