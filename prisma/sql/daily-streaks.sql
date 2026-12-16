-- Install daily streak scoring on an existing application schema. All changes commit together.
BEGIN;
LOCK TABLE public.tasks IN SHARE ROW EXCLUSIVE MODE;
DROP TRIGGER IF EXISTS dodaily_task_stats ON public.tasks;
DROP TRIGGER IF EXISTS dodaily_score ON public."dailyStats";

-- Prisma stores UTC instants as timestamp without time zone. Use the UTC instant
-- corresponding to midnight in Kolkata as the dailyStats key.
CREATE OR REPLACE FUNCTION public.dodaily_day_start(ts timestamp) RETURNS timestamp
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT date_trunc('day', ts + interval '5 hours 30 minutes') - interval '5 hours 30 minutes'
$$;

CREATE OR REPLACE FUNCTION public.dodaily_score_day() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW."isSuccessful" := NEW."totalTasks" > 0 AND
    NEW."completedTasks" * 2 >= NEW."totalTasks";
  RETURN NEW;
END $$;
CREATE TRIGGER dodaily_score BEFORE INSERT OR UPDATE OF "totalTasks", "completedTasks"
ON public."dailyStats" FOR EACH ROW EXECUTE FUNCTION public.dodaily_score_day();

-- Backfill existing dated tasks. Finishing an overdue task cannot earn a past day.
WITH items AS (
  SELECT "userId", public.dodaily_day_start("dueDate") AS day,
    status = 'DONE' AND coalesce("completedAt", "updatedAt") < public.dodaily_day_start("dueDate") + interval '1 day' AS done
  FROM public.tasks WHERE "dueDate" IS NOT NULL
)
INSERT INTO public."dailyStats" (id, "userId", date, "totalTasks", "completedTasks")
SELECT gen_random_uuid()::text, "userId", day, count(*), count(*) FILTER (WHERE done)
FROM items GROUP BY "userId", day
ON CONFLICT ("userId", date) DO NOTHING;

-- Re-score existing snapshots from the counts recorded at the time.
UPDATE public."dailyStats" SET "isSuccessful" = ("totalTasks" > 0 AND "completedTasks" * 2 >= "totalTasks")
WHERE "isSuccessful" IS DISTINCT FROM ("totalTasks" > 0 AND "completedTasks" * 2 >= "totalTasks");

CREATE OR REPLACE FUNCTION public.dodaily_task_stats() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  today timestamp := public.dodaily_day_start(timezone('UTC', statement_timestamp()));
  before_day timestamp;
  after_day timestamp;
  before_done integer := 0;
  after_done integer := 0;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    before_day := public.dodaily_day_start(OLD."dueDate");
    before_done := (OLD.status = 'DONE')::integer;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    after_day := public.dodaily_day_start(NEW."dueDate");
    after_done := (NEW.status = 'DONE')::integer;
  END IF;
  -- Closed days are snapshots. UPDATE acquires the per-account/day row lock.
  IF before_day >= today AND TG_OP = 'UPDATE' AND before_day = after_day AND OLD."userId" = NEW."userId" THEN
    IF before_done <> after_done THEN
      UPDATE public."dailyStats" SET
        "completedTasks" = "completedTasks" + after_done - before_done
      WHERE "userId" = NEW."userId" AND date = after_day;
    END IF;
    RETURN NULL;
  END IF;
  IF before_day >= today THEN
    UPDATE public."dailyStats" SET "totalTasks" = "totalTasks" - 1,
      "completedTasks" = "completedTasks" - before_done
    WHERE "userId" = OLD."userId" AND date = before_day;
  END IF;
  IF after_day >= today THEN
    INSERT INTO public."dailyStats" AS d (id, "userId", date, "totalTasks", "completedTasks")
    VALUES (gen_random_uuid()::text, NEW."userId", after_day, 1, after_done)
    ON CONFLICT ("userId", date) DO UPDATE SET "totalTasks" = d."totalTasks" + 1,
      "completedTasks" = d."completedTasks" + excluded."completedTasks";
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER dodaily_task_stats AFTER INSERT OR DELETE OR UPDATE OF status, "dueDate", "userId"
ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.dodaily_task_stats();
COMMIT;
