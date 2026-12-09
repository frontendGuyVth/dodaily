# dodaily — AI Project Rules & Context

## Project
Productivity Todo App (India-first, SaaS-ready). Goals, streaks, email nudges. Responsive PWA (phone + desktop). Free now; Pro plan designed from day one.

## Tech Stack
- Next.js (App Router) + TypeScript (strict)
- Tailwind CSS + shadcn/ui
- PostgreSQL + Prisma (Supabase or Neon)
- Auth: Supabase Auth (email + password, OAuth later)
- Email: Resend + React Email
- Scheduled jobs: Vercel Cron (or Inngest)
- Payments (later): Razorpay
- Hosting: Vercel
- PWA: installable, mobile-first

## Core Rules (MUST follow)
1. **Multi-tenancy**: every table has `userId`. Every query MUST be scoped by the authenticated user. Never trust a client-supplied userId.
2. **Timezone**: app targets India. Use **Asia/Kolkata (IST)** for "today", reminders, streaks. Store timestamps in UTC; convert to IST for day boundaries. Keep `timezone` field on User (default `Asia/Kolkata`).
3. **Plan field**: User has `plan` (`FREE` | `PRO`, default `FREE`). Build feature gating helpers now; billing comes later.
4. **Mobile-first, responsive UI**: clean, modern, fast. Quick-add task must be 1 tap/keystroke.

## MVP Features
- Auth: signup/login, protected routes.
- Tasks: CRUD, due date, priority, status.
- Daily Top 3: user picks up to 3 must-do tasks per day.
- Goals: monthly and yearly goals; each goal has its own checklist; progress is checked milestones divided by total milestones.
- Streaks: current + best streak on dashboard.
  - Day is **successful** if EITHER all Top 3 completed OR at least 50% of that day's tasks completed.
  - Streak freeze: 1-2 per month, prevents break on a missed day.
- Emails (Resend, IST):
  - Mid-day (~1 PM IST): nudge if < 50% of today's tasks completed.
  - EOD (~9 PM IST): congratulation if day successful, with streak count.
  - Skip users with no tasks that day. Idempotent (never twice per day per type).
  - Respect email-preferences opt-out.
- Rollover: unfinished tasks move to next day; rolled over 3+ times prompts "Break down, reschedule, or drop?"

## Post-MVP (don't build yet, don't block)
Pomodoro timer per task, weekly review email, analytics heatmap, AI goal-to-plan (Pro), energy-based tags, habits, calendar sync, Razorpay subscriptions.

## Prisma Schema
- **User**: id, email, name, plan, timezone, emailPrefs, createdAt
- **Task**: id, userId, title, notes, dueDate, priority, status, isTop3, goalId?, rolloverCount, completedAt
- **Goal**: id, userId, title, type (MONTHLY|YEARLY), startDate, endDate, status
- **DailyStat**: id, userId, date (IST day), totalTasks, completedTasks, top3Completed, isSuccessful, freezeUsed
- **Streak**: userId, current, best, lastSuccessfulDate, freezesLeft
- **EmailLog**: id, userId, type (MIDDAY|EOD), date, sentAt (unique on userId+type+date)

## Build Order (one step at a time; stop after each step for review)
1. Project setup, auth, DB schema, protected layout
2. Tasks CRUD + responsive UI + quick add
3. Top 3 + DailyStat + streak logic (with unit tests for IST day boundaries and success rule)
4. Monthly/yearly goals + independent milestone checklists + progress
5. Cron jobs + email templates (mid-day, EOD)
6. PWA, polish, empty/loading/error states

## Code Standards
- TypeScript strict, Zod validation on all inputs
- Server Actions or API routes with auth checks
- Small, reusable components; business logic (streak, success rule) in a separate, tested module
- No hardcoded secrets; use `.env` and provide `.env.example`

## Streak Logic (keep pure & testable)
Keep `isSuccessfulDay(stats)` in one pure function so the rule can change without a rewrite.

## Folder Structure (proposed)
```
dodaily/
├── ai.md
├── TASKS.md
├── .env.example
├── .env
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── signin/
│   │   │   └── signup/
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx        (protected layout)
│   │   │   ├── page.tsx
│   │   │   ├── tasks/
│   │   │   ├── goals/
│   │   │   └── settings/
│   │   ├── api/
│   │   │   ├── auth/callback/route.ts
│   │   │   └── ...
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/                   (shadcn)
│   │   ├── tasks/
│   │   ├── goals/
│   │   ├── streaks/
│   │   └── layout/
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── server.ts         (Supabase server client)
│   │   │   └── client.ts         (Supabase browser client)
│   │   ├── db.ts
│   │   ├── utils.ts
│   │   ├── streak.ts             (pure streak/success logic)
│   │   └── validations.ts        (Zod schemas)
│   ├── actions/                  (Server Actions)
│   │   ├── tasks.ts
│   │   ├── goals.ts
│   │   └── streaks.ts
│   ├── emails/                   (React Email templates)
│   │   ├── midday.tsx
│   │   └── eod.tsx
│   ├── cron/
│   │   ├── midday.ts
│   │   └── eod.ts
│   ├── types/
│   └── middleware.ts             (protected routes)
├── tests/
│   └── streak.test.ts
├── public/
│   ├── manifest.json
│   ├── icon-*.png
│   └── favicon.ico
├── next.config.js
└── package.json
```

## Environment Variables (.env / .env.example)
```
DATABASE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
RESEND_API_KEY=
```

## Working with this repo
- Always read `ai.md` and `TASKS.md` before making changes.
- Work one build-order step at a time. Mark tasks complete in `TASKS.md` only after review.
- Run lint/typecheck after each step.
- Do not commit unless explicitly asked.