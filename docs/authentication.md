# Authentication implementation — 2026-10-18

The existing first-party Fastify/Prisma authentication system is extended rather than replaced. Next.js forms and header controls use the same-origin API proxy; the proxy now runs after filesystem routes and before the catch-all page, so `/api/auth/*` reaches Fastify while `/api/ai/chat` keeps its existing Next.js handler.

## Implemented behavior

- Registration validates names, normalized email, 12–128-character password, confirmation and explicit terms acceptance on the server. Unknown fields, including privileged roles, are rejected. PostgreSQL enforces unique normalized email. User creation, terms acceptance and session creation commit in one transaction. Accounts immediately receive LEARNER access; there is no administrator approval or email-verification gate. No verification email is claimed. Terms acceptance does not imply research consent.
- Argon2id hashes use 19 MiB memory, two iterations and one lane. Random 256-bit session tokens are stored only as SHA-256 digests. Cookies are HttpOnly and SameSite=Strict, with Secure required in production. Default sessions expire after eight hours and use browser-session cookies; explicit Remember me creates a 30-day persistent session. Login rotates the presented session. Expired/blocked sessions are rejected on the server. Unauthenticated inspection never clears a potentially newer login cookie.
- Login failure is generic for absent, incorrect and blocked accounts. IP-based route limits and database-backed account limits protect authentication. API JSON bodies have an 8 KiB limit on authentication/profile routes. Mutations require the configured Origin and JSON content type. Responses disable caching and never return password hashes or reset/session tokens. Request bodies, cookies, authorization headers and URLs are redacted from logs.
- Password change verifies the current password, locks the user row, changes the hash, invalidates reset tokens and all previous sessions, and creates a fresh current session. Reset consumes a hashed, 30-minute token atomically and revokes every session; concurrent reuse is rejected. Logout and logout-all delete server-side session records and clear cookies.
- Recovery uses a PostgreSQL outbox and Resend's HTTPS email API. Requests return the same queued response for known/unknown accounts. Pending email tokens are AES-256-GCM encrypted using a key derived from SESSION_SECRET; database verification uses only the token hash. Delivery leases prevent concurrent workers; provider idempotency keys and bounded retries handle interruptions. Encrypted payloads are erased after provider acceptance or deleted with expired tokens. Recovery links carry the token in a URL fragment, keeping it out of HTTP request/access logs; the form retains it only in component memory. Missing provider configuration returns EMAIL_NOT_CONFIGURED rather than a fictional send success.
- The shared header shows secondary Login and primary Register controls for guests, and a role-aware account menu for authenticated users. Mobile registration is inside the animated menu. Native header anchors preserve destinations and avoid stalled navigation under the cinematic scene. Interactive forms/menu wait for hydration; form fallbacks use POST. HY/EN/RU labels, validation, errors and notifications use the existing catalogs and locale provider. Language switches retain form state.
- Profile settings update only the authenticated user's names and preferred language, change password and end sessions. Role-specific settings retain the learner/teacher/admin shell.
- Authenticated sample-lesson reading marks and reviewed self-check answers persist in LessonProgress, keyed by user ID and canonical lesson ID. Queries and writes always use the authenticated identity. Anonymous marks remain browser-only and are never silently imported into an account. Existing enrollment, private task/draft ownership, skill and assessment logic remains in place. Published database courses expose a real enrollment action.

## Routes

Public pages: `/register`, `/login`, `/forgot-password`, `/reset-password`.

Protected settings: `/learn/profile`, `/teacher/profile`, `/admin/profile`. Role dashboards remain `/learn/dashboard`, `/teacher/dashboard`, `/admin/dashboard`; learners cannot access teacher/admin APIs or content. Existing course URLs are preserved. Locales remain cookie-based without new route prefixes.

API: POST `/api/auth/{register,login,logout,logout-all,forgot-password,reset-password,change-password}`; GET `/api/auth/me` and existing `/api/me`; PATCH `/api/me`; GET `/api/learning/progress`; PUT `/api/learning/progress/:lessonId`. Existing POST `/api/courses/:id/enroll` is reused.

## Database and local environment

The previously initialized, ignored PostgreSQL 18.4 development cluster now runs on `127.0.0.1:55432`. Dedicated `armtec_learning` and `armtec_auth_test` databases use a generated non-superuser application role. Connection strings and generated secrets are held in ignored `.env`/`.cache` files and were not printed. No existing database target was configured; the new application database was initialized with the repository's initial migration and safe existing seed. The seed creates a published JavaScript course, ten topics and thirty DRAFT exercises; it does not publish unverified exercises or create users/passwords.

Three new migrations preserve tables, records, IDs and progress:

1. `202610180001_auth_accounts`: optional account metadata, terms version/date, preferred locale, LessonProgress, AuthThrottle, encrypted PasswordResetDelivery, normalized-email and locale constraints, session expiry index. Normalized legacy email collisions abort the transaction for manual resolution instead of merging accounts.
2. `202610180002_constraint_alignment`: aligns new foreign-key update rules and three original primary-key constraint names with Prisma. Records and keys remain intact.
3. `202610180003_reset_indexes`: indexes reset-token ownership and expiry.

Both application and dedicated test databases have received all migrations. Prisma schema drift verification reports no difference. No destructive reset was used. The first local application of the new SQL hit a UTF-8 BOM before executing statements; encoding was corrected and that failed local migration was safely marked rolled back before retry.

Local database start, when needed:

```powershell
& '.cache/postgres-package/package/native/bin/pg_ctl.exe' -D '.cache/pgdata' -l '.cache/pg-start.log' -o '-h 127.0.0.1 -p 55432' start
$env:ARMTEC_NEXT_DIST_DIR = '.next-dev'
npm.cmd run dev
```

Windows managed sandboxes may require permission for PostgreSQL/tsx process startup; normal local development uses the same commands. `scripts/setup-local-database.mjs` provisions only the development databases from the existing ignored cluster and retains any existing DATABASE_URL.

Production requires a patched managed PostgreSQL instance, safely applied migrations, protected secrets and HTTPS with an exact HTTPS APP_BASE_URL. DATABASE_URL/DIRECT_URL are server-only. Configure RESEND_API_KEY, EMAIL_FROM with a verified sender, and at least 32 random characters in SESSION_SECRET for actual recovery emails. SMTP variables from the original example are not used by this Resend adapter. No live email delivery is verified here.

Behind a reverse proxy, configure TRUSTED_PROXY_CIDRS only for known proxy hops, bind private application/API ports appropriately, and ensure the public edge overwrites client-provided X-Forwarded-For with the real client address. Otherwise all forwarded requests share the proxy's IP limit. Direct access defaults to distrusting forwarding headers. Account-level throttles are shared in PostgreSQL; IP counters are per API process, so multiple API replicas also need shared edge IP limiting. Production migration and runtime roles should be separated. Configure backups and deployment monitoring before serving real learners.

An initial administrator can be bootstrapped only through the existing local CLI using BOOTSTRAP_ADMIN_EMAIL/BOOTSTRAP_ADMIN_PASSWORD; it rejects execution when an administrator exists and records an audit entry. No public role-granting endpoint was introduced and no persistent privileged demo account was created.

## Verification

Run `npm.cmd run test:auth` for real PostgreSQL integration tests. TEST_DATABASE_URL must name a dedicated database ending in `_test`; the runner rejects other targets. Fixtures use random credentials and are removed. Run `node --test tests/*.test.mjs`, `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build` for the existing full checks. Browser checks use `$env:PW_DISABLE_TS_ESM = '1'` with the installed Playwright version on Node 24, one worker, and a 60-second case budget.

Final verification: workspace TypeScript, ESLint and production build pass; Prisma migration diff reports no difference. All **61 domain/localization checks** and **15 real PostgreSQL authentication/security integration tests** pass. The integration tests cover real persistence, safe failures, normalization, mass assignment, CSRF, body limits, cookies, role/group ownership, duplicate enrollment, account isolation, password changes, reset expiry/reuse/concurrency, queued provider retry with mocked transport, session expiry and throttling. They also prevent unauthenticated session inspection from clearing a newer login cookie.

The full desktop/mobile browser run passed 78 of 86 cases initially. Fixes addressed login-cookie races, guest quiz initialization and header navigation/hydration. A targeted 12-case rerun passed 11 cases; the remaining desktop language-state case ran while provider source was changing and passed in a separate source-frozen rerun. Thus **all 86 distinct browser cases passed across runs**, not one clean 86-case run. The reruns include real registration, duplicate-account rejection, invalid login, role redirects and role-specific settings, real course enrollment, server-side expiration, account changes, logout-all, persistent quiz/reading progress, and language switches. Existing cinematic, editor, AI transport/error and navigation regressions are included in the broader run. HY/EN/RU form screenshots were reviewed at 375/768/1440px; narrow header checks also cover 320px. Browser fixture accounts/enrollments are removed; a database check confirmed none remained.

A separate real API process restart preserved a freshly registered account, its session and saved reading progress. The local database remains connected and the existing seed's published course is available. Recovery transport tests use explicit mocks and no real email or live OpenAI success is claimed.

## Remaining boundaries

Actual recovery-email delivery needs Resend credentials and a verified sender; provider transport tests use an explicit mock. Live OpenAI/provider billing, external email inbox delivery, production TLS/proxy configuration, backups, multiple-replica load and physical-device testing are unverified. The preserved isolated execution runner is still unavailable: authoritative programming-exercise execution/grading and derived skill scores are not accepted as operational. DRAFT exercises remain unpublished, and sample reading/self-check results are never presented as authoritative assessment grades. Authentication is locally functional with a real database; this does not establish full-platform production readiness.

## Changed files

- API: `apps/api/src/{auth,auth-routes,password-recovery,learning-progress,server}.ts`.
- Shared validation: `packages/shared/src/contracts.ts`.
- Database: `prisma/schema.prisma`, the three new migration directories above.
- Web infrastructure: `apps/web/{next.config.ts,package.json}`, `src/lib/api.ts`, root layout and catch-all page.
- UI/session: `Header`, `AuthForm`, `SessionProvider`, `ProfileSettings`, `AccountWelcome`, `EnrollButton`, `LocaleProvider`, `AppShell`, `DataView`, learning `CourseCatalog`, `CourseProgress`, `LessonQuestions`, `LearningPages`; `auth.css`, `header.css`; `messages/{hy,en,ru}.json`.
- Tooling: root package test script, `.env.example`, `scripts/{setup-local-database,test-auth,verify-auth-restart}.mjs`, bootstrap password bounds in `scripts/create-admin.ts`.
- Tests: `tests/integration/auth.test.mjs`, `tests/e2e/auth.spec.ts`; existing header/responsive/global-layout expectations updated for registration controls and the real reset form.
- Documentation: this report, `docs/acceptance-report.md`, `docs/database.md`.

Design references: [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [Resend send-email API](https://resend.com/docs/api-reference/emails/send-email), [Next.js rewrite ordering](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites).
