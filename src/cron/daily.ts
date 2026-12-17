import { db } from "@/lib/db"
import { computeStreak, dayStart, isSuccessfulDay, istDay } from "@/lib/streak"
import { dailyMessage } from "@/emails/daily"
import { Prisma, type EmailType } from "@prisma/client"
import { Resend } from "resend"
import { z } from "zod"

const envelope = z.object({ from: z.string(), to: z.string(), subject: z.string(), html: z.string(), text: z.string() })

export async function runDailyEmails(type: EmailType, now = new Date()) {
  const { RESEND_API_KEY, EMAIL_FROM, APP_URL } = process.env
  if (!RESEND_API_KEY || !EMAIL_FROM || !APP_URL) throw new Error("Daily email settings are missing")
  const site = new URL(APP_URL)
  const resend = new Resend(RESEND_API_KEY)
  const day = istDay(now)
  const date = dayStart(day)
  let after: string | undefined
  const counts = { sent: 0, failed: 0 }

  for (;;) {
    const rows = await db.dailyStat.findMany({
      where: { date, totalTasks: { gt: 0 }, id: { gt: after }, user: {
        emailPrefs: true, emailLogs: { none: { date, type, sentAt: { not: null } } },
      } },
      orderBy: { id: "asc" }, take: 50,
      select: { id: true, userId: true, totalTasks: true, completedTasks: true, user: { select: { email: true } } },
    })
    if (!rows.length) break
    after = rows[rows.length - 1].id
    for (const row of rows) {
      const { userId, totalTasks: total, completedTasks: done } = row
      if (isSuccessfulDay({ total, done }) !== (type === "EOD")) continue
      try {
        const key = { userId_type_date: { userId, type, date } }
        let log = await db.emailLog.findUnique({ where: key })
        if (!log) {
          const history = type === "EOD" ? await db.dailyStat.findMany({
            where: { userId, date: { lt: date }, isSuccessful: true },
            select: { date: true, totalTasks: true, completedTasks: true },
          }) : []
          const days = history.filter(stat => isSuccessfulDay({ total: stat.totalTasks, done: stat.completedTasks }))
            .map(stat => istDay(stat.date))
          const streak = type === "EOD" ? computeStreak([...days, day], day).current : 0
          const message = await dailyMessage(type, total, done, streak, site)
          // Persist one immutable envelope before delivery, including for competing invocations.
          await db.emailLog.createMany({ data: { userId, type, date, payload: { from: EMAIL_FROM, to: row.user.email, ...message } }, skipDuplicates: true })
          log = await db.emailLog.findUniqueOrThrow({ where: key })
        }
        if (log.sentAt) continue
        const message = envelope.parse(log.payload)
        const recipient = await db.user.findUnique({ where: { id: userId }, select: { emailPrefs: true, email: true } })
        if (!recipient?.emailPrefs || recipient.email !== message.to) continue
        const response = await resend.emails.send(message, { idempotencyKey: `dodaily/${day}/${type}/${userId}` })
        if (response.error || !response.data?.id) throw new Error("Resend did not acknowledge delivery")
        const recorded = await db.emailLog.updateMany({
          where: { id: log.id, sentAt: null }, data: { sentAt: new Date(), payload: Prisma.DbNull },
        })
        counts.sent += recorded.count
      } catch {
        counts.failed++
      }
    }
  }
  return counts
}
