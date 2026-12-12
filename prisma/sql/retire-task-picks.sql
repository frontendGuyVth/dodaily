-- Run after all application versions using the retired fields have been drained.
BEGIN;
ALTER TABLE public.tasks DROP COLUMN IF EXISTS "isTop3";
ALTER TABLE public."dailyStats" DROP COLUMN IF EXISTS "top3Selected", DROP COLUMN IF EXISTS "top3Completed";
COMMIT;
