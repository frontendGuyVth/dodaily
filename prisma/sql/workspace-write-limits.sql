CREATE TABLE IF NOT EXISTS public.workspace_write_limits (
  "userId" text PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  "windowStart" timestamptz NOT NULL,
  "attempts" integer NOT NULL
);
ALTER TABLE public.workspace_write_limits ENABLE ROW LEVEL SECURITY;
