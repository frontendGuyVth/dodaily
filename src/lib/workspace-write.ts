import { Prisma, type Status } from "@prisma/client"
import { measureWorkspace } from "@/lib/workspace-timing"
import { db } from "@/lib/db"
import { requireProfile, verifiedUser } from "@/lib/profile"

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

// Returning a profile row even on a conflict distinguishes a stale version from missing setup.
export async function writeTaskStatus(id: string, version: Date, status: Status) {
  const result = await withWriteIdentity(gate => measureWorkspace("db.admission-and-status", () =>
    db.$queryRaw<{ allowed: boolean; changed: boolean }[]>`
      ${gate}, changed AS (
        UPDATE public.tasks SET status = ${status}::"Status",
          "completedAt" = CASE WHEN ${status}::text = 'DONE' THEN COALESCE("completedAt", timezone('UTC', statement_timestamp())) END,
          "updatedAt" = GREATEST(timezone('UTC', statement_timestamp()), "updatedAt" + interval '1 millisecond')
        FROM admitted
        WHERE tasks.id = ${id} AND tasks."userId" = admitted."userId" AND tasks."updatedAt" = ${version}
        RETURNING tasks.id
      )
      SELECT EXISTS (SELECT 1 FROM admitted) AS allowed, EXISTS (SELECT 1 FROM changed) AS changed FROM profile
    `))
  if (!result?.allowed) return writeLimitMessage
  return result.changed ? null : "This task changed. Refresh the page before trying again."
}
