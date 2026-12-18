# TASKS.md — dodaily Task-Driven Tracking

## How to use
- Work exactly one task at a time (top of "In Progress").
- Mark a task `done` only after code review + lint/typecheck pass.
- Do not start the next task until the current one is complete and reviewed.
- Add new discovered work as new items; never skip ahead.

## Build Order (from ai.md)
1. Project setup, auth, DB schema, protected layout
2. Tasks CRUD + responsive UI + quick add
3. DailyStat + streak logic (with unit tests)
4. Monthly/yearly goals + independent milestone checklists + progress
5. Cron jobs + email templates (mid-day, EOD)
6. PWA, polish, empty/loading/error states

## Step 1 — Project setup, auth, DB schema, protected layout (Supabase Auth)
- [x] Initialize Next.js + TypeScript + Tailwind project
- [x] Install shadcn/ui + Prisma + Supabase Auth + zod
- [x] Create .env.example + .env (Supabase vars)
- [x] Define Prisma schema (User with supabaseUid, Task, Goal, DailyStat, Streak, EmailLog)
- [x] Set up Supabase Auth (server + client libs, middleware, protected routes)
- [x] Create protected dashboard layout + signin/signup pages
- [x] Run typecheck + lint; verify protected routes redirect unauth users

## Step 2 — Tasks CRUD + responsive UI + quick add
- [x] Task Server Actions (create, update, delete, toggle complete) with Zod + auth checks
- [x] Task list page (mobile-first, responsive)
- [x] Quick-add task component (1 tap/keystroke)
- [x] Task detail/edit form (due date, priority, status)
- [x] Empty/loading states

Verified production build, lint, protected-route redirect and database-backed task actions. Signed-in browser walkthrough pending.

## Step 3 — DailyStat + streak logic
- [x] Pure streak module (`lib/streak.ts`): isSuccessfulDay, computeStreak
- [x] Unit tests for IST day boundaries + success rule
- [x] DailyStat computation from dated tasks
- [x] Streak display on dashboard (current + best)
- [x] Streak freeze logic (two per month)

## Step 4 — Goals + progress
- [x] Create, rename, reschedule, and delete monthly and yearly goals
- [x] Add, check, rename, and delete milestones with optimistic progress updates
- [x] Keep goal completion and the dashboard active-goal count in sync

## Step 5 — Cron + emails
- [x] Vercel Cron routes (midday ~1 PM IST, EOD ~9 PM IST)
- [x] React Email templates (midday nudge, EOD congrats)
- [x] Resend integration + EmailLog idempotency
- [x] Email prefs opt-out respect

## Step 6 — PWA + polish
- [x] App manifest, home-screen icons and installability check in Chrome
- [x] Offline navigation fallback and reconnect flow
- [x] Task and goal empty states, route-specific loading feedback and workspace retry
- [x] Daily IST rollover and guidance after three carries
- [x] Unit tests, database integration tests, lint, typecheck and production build

## Release follow-up
- Review and merge Step 6, then verify installation and the first scheduled rollover on Vercel.
- Email provider setup and production reminder delivery are deferred.
