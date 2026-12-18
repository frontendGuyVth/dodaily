This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Supabase authentication

Sign-in and signup support email/password, Google and Microsoft. For social login:

1. Register a web OAuth client with Google and a web app in Microsoft Entra. In both registrations, set the redirect URI to the callback shown in Supabase, normally `https://<project-ref>.supabase.co/auth/v1/callback`.
2. In Supabase Authentication → Providers, enable Google and Azure (Microsoft) and enter each registration’s client ID and secret. Select the appropriate tenant for your Microsoft account audience.
3. In Authentication → URL Configuration, set the Site URL and allow `http://localhost:3000/auth/callback` for development and the exact HTTPS app callback for production.
4. Set DATABASE_URL to a working Postgres connection from Supabase Connect. Use the session pooler (port 5432) for an IPv4-only environment. For certificate verification, append `?sslmode=verify-full&sslrootcert=certs/supabase-root.crt` to a bare connection URL and run the app from the project root. The Prisma schema must be present before first login.
5. Test each provider in a fresh browser session. Confirm the dashboard loads, survives refresh, and redirects to sign-in after signing out.

## Daily streaks

Before running this version against a preview or production database, set
`DATABASE_URL` to that database and run `npm run db:step3` once. This applies
`prisma/sql/daily-streaks.sql`. It installs the score
triggers and backfills dated tasks in a transaction. Prisma client generation
alone does not install triggers. The migration takes a task write lock during
backfill, so schedule it before releasing the app.

Each task due that day counts equally. Completing at least half earns the day,
provided at least one task is due. Upgrading recalculates historical success
from recorded counts, so current and best streaks may change.
After deploying this version and draining older clients and servers, run
`npx prisma db execute --file prisma/sql/retire-task-picks.sql` to remove
obsolete selection fields. This permanently discards the old selections.

Daily scores close at midnight in Asia/Kolkata. Two automatic freezes per
calendar month preserve an active streak over missed days. The dashboard derives
the current streak, personal best and remaining freezes from the daily records.

Run `npm test` for the scoring rules. Run `npm run test:db` with
`STEP3_TEST_DATABASE_URL` set to a migrated, disposable local Postgres database
to check score updates and concurrent task completions.

## Daily reminder emails

Before deploying Step 5, run `npx prisma db execute --file prisma/sql/daily-emails.sql` against the target database. The daily streak triggers from Step 3 must also be installed. Set `RESEND_API_KEY`, a verified `EMAIL_FROM`, the production `APP_URL`, and a random `CRON_SECRET` in Vercel.

Vercel calls the midday and evening routes daily at 07:30 and 15:30 UTC (1 PM and 9 PM IST). The midday email is for accounts below 50% completion. The evening email includes the current streak for accounts at or above 50%. Both skip empty days and respect **Account overview → Daily reminders and streak emails**.

A failed run returns HTTP 503 with aggregate counts. Retry the same route with the cron bearer secret on the same IST day. Each accepted email is logged by account, day and message type. Pending sends reuse the original content and Resend idempotency key. A retry on another IST day processes that new day.

To exercise both production routes locally, build the app and run `npm run test:emails` with `EMAIL_TEST_DATABASE_URL` pointing to an empty, migrated local database. The test starts a local Resend substitute and checks eligibility, opt-outs, concurrent invocations, and an ambiguous delivery failure.

## Install DoDaily

Open the deployed HTTPS site. In Chrome, use the browser’s install option. On iPhone, open the site in Safari and use Share → Add to Home Screen. The installed app opens the dashboard and prompts for sign-in when needed. Task and goal changes require a connection. If a workspace navigation fails offline, a reconnect screen lets you retry the original page. The service worker stores only that screen.

## Unfinished tasks

Vercel schedules `/api/cron/rollover` daily at 18:30 UTC (midnight in India). Deployment needs the Step 3 streak SQL and a production `CRON_SECRET`. The job can run later within the hosting plan’s scheduling window. It moves overdue To do and In progress tasks to the current IST day, including after a missed run. Each move counts once. After three carries the task card suggests a smaller task, a new date, or deletion. Editing the due date resets its carry count. Closed-day streak scores remain historical.

To test the rollover route, build the app and point `STEP3_TEST_DATABASE_URL` at an empty, local PostgreSQL database with the Prisma schema and Step 3 SQL installed. Run `node --test tests/rollover.integration.mjs`.

## Completed task history

A task can be edited or reopened until midnight in India on its completion day. After that, its title, notes, status and completion record are read-only in both task views. The completion time determines the cutoff even if the task was due on another day. For older completed rows without a completion timestamp, DoDaily uses the last update time. Open tasks continue to roll over normally.

To run the browser regression against a disposable local database, install Chrome, apply the application schema and the Step 3 and workspace-write-limit SQL, and set `STEP3_TEST_DATABASE_URL` to the local connection string. Build with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55790 NEXT_PUBLIC_SUPABASE_ANON_KEY=fixture npm run build`, then run `node --test tests/task-history.integration.mjs`. The test starts its own local auth fixture and application on ports 55790 and 55792.
