ALTER TABLE public.goals
  ADD COLUMN IF NOT EXISTS "milestones" text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS "checked" integer[] NOT NULL DEFAULT '{}';
