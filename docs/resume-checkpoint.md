# Resume checkpoint — 2026-10-19

Recovery task completed at the user's request. Preserve all existing changes; do not restart or reset the project. This checkpoint does not schedule an automatic restart.

## Latest resumed verification

- All 24 affected desktop/mobile E2E cases passed in `test-results/resumed-affected` (9.6 minutes), including teacher upload/review, catalog/lessons in all locales, shared editor and public localization. Earlier catalog stall and editor setup rejection did not recur; their exact historical causes remain unconfirmed.
- Domain 74/74, authentication integration 15/15, course integration 6/6, TypeScript, ESLint and production build passed. Course integration needed execution outside the sandbox after Node's `os.userInfo()` failed with `uv_os_get_passwd ENOMEM` before seed/tests inside the sandbox.
- Full 138-case browser suite completed successfully: **136 passed, 2 skipped, 0 failed** (24.8 minutes). The two existing opt-in live OpenAI tests were skipped; no new skips were introduced. Artifacts: `test-results/resumed-full`, JSON `.cache/e2e-resumed-full-report.json`.
- This resumed turn has only formatted the editor login diagnostic; existing application fixes were retained and verified.

## Current task

Repair `tests/e2e/academy-workflow.spec.ts`, then run affected E2E tests, full suite, TypeScript and production build. Existing five-course implementation, database records, authentication, locales and AI integration must remain intact.

## Completed and verified

- Fixed staff/public logout selectors and navigation races, waited for actual saved teacher review, and strengthened database/private-upload assertions. Workflow uses a genuine teacher with an assigned course group.
- Reproduced authenticated progress reads returning HTTP 429 from the shared application read bucket. Session aliases and `/api/academy/me` now use independent bounded 100/minute route buckets. Authentication, ownership, role checks and mutation limits remain enforced.
- Added integration regression proving bucket isolation and retained throttling.
- Affected desktop/mobile workflow: **2/2 passed**, artifacts in `test-results/academy-workflow-final-recovery`.
- Domain checks **74/74**, authentication integration **15/15**, course integration **6/6**, TypeScript, ESLint and production build passed before the later FAQ translation edit.
- Details are in `docs/acceptance-report.md`, section “Design workflow recovery and full regression”.

## Historical interrupted full browser run (superseded by successful resumed run)

The 138-case run was terminated at the user's request after reaching approximately case 73. **Full suite has not passed.** Artifacts: `test-results/complete-recovery-final`; optional JSON reporter target `.cache/e2e-recovery-final-report.json` may be incomplete.

Failures observed before cancellation:

1. Desktop `learning-editor-preservation.spec.ts`: login setup returned a non-success response. Cause remains unconfirmed. Added status/error-code assertion diagnostics; an isolated rerun was started but its final output was not read.
2. English and Russian standalone FAQ title remained Armenian. Added `PublicTitle.faq` to existing HY/EN/RU message catalogs. This correction still needs verification and a new production build. It does not restore the removed homepage FAQ section or navigation item.
3. Mobile academy English catalog expected five cards but found zero. Inspect saved failure context and network responses; cause is not yet established.

## Historical next steps (completed in resumed verification above)

1. Read current files and saved outputs before editing. Check any isolated editor run artifacts in `test-results/editor-recovery-check`.
2. Diagnose the remaining login/catalog failures; repeated diagnostic runs may have consumed existing login rate budgets, but this is not a confirmed cause. Do not weaken protection or disable tests.
3. Rerun affected tests first, then the full suite without overlapping browser runs.
4. Repeat domain, TypeScript, lint and production checks after final changes. Update acceptance report with exact outcomes, including incomplete checks.

PowerShell uses `npm.cmd`. Playwright on this environment needs `$env:PW_DISABLE_TS_ESM='1'`. Previous full command: `npm.cmd run test:e2e -- --workers=1 --timeout=90000 --reporter=line,json --output=test-results/complete-recovery-final`.

Application/API/PostgreSQL services were left running when tests stopped; verify their current state before resuming. Never print environment secrets. Integration tests require the dedicated `_test` database. No new database migrations were made during this recovery task.

Existing infrastructure limitations remain: paid OpenAI verification previously failed with `credit_balance_exhausted` / `insufficient_quota`; no successful paid reply is claimed. Isolated learner-code execution and malware scanning remain unavailable. Preserve fail-closed execution behavior.
