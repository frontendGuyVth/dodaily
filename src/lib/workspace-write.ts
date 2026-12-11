import { db } from "@/lib/db"
import { requireProfile, verifiedUser } from "@/lib/profile"

const maxAttempts = 30
export const writeLimitMessage = "You're saving changes quickly. Try again in 10 seconds."

// The conditional upsert serializes simultaneous attempts for the same account.
// Resolve the profile in the same round trip as admission on the returning-user path.
async function claim(uid: string, email: string) {
  const [result] = await db.$queryRaw<{ id: string; allowed: boolean }[]>`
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
    SELECT profile.id, EXISTS (SELECT 1 FROM admitted) AS allowed FROM profile
  `
  return result
}

export async function claimWorkspaceWrite(): Promise<string | null> {
  const user = await verifiedUser()
  let result = await claim(user.id, user.email)
  if (!result) {
    await requireProfile()
    result = await claim(user.id, user.email)
  }
  return result?.allowed ? result.id : null
}
