BEGIN;
ALTER TABLE public."emailLogs"
  ADD COLUMN IF NOT EXISTS payload jsonb,
  ALTER COLUMN "sentAt" DROP NOT NULL,
  ALTER COLUMN "sentAt" DROP DEFAULT;
CREATE INDEX IF NOT EXISTS "dailyStats_date_id_idx" ON public."dailyStats"(date, id);
COMMIT;
