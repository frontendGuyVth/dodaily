import { rollOverTasks } from "@/cron/rollover"
import { runDailyEmails } from "@/cron/daily"
import { timingSafeEqual } from "node:crypto"

export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function GET(request: Request, context: { params: Promise<{ job: string }> }) {
  const secret = process.env.CRON_SECRET
  const actual = Buffer.from(request.headers.get("authorization") ?? "")
  const expected = Buffer.from(`Bearer ${secret}`)
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return new Response("Unauthorized", { status: 401 })
  }
  const { job } = await context.params
  if (job === "rollover") return Response.json({ moved: await rollOverTasks() })
  if (job !== "midday" && job !== "eod") return new Response("Unknown job", { status: 404 })
  const result = await runDailyEmails(job === "midday" ? "MIDDAY" : "EOD")
  return Response.json(result, { status: result.failed ? 503 : 200 })
}
