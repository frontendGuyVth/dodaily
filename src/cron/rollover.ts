import { db } from "@/lib/db"

export async function rollOverTasks() {
  // Closed days keep their historical scores. The streak trigger scores the new due day.
  return db.$executeRaw`
    UPDATE public.tasks
    SET "dueDate" = public.dodaily_day_start(timezone('UTC', statement_timestamp())),
        "rolloverCount" = "rolloverCount" + 1,
        "updatedAt" = greatest(date_trunc('milliseconds', timezone('UTC', statement_timestamp())), "updatedAt" + interval '1 millisecond')
    WHERE status <> 'DONE'
      AND "dueDate" < public.dodaily_day_start(timezone('UTC', statement_timestamp()))
  `
}
