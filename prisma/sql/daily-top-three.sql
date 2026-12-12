-- Apply once, before deploying the Step 3 application. All changes commit together.
BEGIN;
LOCK TABLE public.tasks IN SHARE ROW EXCLUSIVE MODE;
ALTER TABLE public."dailyStats" ADD COLUMN IF NOT EXISTS "top3Selected" integer NOT NULL DEFAULT 0,
  ADD CONSTRAINT daily_stats_top_three_limit CHECK ("top3Selected" <= 3);

-- Prisma stores UTC instants as timestamp without time zone. Use the UTC instant
-- corresponding to midnight in Kolkata as the dailyStats key.
CREATE FUNCTION public.dodaily_day_start(ts timestamp) RETURNS timestamp
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT date_trunc('day', ts + interval '5 hours 30 minutes') - interval '5 hours 30 minutes'
$$;

CREATE FUNCTION public.dodaily_score_day() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW."isSuccessful" := NEW."totalTasks" > 0 AND
    (NEW."completedTasks" * 2 >= NEW."totalTasks" OR
     (NEW."top3Selected" > 0 AND NEW."top3Completed" = NEW."top3Selected"));
  RETURN NEW;
END $$;
CREATE TRIGGER dodaily_score BEFORE INSERT OR UPDATE OF "totalTasks", "completedTasks", "top3Selected", "top3Completed"
ON public."dailyStats" FOR EACH ROW EXECUTE FUNCTION public.dodaily_score_day();

-- Backfill existing dated tasks. Finishing an overdue task cannot earn a past day.
WITH items AS (
  SELECT "userId", public.dodaily_day_start("dueDate") AS day, "isTop3",
    status = 'DONE' AND coalesce("completedAt", "updatedAt") < public.dodaily_day_start("dueDate") + interval '1 day' AS done
  FROM public.tasks WHERE "dueDate" IS NOT NULL
)
INSERT INTO public."dailyStats" (id, "userId", date, "totalTasks", "completedTasks", "top3Selected", "top3Completed")
SELECT gen_random_uuid()::text, "userId", day, count(*), count(*) FILTER (WHERE done),
  count(*) FILTER (WHERE "isTop3"), count(*) FILTER (WHERE done AND "isTop3") FROM items GROUP BY "userId", day
ON CONFLICT ("userId", date) DO UPDATE SET "totalTasks" = excluded."totalTasks",
  "completedTasks" = excluded."completedTasks", "top3Selected" = excluded."top3Selected", "top3Completed" = excluded."top3Completed";

CREATE FUNCTION public.dodaily_task_stats() RETURNS trigger LANGUAGE plpgsql AS $$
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
  -- Closed days are snapshots. UPDATE acquires the per-account/day row lock;
  -- concurrent picks serialize on it, including the database limit of three.
  IF before_day >= today AND TG_OP = 'UPDATE' AND before_day = after_day AND OLD."userId" = NEW."userId" THEN
    IF before_done <> after_done OR OLD."isTop3" <> NEW."isTop3" THEN
      UPDATE public."dailyStats" SET
        "completedTasks" = "completedTasks" + after_done - before_done,
        "top3Selected" = "top3Selected" + NEW."isTop3"::integer - OLD."isTop3"::integer,
        "top3Completed" = "top3Completed" + after_done * NEW."isTop3"::integer - before_done * OLD."isTop3"::integer
      WHERE "userId" = NEW."userId" AND date = after_day;
    END IF;
    RETURN NULL;
  END IF;
  IF before_day >= today THEN
    UPDATE public."dailyStats" SET "totalTasks" = "totalTasks" - 1,
      "completedTasks" = "completedTasks" - before_done, "top3Selected" = "top3Selected" - OLD."isTop3"::integer,
      "top3Completed" = "top3Completed" - before_done * OLD."isTop3"::integer
    WHERE "userId" = OLD."userId" AND date = before_day;
  END IF;
  IF after_day >= today THEN
    INSERT INTO public."dailyStats" AS d (id, "userId", date, "totalTasks", "completedTasks", "top3Selected", "top3Completed")
    VALUES (gen_random_uuid()::text, NEW."userId", after_day, 1, after_done, NEW."isTop3"::integer, after_done * NEW."isTop3"::integer)
    ON CONFLICT ("userId", date) DO UPDATE SET "totalTasks" = d."totalTasks" + 1,
      "completedTasks" = d."completedTasks" + excluded."completedTasks", "top3Selected" = d."top3Selected" + excluded."top3Selected",
      "top3Completed" = d."top3Completed" + excluded."top3Completed";
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER dodaily_task_stats AFTER INSERT OR DELETE OR UPDATE OF status, "isTop3", "dueDate", "userId"
ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.dodaily_task_stats();
COMMIT;
