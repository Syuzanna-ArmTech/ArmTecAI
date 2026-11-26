# PostgreSQL and application integration — 2026-10-29

This report supersedes the earlier missing-schema/configuration blockers in
development-runtime.md. No reset, data replacement or infrastructure substitution
was used. Primary Armenian UI and existing design/colors are unchanged.

## Cause and repair

The browser's relative `/api/auth/login` correctly reached Fastify through the
Next rewrite. The current `.env` correctly selected the owner's existing empty
`armtecai_db` on localhost:5432, but it contained no application tables or migration
history. Prisma P2021 from the throttle/user/session queries was converted to the
safe 503 response. The same missing tables broke quiz/authentication maintenance.
The Windows PostgreSQL 18 service was available and the configured account had
schema creation/use permissions. Redis/BullMQ are unused by the current workers.

Both Prisma CLI and Client are 6.8.2. Added only missing DIRECT_URL and
TEST_DATABASE_URL to ignored `.env`, retaining the existing connection password and
other valid settings. During final verification DATABASE_URL was found missing
after an environment edit; restored only that missing entry from the already
verified DIRECT_URL for the same database. DIRECT_URL uses the same local connection. A separate
`armtecai_integration_test` database was created using existing credentials for
regression tests; it is never substituted for application authentication.

Applied the eight repository migrations after confirming the target schema was
empty and reviewing migration SQL. No database reset or record deletion occurred.
Generated the client and verified every scalar column in all 48 application
models. `prisma migrate status` reports up to date; migration diff against
schema.prisma reports no difference. Read/write table permissions passed.

`pnpm db:setup` checks database existence/connectivity, validates the schema,
deploys pending migrations, generates the client, checks migration history,
application tables/columns and permissions. It never seeds, resets, drops a
database or manufactures credentials. Errors are sanitized and distinguish
connectivity, credentials, missing database, permissions, migration failures and
Windows engine-file locking. `pnpm db:check` performs read-only verification.
API startup performs a read-only model-schema check; /ready checks the same schema.

Next rewrites and all server-side API fetches now share one server-only origin
resolver (API_INTERNAL_URL, otherwise API_PORT, default 4000). Next sets PORT to
its own port at runtime, so the frontend must never use PORT to find the API.
The API retains PORT only as a legacy fallback; use API_PORT for coordinated
configuration. A regression test explicitly rejects the self-proxy behavior.
Browsers retain same-origin /api, credentials and existing CSRF checks. No wildcard
CORS or exposed client secrets were added. WEB_PORT defaults to 3000 separately,
and development output defaults to .next-dev to avoid production build conflicts.
Unexpected API failures log only allowlisted diagnostic categories and request IDs.
UI errors retain the existing Armenian localization and never expose diagnostics.

The database received only existing authored seeds: five courses, 44 lessons,
learning questions/assignments, one quiz language, 12 quiz topics and 96 reviewed
questions. Course categories remain Course metadata as designed; no separate
category table is required. These seeds do not overwrite staff edits or progress.
No synthetic users, scores or completions were substituted for application data.
Legacy DRAFT coding-task/demo assessment seeds were not imported as real content.

## Authentication and administration

Registration/login/logout/session/profile contracts, Argon2id, HttpOnly/
SameSite=Strict cookies, opaque hashed tokens, CSRF checks, throttles, blocked
accounts, ownership and LEARNER/TEACHER/ADMIN permissions remain intact.

No /SRAM route, separate Super Admin role, approval workflow for account creation,
owner account or bootstrap credential configuration existed in this checkout.
Added /SRAM as an alias to the existing protected /admin/dashboard. It uses normal
database-backed ADMIN authentication; learners remain denied administrative APIs.
No new privileged role, backdoor password, automatic promotion or approval bypass.
Real browser verification used a temporary ADMIN test account and removed only
that fixture. The owner must supply their own first-admin credentials privately;
no permanent administrator or default password was invented.

PowerShell secure first-admin setup (after db:setup; no secrets printed):

```powershell
$adminCredential = Get-Credential -Message 'First ArmTecAI administrator: email and a unique password of 16–128 characters'
$env:BOOTSTRAP_ADMIN_EMAIL = $adminCredential.UserName
$env:BOOTSTRAP_ADMIN_PASSWORD = $adminCredential.GetNetworkCredential().Password
try { corepack pnpm admin:create } finally {
  Remove-Item Env:BOOTSTRAP_ADMIN_EMAIL -ErrorAction SilentlyContinue
  Remove-Item Env:BOOTSTRAP_ADMIN_PASSWORD -ErrorAction SilentlyContinue
  $adminCredential = $null
}
```

Existing bootstrap refuses when an administrator already exists and records an
audit entry. Sign in at http://localhost:3000/SRAM afterward.

## Verification

- Prisma validate/generate/deploy/status: passed on armtecai_db. Eight applied
  migrations; no schema drift. db:setup repeated successfully before services
  started; db:check passed while running.
- 85/85 dependency-free domain tests passed, including origin configuration,
  security/quiz rules and maintenance warning deduplication.
- Additional model-schema readiness regression passed.
- 17/17 authentication integration tests and 7/7 programming-quiz integration
  tests passed on PostgreSQL 18 at port 5432 using the dedicated integration DB.
- 6/6 courses integration tests passed: publication, enrollment, private answers,
  teacher review/completion, revision history and idempotent seeds.
- Workspace TypeScript, lint and full production build passed. Existing Next
  ESLint-plugin advisory remains informational.
- Real HTTP through http://localhost:3000: registration 201; valid login 200;
  incorrect password 401; session read 200; logout/revocation; profile update;
  CSRF rejection 403; learner/admin boundary 403; database course catalog;
  quiz creation, saved answers, scoring, explanations, results and statistics.
- Live interval-worker evidence: an idle quiz was moved past its unchanged
  five-minute deadline using only a temporary fixture and finalized by the worker
  without a learner request. Expired session/reset/throttle fixtures were removed
  by the authentication interval; the valid session was retained.
- Real Chromium UI at 1440px and 375px passed registration, logout, Armenian
  invalid-password messages, login, protected requests, quiz answer persistence
  across reload, submission, ten review cards and statistics history. No page
  errors/overflow. /SRAM guest redirects to login; ADMIN logs in and reaches the
  dashboard and administrative API. Screenshots: test-results/integrated-browser.
- Temporary fixture accounts and only their records were removed after tests.
  The new application DB contained no pre-existing user records to migrate.

## Limits that remain

The checked-in Playwright runner stalled without output with default and isolated
configurations, inside and outside the sandbox. It was interrupted; a full E2E
suite pass is not claimed. The separate direct Chromium checks above did pass.
The tsx seed/courses/API-dev commands initially failed inside the sandbox with
Windows uv_os_get_passwd ENOMEM and passed outside it after approval. These are
tooling constraints separate from database connectivity. Initial verification
script assumptions about SameSite and profile payload were corrected to the
existing Strict cookie/full-name contracts; application security was not weakened.

RESEND_API_KEY and EMAIL_FROM are not configured. Real password recovery returns
EMAIL_NOT_CONFIGURED (503) with a localized UI message; it does not fake delivery.
Injected-provider integration verifies recovery encryption/retry/single-use
behavior, but live delivery is not verified. Missing email settings do not block
authentication cleanup. Owner administrator provisioning remains an operator step.

Server code grading/publishing remains fail closed without a verified isolated
runner. Existing matched assessments, runner transport/durable queues and some
administrative settings are explicitly incomplete prototype capabilities; this
repair does not claim them operational. Paid AI delivery, production hosting,
backup/restore and load acceptance were not verified. The learning-course quiz
and teacher project-review workflow are independently covered by integration tests.

## Windows startup

Use Node 24, Corepack and pnpm 10.11.0. PostgreSQL's installed Windows service
must be running; pgAdmin is a client, not the server. Keep the valid root .env.
For first setup or after reviewed migrations (stop API/web first on Windows):

```powershell
Set-Location C:\Users\COMP\Desktop\ArmTecAI
$env:COREPACK_HOME = Join-Path (Get-Location) '.cache/corepack'
corepack pnpm install --frozen-lockfile
corepack pnpm db:setup
corepack pnpm db:seed:learning
corepack pnpm db:seed:quizzes
corepack pnpm dev
```

For later starts, use `corepack pnpm dev` from the root. Separate terminals can
use `corepack pnpm --filter @armtec/api dev` and
`corepack pnpm --filter @armtec/web dev` instead. No Docker/Redis commands needed.

Frontend: http://localhost:3000. API: http://127.0.0.1:4000.
`Invoke-RestMethod http://127.0.0.1:4000/health` and
`Invoke-RestMethod http://127.0.0.1:4000/ready` should return success.
Database: existing armtecai_db on localhost:5432; no password is printed here.

## Files changed in this integration

- .env (ignored; added missing DIRECT_URL/TEST_DATABASE_URL and restored missing
  DATABASE_URL from the verified DIRECT_URL without changing its credentials)
- .env.example, package.json, README.md
- scripts/db-setup.mjs (new), scripts/web.mjs
- apps/api/src/database-status.mjs (new), apps/api/src/server.ts
- apps/web/next.config.ts
- apps/web/src/server/api-origin.mjs (new), apps/web/src/server/lesson-ai.mjs
- apps/web/src/app/[...path]/page.tsx
- apps/web/src/app/tests/[[...segments]]/page.tsx
- apps/web/src/app/api/ai/chat/route.ts
- tests/api-origin.test.mjs (new)
- tests/integration/database-status.test.mjs (new)
- docs/integrated-system.md (new), docs/development-runtime.md,
  docs/acceptance-report.md

Ignored .cache verification scripts/configuration and test-results screenshots
are verification artifacts. No schema/migration file or dependency version changed.

Earlier maintenance fixes in this same conversation also changed:

- apps/api/src/programming-quizzes.ts
- apps/api/src/password-recovery.ts
- apps/api/src/maintenance-status.mjs (new)
- tests/integration/auth.test.mjs
- tests/integration/programming-quizzes.test.mjs
- tests/maintenance-status.test.mjs (new)
- scripts/start-local-postgres.mjs (new; optional old cluster, unused by this setup)
- eslint.config.mjs

Final post-restart verification: corrected a generic PORT fallback that allowed Next to proxy to its own port; only API_INTERNAL_URL/API_PORT now select the frontend API target, and a regression covers PORT=3000. Repeated real HTTP auth/quiz and live interval-worker checks passed, repeated desktop/mobile Chromium checks and /SRAM ADMIN authorization passed, and final TypeScript/lint/production build passed. db:check verifies 48 models; frontend/favicon, API /health and /ready all return 200. Both development services remain running on 3000/4000 against PostgreSQL 18 localhost:5432. No permanent verification users were retained.
