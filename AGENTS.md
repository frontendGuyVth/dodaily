# DoDaily architecture and contributor handoff

Read this file first when continuing DoDaily with Codex, Cursor, Claude, Gemini, or another coding assistant. If your tool does not automatically load `AGENTS.md`, explicitly include it in the chat. Paths below are relative to the repository root.

## Start here

DoDaily is an India-first personal planner. The daily workspace manages tasks. Monthly and yearly workspaces track independent goals through milestones. The product prioritizes quick input, immediate feedback and an accurate record of what the user actually finished.

- Source repository: `frontendGuyVth/dodaily`. Production site: https://dodaily-nu.vercel.app.
- Inspect `git status -sb`, the current diff (including untracked files), and recent commits before changing code. The owner works on feature branches, reviews PRs into `main`, and merges them. Keep working changes uncommitted until the owner approves a commit.
- Handoff snapshot, December 18, 2026: `main` at `650a6af` contains the completed-task history rule. The working tree on `feat/workspace-reliability` includes newer optimistic updates, explicit due/completion labels, combined task creation and write admission, early save acknowledgement, background dashboard refresh, and a proposed Tokyo function region. These are branch changes under review. Verify the running deployment independently of the local branch.
- `ai.md` records product intent, `TASKS.md` the build sequence, and `README.md` operational procedures. For current behavior consult the implementation, tests, and the owner’s latest decisions. Google and email/password sign-in are active. Microsoft remains visible and disabled. Daily Top 3 was retired in favor of task priorities. Email rollout is deferred.

## Runtime and source map

One Next.js App Router application runs on Vercel. React renders interactive controls. Supabase Auth owns sign-in and sessions. Application data lives in Supabase PostgreSQL, accessed on the server with Prisma and the pg adapter. Check `package.json` and `package-lock.json` for exact dependency versions.

| Area | Entry points | Responsibility |
| --- | --- | --- |
| Public pages and session routing | `src/app/page.tsx`, `src/app/(auth)/`, `src/proxy.ts`, `src/app/auth/callback/route.ts` | Landing page, sign-in/signup, cookie refresh, redirects and OAuth code exchange |
| Identity and data access | `src/lib/supabase/`, `src/lib/profile.ts`, `src/lib/db.ts` | Browser/server auth clients, server-verified identity, profile provisioning, shared Prisma client |
| Daily workspace | `src/app/dashboard/page.tsx`, `src/app/dashboard/tasks/page.tsx`, `src/lib/task-list.ts` | Server-rendered dashboard and paginated full list. Both use the same field selection, serialization, and task controls |
| Task interactions | `src/components/task-forms.tsx`, `src/components/task-workspace.tsx`, `src/lib/optimistic-task.ts`, `src/actions/tasks.ts`, `src/lib/workspace-write.ts` | Add/edit/delete/status, optimistic reconciliation, input validation, write limit, version checks and persistence |
| Goals | `src/app/dashboard/goals/`, `src/components/goal-view.tsx`, `goal-forms.tsx` and `goal-editor.tsx` in `src/components/`, `src/actions/goals.ts`, `src/lib/goal-changes.ts` | Period-specific reads, dialogs, checklist operations and progress |
| Shared UI | `src/components/workspace-nav.tsx`, `workspace-overview.tsx` and `progress-summary.tsx` in `src/components/`, `src/app/globals.css` | Route tabs, counts, streaks, progress, responsive layout, theme and focus styles. Dashboard route segments own loading and retry UI |
| Scheduled jobs | `vercel.json`, `src/app/api/cron/[job]/route.ts`, `src/cron/`, `src/emails/` | Authenticated cron dispatch, rollover, reminder eligibility, delivery logging and templates |
| Installation and offline behavior | `src/app/manifest.ts`, `src/components/offline-support.tsx`, `public/sw.js`, `public/offline.html` | Standalone launch at the dashboard. Service worker caches the public reconnect page. Private workspace data and mutations require a connection |

## Follow a request

1. **Sign in and load.** The OAuth provider redirects to Supabase, then the app callback exchanges the code for a session. The proxy handles session cookies and navigation. Server reads and writes independently verify the Supabase user. The application joins that identity to `User.supabaseUid`. New or out-of-sync accounts take the profile provisioning path.
2. **Read the workspace.** A server component calls `readWorkspaceView`. For a returning user the dashboard loads tasks, daily scores, active-goal count and account fields in one joined profile query after authentication. The full task list requests 30 rows plus one to detect a next page. Client components receive serializable rows with IST day strings and an ISO version derived from `updatedAt`.
3. **Create a task on this branch.** The composer generates a UUID and uses it as both optimistic row ID and request ID. The server action validates the input. One PostgreSQL statement checks the per-user write allowance and inserts the row. A repeated ID is reconciled against a row owned by that user. A successful reply contains the database row and its version. The client enables editing from that reply and calls `router.refresh()` in a background transition. A short-lived confirmed row bridges the interval until fresh server props arrive. The dashboard recomputes counts against its server baseline. Creation errors roll back the optimistic row and offer a retry using the same ID.
4. **Change an existing task.** Status, edits and deletes include the row version. The write predicate checks owner, version, admission and the historical lock together. After success the action revalidates the dashboard and full list. A newer server version takes precedence over a replayed optimistic change. A stale edit cannot bring back a deleted task.
5. **Change a goal.** The goal board applies a local checklist change, then the server validates and persists it with an owner/version predicate. Checked indices are adjusted when a milestone is removed. When a goal switches between active and completed, the daily dashboard’s active-goal count is revalidated.

## Data and product rules

| Record | Meaning and invariants |
| --- | --- |
| User | Supabase UID identifies the auth account. The application user ID scopes tasks, goals, daily stats and write limits. Profile contains timezone, plan and reminder preferences |
| Task | Low, medium or high priority. To do, In progress or Done. Due date and completion date have different meanings. Completion becomes read-only from the next IST midnight, including edits, reopening and deletion. Legacy Done rows fall back to their last update. Open tasks remain editable |
| Goal | Monthly or yearly period, milestone text array, and array of checked indices. A nonempty checklist with every milestone checked completes the goal. Aggregate progress is completed milestones divided by total milestones. The optional task/goal relation in the schema is not part of the current daily task composer |
| DailyStat and Streak | DailyStat has one row per user/day. Database triggers maintain counts. A day qualifies when at least one task is due and at least half are complete, across all priorities. Closed days keep their historical scores. The dashboard derives streaks from daily history with `src/lib/streak.ts`. Two automatic freezes per calendar month can preserve an active streak over missed days |
| Write limit | SQL-managed `workspace_write_limits` tracks a user’s shared allowance of 30 writes per 10-second window. Admission runs on the server and serializes concurrent attempts |
| EmailLog | Unique account, day and email type. Pending delivery stores its payload so retries can reuse the same content and provider idempotency key |

Use `Asia/Kolkata` for day boundaries and UTC instants in storage. Rollover moves overdue open tasks to the current IST day at most once per scheduled day. After three carries the card suggests breaking down, rescheduling or dropping the task. A deliberate due-date change resets the carry count.

## Run and verify locally

1. Use a supported Node version with native TypeScript stripping for the Node test runner, then run `npm ci`. The app uses Next.js 16.5.1. Consult the installed Next documentation before changing framework behavior.
2. Use `.env.example` for variable names. Browser auth needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Prisma reads server-side `DATABASE_URL`. The deployment bundles `certs/supabase-root.crt` for verified TLS pooler connections. Keep credentials in the environment.
3. For a new **disposable local database**, point `DATABASE_URL` at it, run `npm run db:push`, then `npm run db:step3` and `npx prisma db execute --file prisma/sql/workspace-write-limits.sql`. Apply `prisma/sql/daily-emails.sql` for the email integration tests. Existing installations may need `goal-checklists.sql`. Inspect SQL before applying it to a shared database. The streak script locks and backfills tasks. `retire-task-picks.sql` is a destructive legacy cleanup. A build generates the Prisma client only.
4. Run `npm run dev`. For release checks run `npm test`, `npm run lint`, `npm run build`, and `npx tsc --noEmit`. The unit tests cover streak boundaries, checklist changes and optimistic task replay.
5. Integration tests need a disposable local PostgreSQL database. Set `STEP3_TEST_DATABASE_URL` for `npm run test:db` and `node --test tests/rollover.integration.mjs`. The rollover test starts a built app and expects an empty database. `npm run test:emails` uses `EMAIL_TEST_DATABASE_URL` and a local provider substitute. Run suites sequentially when they share an empty database.
6. For the Chrome task-history regression, build with `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55790 NEXT_PUBLIC_SUPABASE_ANON_KEY=fixture npm run build`, then run `node --test tests/task-history.integration.mjs` with `STEP3_TEST_DATABASE_URL` set. The fixture occupies ports 55790 and 55792. It exercises the historical lock, stale forms and editing a newly acknowledged task during a delayed refresh. Rebuild with the intended auth environment before running a normal release.

## Task-list index

The daily and full task lists share `tasks_workspace_list_idx` on owner, status, due date, descending creation time, and ID. The Prisma schema declares it for new databases. For existing environments inspect the catalog first, then apply `prisma/sql/task-list-index.sql` as a standalone statement outside a transaction if missing. Verify `indisvalid` and `indisready` after the concurrent build. The configured Supabase database was verified on December 18, 2026. Small tables may still use a sequential scan.

## Deployment, caching and measurement

- Vercel hosts the Next app. The branch sets function region `hnd1` to match the configured Tokyo database pooler. Confirm the target environment’s actual database region and the deployed commit when comparing performance.
- Private routes are server-rendered. React request-scoped caching deduplicates identity work within a render. Next's dynamic navigation stale time is 30 seconds. Writes reconcile via server responses, route revalidation or a background refresh. Redis is absent.
- Enable `WORKSPACE_TIMINGS=1` on a preview to measure server operations using `src/lib/workspace-timing.ts`. Record click-to-visible, click-to-editable and background refresh separately. Use a returning account and separate warm and cold samples. Fixture auth and artificial network delays are controlled measurements. A production claim requires a production trace.
- December 18 branch benchmark: in a production build with local auth and PostgreSQL, median click-to-editable over 12 warm saves fell from 22 to 15.5 ms. With 100 ms added per database response it fell from 243 to 123 ms. The background-refresh regression held the dashboard response open and verified a subsequent edit in PostgreSQL. Live preview timings are pending.
- Cron uses `Authorization: Bearer <CRON_SECRET>`. Schedules in UTC are 18:30 for rollover, 07:30 for midday email and 15:30 for evening email. Resend delivery also requires `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL`. Provider setup and live email delivery verification are deferred. A healthy page or successful deployment alone does not establish that a scheduled job ran.
- Before rollout, check the signed-in preview, a create followed immediately by edit, a stale edit across IST midnight, progress after a milestone toggle, and offline reconnect. The owner approves and merges the PR. Verify the production deployment SHA and smoke-test the deployed version afterward.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
