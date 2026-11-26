# Development runtime diagnosis — 2026-10-29

The five-second quiz sweep and fifteen-second authentication worker use Prisma
directly. They do not use BullMQ, Redis, Docker, cron or an external scheduler.
PostgreSQL is required for sessions, quiz attempts, maintenance and database-backed
courses. Public authored pages can render without it. The isolated grading runner
is a separate, still unverified capability and remains fail closed.

Initial failure: `.env` pointed to the existing workspace cluster at
127.0.0.1:55432, which was stopped. The Windows PostgreSQL 18 service on 5432 is a
different cluster. No connection was redirected to it. The existing cluster was
restarted without initialization or credential changes; Prisma connected and
reported eight applied migrations, no pending migrations. Client 6.8.2 generated
successfully; schema validation passed. Existing application data was retained.

The Windows packaged `pg_ctl start` failed with restricted-token error 87.
`node scripts/start-local-postgres.mjs` provides a hidden direct launch of the
existing cluster, checks readiness and is idempotent. It never creates a cluster,
sets a password, seeds, resets or migrates data. See the README for exact commands.

Quiz maintenance now runs on startup as well as every five seconds, with the
existing overlap guard and row locks. Batches prioritize earliest expiry. The
five-minute duration, persisted answer grading, ownership constraints and
idempotent finalization remain. Authentication cleanup runs at startup and every
fifteen seconds before email delivery, so email failure cannot skip cleanup.
Only expired records are deleted; current sessions and throttles retain their
security semantics. Failure warnings point to PostgreSQL/readiness diagnostics
without printing raw Prisma exceptions or connection secrets.

Environment changed externally during verification: the root `.env` was edited
after initial successful DB checks and integration suites. The new DATABASE_URL
fails authentication, and DIRECT_URL and TEST_DATABASE_URL are missing. No `.env`
or credential file was written by this repair. Restoring the owner's chosen valid
database settings is required before final readiness/maintenance can pass again.
RESEND_API_KEY and EMAIL_FROM are absent, so actual email delivery is unavailable;
this does not prevent session cleanup. SESSION_SECRET meets the 32-character
length requirement. API and web both load root `.env`; restart after edits.

HTTP and browser evidence: frontend http://localhost:3000 returns 200 with Armenian
HTML and one main heading; favicon returns 200 image/x-icon. A real headless
Chromium page loaded the homepage, fetched the favicon (200) and fetched
/api/auth/me through the Next rewrite (401 for a guest, expected). API on
http://127.0.0.1:4000 returns /health 200, /ready 503 with the changed credentials,
/api/auth/me 401, / 404 and /favicon.ico 404. Existing /health and /ready already
cover liveness/readiness, so no API contract or root route was added.

No /SRAM route or Super Admin role implementation was found in this checkout;
/SRAM returns 404. Prisma roles are LEARNER, TEACHER and ADMIN. This repair does
not create a privileged route, change permissions or bootstrap any administrator.

Verification completed before the external environment edits:

- 82/82 dependency-free tests passed.
- Workspace TypeScript checks passed.
- Prisma generate, validate and application migration status passed.
- Auth integration: 17/17 passed on the preconfigured dedicated `_test` DB,
  including expired cleanup retaining valid sessions and throttles.
- Quiz integration: 7/7 passed on that DB, including concurrent background
  sweeps without learner requests, deadline finalization and idempotence.
- Full production build passed. Existing advisory: Next ESLint plugin absent.
- Root ESLint initially scanned old `.next-*` generated artifacts and lacked
  the browser PerformanceObserver global. Targeted ignore/global fixes applied;
  ordinary `corepack pnpm lint` then passed.

The sandbox's Windows user lookup caused tsx dev startup to fail with
uv_os_get_passwd ENOMEM. The API started successfully outside that sandbox after
approval; this is distinct from PostgreSQL connectivity. Web dev uses .next-dev
to keep development files separate from production build output.

No live email delivery, paid AI, isolated runner, full database-dependent E2E
suite, load test or production deployment is claimed.


Follow-up: authentication maintenance ? 2026-10-29
The latest root .env connects to a different PostgreSQL database on port 5432.
Connectivity succeeds, but Session, AuthThrottle, PasswordResetToken,
ProgrammingQuizAttempt and _prisma_migrations are absent (read-only catalog check).
Maintenance cannot operate on that schema. No credentials or database contents
were modified. /ready now checks maintenance table/column availability as well as
connectivity, preventing a false-ready response for an unmigrated database.
The existing workspace database on 55432 remains the previously verified target.
Owner confirmation to restore its database configuration is still pending.


## Maintenance warning deduplication ? 2026-10-29
Both workers now issue one structured warning per outage, with worker name,
retry interval and an allowlisted PostgreSQL explanation. Retries continue at
five/fifteen seconds; repeated failures are silent until a successful operation
logs recovery. A subsequent outage produces a new warning. Raw exception messages,
stacks and connection credentials are never logged. Two regression tests verify
100 repeated failures, recovery/new outage, initialization error codes and secret
redaction. All 84 dependency-free tests and workspace TypeScript passed. Database
configuration/schema remains the previously documented blocker; log suppression
does not claim that maintenance succeeded.

Final warning-check evidence: lint and full production build passed (existing Next ESLint-plugin advisory remains). Live API emitted one missing-table warning per worker, then no further maintenance warnings across subsequent retry intervals. /health remains 200 and /ready remains 503 for the unmigrated configured database.

Regression follow-up: all 84 domain tests passed again. HTTP smoke confirmed /, /login, /register, /courses, /features, /tests and frontend favicon return 200; guest auth and quiz APIs remain protected (401). No UI, role, credential, quiz-duration or scoring changes were made by the warning fix. Current /ready remains 503 due to the configured missing schema; authenticated end-to-end functionality cannot be certified on this DB. /SRAM remains the previously observed 404. Earlier 17 auth and 7 quiz integration passes precede the environment changes and final warning-only patch.


## Integrated PostgreSQL repair ? 2026-10-29 (supersedes prior DB blocker)
See docs/integrated-system.md for current evidence, limitations, all changed files and Windows commands. The owner-selected armtecai_db on localhost:5432 is now migrated (eight migrations, 48 verified models, no schema drift). Existing credentials retained; only missing DIRECT_URL/TEST_DATABASE_URL added. Both maintenance workers verified live, valid login through localhost:3000 returns 200, /ready returns 200. 85 domain + 1 readiness + 17 auth + 7 quiz + 6 courses checks passed; TypeScript/lint/build passed. Direct desktop/mobile Chromium registration/login/quiz/results/statistics and ADMIN /SRAM checks passed. No reset/data replacement. /SRAM now aliases existing ADMIN protection. Full Playwright runner remains stalled; direct Chromium evidence is separate. Owner admin account and real recovery email still require owner configuration. Isolated runner, matched assessments, some admin prototype settings, paid AI and deployment remain unverified/incomplete; no whole-platform infrastructure acceptance is claimed.
