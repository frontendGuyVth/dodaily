import { Prisma, type Priority, type Status } from "@prisma/client"
import { measureWorkspace } from "@/lib/workspace-timing"
import { db } from "@/lib/db"
import { requireProfile, verifiedUser } from "@/lib/profile"

import { serializeTaskPage, taskPageQuery, type SelectedTask } from "@/lib/task-list"

const maxAttempts = 30
export const writeLimitMessage = "You're saving changes quickly. Try again in 10 seconds."

// The conditional upsert serializes simultaneous attempts for the same account.
// Resolve the profile in the same round trip as admission on the returning-user path.
function admission(uid: string, email: string) {
  return Prisma.sql`
    WITH profile AS (
      SELECT id FROM public.users WHERE "supabaseUid" = ${uid} AND email = ${email}
    ), admitted AS (
      INSERT INTO public.workspace_write_limits AS bucket ("userId", "windowStart", attempts)
      SELECT id, statement_timestamp(), 1 FROM profile
      ON CONFLICT ("userId") DO UPDATE SET
        attempts = CASE WHEN bucket."windowStart" <= EXCLUDED."windowStart" - interval '10 seconds'
                        THEN 1 ELSE bucket.attempts + 1 END,
        "windowStart" = CASE WHEN bucket."windowStart" <= EXCLUDED."windowStart" - interval '10 seconds'
                             THEN EXCLUDED."windowStart" ELSE bucket."windowStart" END
      WHERE bucket.attempts < ${maxAttempts} OR bucket."windowStart" <= EXCLUDED."windowStart" - interval '10 seconds'
      RETURNING "userId"
    )
  `
}

async function withWriteIdentity<T>(run: (gate: Prisma.Sql) => Promise<T[]>) {
  const user = await verifiedUser()
  const gate = admission(user.id, user.email)
  let [result] = await run(gate)
  if (!result) {
    await requireProfile()
    result = (await run(gate))[0]
  }
  return result
}

export async function claimWorkspaceWrite(): Promise<string | null> {
  const result = await withWriteIdentity(gate => measureWorkspace("db.admission", () =>
    db.$queryRaw<{ id: string; allowed: boolean }[]>`
      ${gate} SELECT profile.id, EXISTS (SELECT 1 FROM admitted) AS allowed FROM profile
    `))
  return result?.allowed ? result.id : null
}

// A retry with the same request ID acknowledges the existing task.
export async function createWorkspaceTask(id: string, title: string, priority: Priority) {
  const result = await withWriteIdentity(gate => measureWorkspace("db.admission-and-insert", () =>
    db.$queryRaw<((SelectedTask & { userId: string }) | { userId: string | null; id: null })[]>`
      ${gate}, inserted AS (
        INSERT INTO public.tasks (id, "userId", title, priority, "dueDate", "updatedAt")
        SELECT ${id}, admitted."userId", ${title}, ${priority}::"Priority",
          public.dodaily_day_start(timezone('UTC', statement_timestamp())), timezone('UTC', statement_timestamp())
        FROM admitted
        ON CONFLICT (id) DO NOTHING
        RETURNING id, title, notes, "rolloverCount", priority, status, "dueDate", "completedAt", "updatedAt"
      )
      SELECT admitted."userId", inserted.* FROM profile
      LEFT JOIN admitted ON admitted."userId" = profile.id
      LEFT JOIN inserted ON true
    `))
  if (!result?.userId) return writeLimitMessage
  const { userId } = result
  // A repeated request may have committed in a concurrent transaction.
  const row = result.id !== null ? result : await db.task.findFirst({
    where: { id, userId }, select: taskPageQuery().select,
  })
  return row ? serializeTaskPage([row]).tasks[0] : "Could not confirm the saved task. Please retry."
}

type TaskChange = { intent: "delete" } | { intent: "status"; status: Status } | {
  intent: "edit"; title: string; notes: string; dueDate: Date | null; priority: Priority; status: Status
}

export async function writeExistingTask(id: string, version: Date, change: TaskChange) {
  const today = Prisma.sql`public.dodaily_day_start(timezone('UTC', statement_timestamp()))`
  const closed = Prisma.sql`tasks.status = 'DONE' AND coalesce(tasks."completedAt", tasks."updatedAt") < ${today}`
  const where = Prisma.sql`tasks.id = ${id} AND tasks."userId" = admitted."userId"
    AND tasks."updatedAt" = ${version} AND NOT (${closed})`
  let mutation: Prisma.Sql
  if (change.intent === "delete") {
    mutation = Prisma.sql`DELETE FROM public.tasks USING admitted WHERE ${where}`
  } else {
    const details = change.intent === "edit" ? Prisma.sql`
      title = ${change.title}, notes = ${change.notes || null}, priority = ${change.priority}::"Priority",
      "rolloverCount" = CASE WHEN "dueDate" IS DISTINCT FROM ${change.dueDate}::timestamp THEN 0 ELSE "rolloverCount" END,
      "dueDate" = ${change.dueDate}::timestamp,` : Prisma.empty
    mutation = Prisma.sql`UPDATE public.tasks SET ${details}
      status = ${change.status}::"Status",
      "completedAt" = CASE WHEN ${change.status}::text = 'DONE' THEN
        coalesce("completedAt", timezone('UTC', statement_timestamp())) END,
      "updatedAt" = greatest(timezone('UTC', statement_timestamp()), "updatedAt" + interval '1 millisecond')
      FROM admitted WHERE ${where}`
  }
  const result = await withWriteIdentity(gate => measureWorkspace("db.admission-and-task-write", () =>
    db.$queryRaw<{ allowed: boolean; changed: boolean; closed: boolean }[]>`
      ${gate}, changed AS (${mutation} RETURNING tasks.id)
      SELECT EXISTS (SELECT 1 FROM admitted) AS allowed, EXISTS (SELECT 1 FROM changed) AS changed,
        CASE WHEN EXISTS (SELECT 1 FROM changed) THEN false ELSE EXISTS
          (SELECT 1 FROM public.tasks WHERE tasks.id = ${id} AND tasks."userId" = profile.id AND ${closed}) END AS closed
      FROM profile
    `))
  if (!result?.allowed) return writeLimitMessage
  if (result.closed) return "This task was completed on a previous day and is read-only."
  return result.changed ? null : "This task changed. Refresh the page before trying again."
}
