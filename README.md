# ArmTec AI Learning

AI assistant 502 repair: [verified network cause, error handling and remaining
signed-in verification](docs/ai-network-fix.md). The key/model work; restricted
sandbox egress caused EACCES. Run development with authorized network access.

## Windows development runtime (2026-10-29)

See [current integrated-system verification](docs/integrated-system.md).
The configured database is **armtecai_db on localhost:5432**, using the existing
PostgreSQL 18 Windows service. Run these commands in PowerShell with web/API stopped:

```powershell
Set-Location C:\Users\COMP\Desktop\ArmTecAI
$env:COREPACK_HOME = Join-Path (Get-Location) '.cache/corepack'
corepack pnpm install --frozen-lockfile
corepack pnpm db:setup
corepack pnpm db:seed:learning
corepack pnpm db:seed:quizzes
corepack pnpm dev
```

Keep the existing `.env` and credentials. `db:setup` checks connectivity, validates
the schema, deploys reviewed pending migrations, generates the client and verifies
all 48 application models and permissions. It never resets or seeds a database.
The two explicit seeds import authored content and preserve existing staff edits
and learner progress. For subsequent starts use only `corepack pnpm dev`.
`corepack pnpm db:check` is read only and can run while services are running.
Stop processes before client generation on Windows to avoid a locked Prisma DLL.
Normal API startup checks the database without modifying its schema.
Redis, Docker and the older optional cluster on 55432 are not needed here.

Open **http://localhost:3000** (use the port printed by Next if 3000 is occupied).
API: **http://127.0.0.1:4000**; liveness `/health`, database readiness `/ready`
(both verified 200). `/SRAM` uses the existing protected ADMIN dashboard/login.
API `/` and `/favicon.ico` return 404 by design; the frontend serves the favicon.
`API_PORT` defaults to 4000 (`PORT` remains a legacy fallback); `WEB_PORT` defaults
to 3000. `API_INTERNAL_URL` optionally overrides the server-side API origin for
both Next rewrites and server fetches. Browser requests remain same-origin `/api`.
To force the web port separately, use
`corepack pnpm --filter @armtec/web dev --port 3000` in one terminal and
`corepack pnpm --filter @armtec/api dev` in another.

Development uses `.next-dev` automatically; production build uses `.next`.
The older reports below describe earlier snapshots, not current runtime evidence.

Current local preview: **http://127.0.0.1:3000**. Restart on this machine with `node scripts/dev-offline.mjs` using the recovered local cache. This is an explicitly labeled UI preview; database/auth/runner remain unavailable. See [runtime status and observed HTTP checks](docs/runtime-status.md).

The homepage includes a real editable CodeMirror demo with typing, Run and output. It evaluates a restricted client-side JavaScript subset without host access; it is separate from server grading. See [hero behavior, limits and 34 native / 12 public browser test results](docs/hero-interaction.md).

Armenian JavaScript learning platform source prototype, built from an empty workspace. **Incomplete and not production-ready.** Next.js/Fastify/PostgreSQL application code exists; dependencies could not be installed in the authoring environment. See [acceptance report](docs/acceptance-report.md) for evidence and missing features. No database, live AI or operational isolated grader was verified.

## Requirements

- Node.js 24 (observed 24.14.1), Corepack, pnpm 10.11.0 (pinned).
- PostgreSQL 16; optional local Docker Desktop with Linux containers (Windows: WSL2 backend), Docker Engine/Compose v2 on Linux, or Docker Desktop on macOS. Install from the official [Docker instructions](https://docs.docker.com/get-started/get-docker/); start the daemon and check `docker info`.
- Redis is reserved for future durable runner integration and is currently unused.
- A separate Linux/gVisor sandbox host is required before enabling grading. Docker Desktop alone does not validate runner isolation.

## Install at this root

PowerShell:

```powershell
$env:COREPACK_HOME = Join-Path (Get-Location) '.cache/corepack'
corepack pnpm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

macOS/Linux:

```sh
export COREPACK_HOME="$PWD/.cache/corepack"
corepack pnpm install
test -f .env || cp .env.example .env
```

Below, `pnpm` means `corepack pnpm` if no global shim is installed. Do not use a fake lockfile: installation must generate `pnpm-lock.yaml`; review and commit it, then use `pnpm install --frozen-lockfile`. Network access to npm and Prisma engine downloads is required.

Edit `.env` locally. Choose your own PostgreSQL account/password/database; use the same values in Compose and connection URLs. For local PostgreSQL both DATABASE_URL and DIRECT_URL use `postgresql://<user>:<URL-encoded-password>@localhost:5432/<database>?schema=public`. Set APP_BASE_URL to `http://localhost:3000` exactly. Do not paste real credentials into source or chat.

```sh
docker compose --env-file .env -f infra/compose.yaml up -d
pnpm db:generate
pnpm exec prisma validate
pnpm db:deploy
pnpm db:seed
pnpm dev
```

Open `http://localhost:3000`; API is `http://127.0.0.1:4000`, `/health` and `/ready`. The API reads root `.env` through its Node startup flags. Root Prisma/scripts read root `.env`. Compose starts PostgreSQL/Redis only; web/API run on the host. If Docker is unavailable, use an independently installed PostgreSQL instance; public pages can boot without a database after dependencies install, while authenticated/data routes show unavailable states. Do not run learner code locally to compensate for missing sandbox infrastructure.

`prisma/migrations/202610170001_initial/migration.sql` is a draft generated from the source schema by a local limited bootstrap script, **not generated/validated by Prisma or applied**. Validate SQL/schema parity against a disposable database before relying on it. `pnpm db:migrate --name <change>` creates subsequent development migrations; use `pnpm db:deploy` for reviewed migrations in staging. Do not use `db push` to bypass historical migrations.

Seed: one course, ten topics, thirty DRAFT tasks with two tests each, one empty synthetic group and PRE/POST assessment shells. No passwords or fabricated progress. All tasks await reference-solution validation; there are deliberately no gradeable published tasks yet. Assessments are not functional matched instruments yet. Learners may register and enroll once the DB is connected. Teacher assignment/bootstrap is not available in UI; first admin CLI is below; assigned-group relations must be provisioned through a controlled database operation until user management is implemented.

## First administrator

CLI only, no universal password; refuses when any administrator already exists. Supply `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` via your local environment/secret manager, then run:

```sh
pnpm admin:create
```

Password must contain at least 16 characters. The script never prints credentials. PowerShell environment syntax is `$env:BOOTSTRAP_ADMIN_EMAIL = '<your email>'`; POSIX is `export BOOTSTRAP_ADMIN_EMAIL='<your email>'`. Supply the password privately and clear it from your shell afterward. Do not place credentials in shell history on shared machines.

## Environment reference

`.env.example` documents required settings and safe non-secret defaults.

| Variable                                                      | Purpose/status                                                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| DATABASE_URL                                                  | Required PostgreSQL runtime connection URI                                                                                |
| DIRECT_URL                                                    | Required direct PostgreSQL migration URI; same local URI is acceptable                                                    |
| POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB               | Local Compose account/database, chosen by operator                                                                        |
| APP_BASE_URL                                                  | Exact browser origin used by mutation CSRF check; local http://localhost:3000                                             |
| REDIS_URL                                                     | Future queue URI, e.g. redis://localhost:6379; currently unused                                                           |
| SESSION_SECRET                                                | At least 32 characters for AES-GCM encryption of recovery email tokens; login sessions remain random opaque tokens |
| AI_PROVIDER / AI_MODEL / AI_BASE_URL                          | Provider adapter configuration; not wired to hint route yet                                                               |
| AI_API_KEY                                                    | Server-only provider secret; never sent to client; no live requests currently made                                        |
| RUNNER_SERVICE_URL / RUNNER_SERVICE_TOKEN                     | Reserved for authenticated runner transport, not implemented                                                              |
| SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASSWORD / SMTP_FROM | Reserved email adapter settings; delivery/reset is unavailable even if set                                                |

Advanced API runtime `PORT` defaults to 4000; `API_HOST` defaults to loopback. Keep loopback binding in local development. AI adapter explicitly requires AI_LIVE_ENABLED=true for live calls, but the hint route currently always uses authored fallback. Provider quota/retry/budget management remains pending.

## Commands and verification

```sh
pnpm test                 # or node --test tests/*.test.mjs (no dependencies)
pnpm lint
pnpm typecheck
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
node scripts/load-smoke.mjs
```

The load script targets an already-running API; only run load tests against approved environments. E2E currently covers public flows only; auth/CMS/assessment/security integration suites remain to be implemented. Node syntax checks are not a replacement for TypeScript/build validation.

After a successful build, start production processes separately: `pnpm --filter @armtec/api start` and `pnpm --filter @armtec/web start`. No production container image/hosting deployment has been prepared. Use staging first, HTTPS termination, secret storage, least-privilege database roles, distributed throttling, monitoring, dedicated verified runner host and a tested backup plan before production. Full Compose web/API/runner integration is pending.

## Backup / restore rehearsal

Not executed here. With a configured disposable source DB and PostgreSQL client tools:

```sh
pg_dump --format=custom --file=backup.dump "<source database URI>"
createdb "<new disposable restore database>"
pg_restore --no-owner --dbname="<disposable restore URI>" backup.dump
```

Verify row counts, relationships, task-version references and a sample authenticated read on the restored DB. Never restore over a live database. Store backups encrypted outside the repository; define approved retention/RPO/RTO in [open decisions](docs/open-decisions.md).

## Troubleshooting

- `EACCES` connecting to npm: registry egress blocked; allow normal package downloads in the environment or install from a trusted pre-provisioned cache. No elevation bypass is required or attempted.
- Corepack `EPERM` outside workspace: use the local COREPACK_HOME shown above.
- Missing Docker: install/start an appropriate daemon or provision PostgreSQL separately; runner stays unavailable.
- Prisma P1001/readiness 503: check DB host/port/account and root `.env`; do not classify infrastructure absence as a grading failure.
- CSRF 403: browser origin and APP_BASE_URL must match exactly; use http://localhost:3000.
- No learner tasks: seed tasks are drafts. Complete verified sandbox validation/publishing; do not publish by toggling database flags.
- SMTP/AI keys missing: explicit unavailable/fallback states; no secrets are invented.

## Next bounded action

Install dependencies with registry access, generate the client, validate schema and SQL migration parity, then run lint/typecheck/build and fix failures. Next connect a disposable PostgreSQL DB and add/run auth + ownership integration tests. Detailed continuation: [implementation plan](docs/implementation-plan.md), [requirements matrix](docs/requirements-matrix.md), [API contract](docs/api.md), [security](docs/security.md).

## Gradient design and learning sample (2026-10-17)

The homepage now alternates full-width blue and light gradient bands. Shared gradient tokens in `apps/web/src/app/gradients.css` apply to the header, buttons, cards, coding preview, learning pages, authentication panels, application shell and footer. Text retains solid contrast colors. Existing motion respects reduced-motion preferences.

Open http://127.0.0.1:3000/courses (or `/learn/courses`) for the public sample **JavaScript հիմունքներ**: six Armenian lessons, two examples and four self-check questions per lesson. Course routes are `/courses/javascript-himunqner` and `/courses/javascript-himunqner/variables` (also conditions, loops, functions, arrays, objects). These authored public lessons live in `apps/web/src/lib/learning-content.ts`; they do not depend on database availability. Existing protected database courses remain separately authorized. Completion marks are browser-local reading progress, not official grades or account synchronization.

### Lesson OpenAI assistant

The repaired chat uses the official OpenAI SDK v6 Responses API on the server. It sends the actual question, trusted public lesson context and the last four completed exchanges. No teacher-authored response is returned as an AI answer. See [repair findings and verification](docs/ai-chat-repair.md).

1. Run `corepack pnpm install` with registry access.
2. The ignored root `.env` has been prepared. Paste your new key locally after `OPENAI_API_KEY=` in `C:\Users\COMP\Desktop\ArmTecAI\.env`. `OPENAI_MODEL=gpt-4.1-mini` is configured. Both variables are server-only; never use NEXT_PUBLIC_ prefixes. Run `node scripts/ai-status.mjs` for secret-safe setup checks.
3. Optional `OPENAI_LESSON_CHAT_ENABLED=false` disables chat; no third enable flag is required.
4. Configure and start PostgreSQL/API/session authentication, restart with `corepack pnpm dev`, sign in, open a lesson and confirm the OpenAI transmission consent checkbox.
5. Ask `Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։`, then a follow-up. Missing key, model, expired session, provider denial/rate limit, timeout and network errors have distinct Armenian messages and safe request IDs.

Only public allowlisted lesson context is accepted; private task data/hidden tests are not sent. Configured paid requests require session validation through the actual API. Reading the public sample course is still available without a database. Browser memory holds chat history; no server chat persistence is claimed. Global process-local caps are 30 requests/hour and two concurrent provider calls; multi-instance deployment requires distributed quotas. The SDK timeout is 20 seconds with automatic retries disabled. `store:false` does not guarantee zero provider retention; approve institutional transmission policy first.

Verified for this repair: web TypeScript and ESLint pass; 46 native tests and eight learning browser cases pass. Successful SDK/API/UI tests use injected/mock transport, explicitly not live OpenAI. Actual route returns clear missing-key 503 and rejects foreign origins. The root `.env` exists; use `node scripts/ai-status.mjs` to check current configuration without displaying secrets. SDK installation remains blocked by registry EACCES. The production build was attempted and is blocked by missing installed `@tailwindcss/postcss`; see the repair report for exact commands and the next live verification step.

Latest owner setup, exact restart commands, hint levels and verification blockers: [OpenAI owner setup](docs/openai-owner-setup.md).

Latest diagnostics and QA: [API/mobile repair](docs/api-mobile-qa-repair.md). Root environment changes require a web-process restart. Readiness is advisory and provides an explicit refresh control. Valid consented questions can be submitted; the server enforces authentication/configuration. Transient retries are manual and limited to two per submission. Optional server-only `OPENAI_TIMEOUT_MS` defaults to 20000 (1000?60000 allowed).

Assistant form validation repair: [root cause and checks](docs/assistant-form-fix.md). The submit button depends on trimmed question validity (1?1500 characters), consent and active submission; provider readiness is shown separately.

Cinematic homepage hero: [implementation, safety, QA and deployment limitations](docs/cinematic-hero.md). The procedural WebGL2 scene requires no new dependencies. Its accessible HTML editor retains the bounded demo Run behavior; the laptop display mirrors actual source and output. Reduced-motion and WebGL-unavailable paths retain the editor.
