# OpenAI 429 diagnosis — 2026-10-18

## Confirmed root cause

A genuine request using the existing server key and `gpt-4.1-mini` returned:

```json
{
  "providerStatus": 429,
  "providerCode": "credit_balance_exhausted",
  "providerType": "insufficient_quota",
  "providerRequestId": "req_dae611f207fa48149c5b66da701662bd"
}
```

This is an upstream OpenAI credit-balance failure. It is not the application's rate limiter or an observed frontend duplicate. The old adapter classified only the exact code `insufficient_quota` as quota exhaustion, ignoring its error type and newer specific codes. It consequently labeled `credit_balance_exhausted` as a temporary rate limit and offered manual retries.

The official SDK is installed (6.49.0); the server-only key exists and was not changed. A genuine `models.retrieve('gpt-4.1-mini')` succeeded. Organization/project overrides are unset, so the API key's default project is used. No `NEXT_PUBLIC_` OpenAI key was found. The Next.js server loads the root `.env` through `scripts/web.mjs`; this route does not use a browser-side SDK.

A second genuine request through the complete tutor adapter produced `AI_QUOTA_EXCEEDED` without a retry, with provider request ID `req_a6998cbf45f44ba885f019dbbcef0e14`.

The authenticated browser then sent the exact Armenian question through the real application route, without mocked provider data. The result was HTTP 429 / `AI_QUOTA_EXCEEDED`, `origin: openai`, `retryable: false`, application request ID `cc21b34a-1b6e-4958-a2ef-f0d6322b33b3`. The UI displayed the Armenian billing explanation, retained the question, sent one POST, and offered no retry button. **A successful real assistant answer and follow-up remain BLOCKED by API credits.**

## Changes

- `apps/web/src/server/openai-recovery.mjs`: classify quota/billing by both code and type; recognize credit, project spend, organization spend and organization usage failures; never treat unidentified 429s as known temporary errors. Parse Retry-After seconds/dates and retry-after-ms. Sanitize diagnostic fields with allowlists and support the current SDK's `requestID` property.
- `apps/web/src/server/lesson-ai.mjs`: use the recovery policy; keep SDK retries disabled. Only recognized temporary provider 429s get at most two retries with exponential backoff/jitter, honoring Retry-After and the total request-time budget. Long Retry-After delays return to the client instead of being shortened. Network/timeouts, quota, billing, unknown 429s and programming errors are not automatically replayed. Preserve tutor context, language validation, consent and authorization.
- Application allowance remains 30 requests/hour and two concurrent requests **per authenticated user**, replacing the old allowance shared by all students. An aggregate cap of eight active requests remains in place, with bounded bucket storage and explicit retry timing. This is still an in-process limiter; multiple server instances need a shared limiter store for a deployment-wide budget.
- `apps/web/src/app/api/ai/chat/route.ts`: use the identity returned by server-side authentication; distinguish `application`/`openai` error origins; forward retry timing in JSON and the HTTP Retry-After header.
- `apps/web/src/components/learning/LessonAssistant.tsx`: retain the existing synchronous in-flight guard and completed-exchange history. Disable request actions during a server cooldown; retain the question on failure; no automatic frontend POST retry or effect-driven POST is introduced.
- `apps/web/messages/{hy,en,ru,source-index}.json`: clear localized billing/unknown-limit/cooldown copy through the existing catalogs.
- `.env.example`: document optional server-only `OPENAI_ORG_ID` and `OPENAI_PROJECT_ID`. The existing `.env` and key are untouched.
- `scripts/diagnose-openai.mjs`: repeatable owner-only diagnostic. Default mode does not call OpenAI; `--live` checks model access, sends the genuine Armenian question, and attempts a real follow-up only after a successful first answer. It logs sanitized status rather than secrets or prompts.
- Tests: `tests/openai-recovery.test.mjs`, updated explicit temporary-limit fixture in `tests/learning.test.mjs`, `tests/e2e/ai-rate-limits.spec.ts`, opt-in `tests/e2e/ai-live.spec.ts`.

No schema, course/lesson content, authentication implementation, hidden tests, shared code runner or UI design changes were made. Diagnostic test accounts are removed afterward.

## Owner action

1. In [API billing](https://platform.openai.com/settings/organization/billing/overview), select the organization/project associated with the existing key and restore its API credit balance. The observed code specifically identifies exhausted credits; it does not establish that a project or organization spending cap was reached.
2. Confirm that this is the intended project. Set optional scope overrides only if needed and if that key belongs to the chosen scope; do not replace or expose the key. Restart the Next.js process only if environment settings change.
3. Run `node scripts/diagnose-openai.mjs --live`. Operational success requires both real-answer and follow-up success records. Then verify the browser assistant again. Adding credits requires owner access and cannot be completed through a code change.

For an authenticated browser diagnostic, run PowerShell:

```powershell
$env:PW_DISABLE_TS_ESM = '1'
$env:OPENAI_LIVE_DIAGNOSTIC = '1'
npm.cmd run test:e2e -- tests/e2e/ai-live.spec.ts --project=desktop --workers=1 --timeout=120000
```

The live browser case reports a billing block as a diagnosed condition; a passing diagnostic case is not a successful AI-answer claim. Its success path verifies real Armenian output and a second real follow-up. Keep the live opt-in unset for ordinary CI runs to avoid unintended paid requests.

## Verification

69 dependency-free domain checks passed, including quota classification, redaction, Retry-After, bounded retries, cancellation, per-user isolation, model scope and existing tutor/language protections. The 18-case desktop/mobile browser regression run passed, with explicitly mocked provider transport for successful replies, duplicate/cooldown and multilingual billing scenarios. The real browser diagnostic reached OpenAI and confirmed the credit block. Its first attempt stopped at login before any provider call; the subsequent attempt reached OpenAI successfully and reproduced the actual billing failure. No successful real answer was fabricated.

Final TypeScript, lint and production-build results are recorded in `acceptance-report.md`. Initial network probes were blocked by sandbox EACCES; approved outside-sandbox probes produced the genuine upstream diagnosis above.

References: [OpenAI error codes](https://developers.openai.com/api/docs/guides/error-codes), [OpenAI rate-limit guidance](https://developers.openai.com/api/docs/guides/rate-limits). The installed official SDK source was inspected to confirm default retries and `requestID` naming; this application explicitly uses `maxRetries: 0` and its own narrow, bounded policy.
