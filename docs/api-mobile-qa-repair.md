# API, favicon and mobile QA repair — 2026-10-17

## Observed 503 root cause (not an assumption)

The root `.env` now contains an API key and `OPENAI_MODEL=gpt-4.1-mini`; values were not printed, changed or exposed. The still-running Next process was started before the owner added the key. Before restart:

- `node scripts/ai-status.mjs`: key configured, requested model selected; SDK absent; auth API not ready.
- Actual GET `/api/ai/chat`: configuration unavailable / missing key.
- Actual POST `/api/ai/chat`: **503 AI_KEY_MISSING**, request ID `b4007d9c-5950-454a-975e-2ea9d93d3cb0`.

This was stale process configuration, not an observed OpenAI billing/model error. No upstream request occurred on that path.

The application on port 3000 was restarted using the existing root-env-aware offline launcher. After restart:

- Actual readiness GET: **AI_SDK_MISSING**; the key is recognized, but the official SDK is not installed.
- Actual anonymous POST: **401 AUTH_REQUIRED**, safe logged request ID `0378d54a-b329-44a8-b103-0ed0818d07f7`. Server JSON log confirmed the same status/code; authorization was preserved.
- SDK installation attempted again, failed with network **EACCES** to registry.npmjs.org. Cache inspection found neither OpenAI nor Tailwind PostCSS packages to recover.
- One explicitly authorized real Responses API diagnostic was attempted using the existing key/model and the specified Armenian question. This diagnostic used native HTTP solely to test upstream reachability, not as a replacement integration. It failed **before any provider HTTP response** with network **EACCES**. No raw provider message/key/headers were logged. Key validity, model account access, billing and quota therefore remain unverified. No live AI success is claimed.

## Repeated requests and API changes

Inspection found no automatic chat POST effect and SDK retries were already zero. Submission uses a synchronous in-flight guard. The actual UX problem was that known unconfigured/unavailable setup still allowed repeated manual submits, and every failure offered retry.

- GET readiness now checks SDK resolution/initialization without calling OpenAI; it reports a safe code/message and browser timeout budget.
- Known setup failures disable chat submit/actions, keep the question and show an explicit availability refresh (GET only). No fake response is substituted.
- Exactly one POST per pending user action. No automatic POST retries. Only transient errors get a retry control; at most two manual retries per submission. Credentials/configuration/model/billing failures do not receive retry.
- `OPENAI_TIMEOUT_MS` is optional, bounded to 1000–60000ms, default 20000. Client timeout follows the server budget plus six seconds; SDK maxRetries remains zero.
- Distinct status taxonomy: configuration/dependency unavailable 503; user auth 401/403; provider credentials/model/request denial 502; quota/rate limits 429 (billing-configuration failure 502); timeout 504; provider service outage 503; client cancellation 408; application programming error 500. Safe `retryable` flags and request IDs accompany errors.
- Unknown programming errors are no longer mislabeled as service-unavailable 503. Logs retain safe codes/request IDs and allowlisted network codes; never keys, raw upstream bodies, cookies or student text.

## Favicon and preload investigation

Added `apps/web/src/app/favicon.ico`: a valid 32x32 ICO, recognized by Next App Router metadata. Direct `/favicon.ico` now returns **200 image/x-icon**, 4286 bytes. Metadata references it. This asset does not add a logo to the navigation.

No explicit application preload configuration exists. Browser inspection found Next's generated webpack script preload and confirmed that the same script is actually used. No unused-preload warning reproduced during a 6.5-second post-load observation, either before or after the fix. No legitimate preload was removed or warning suppressed. A different warning/resource from the owner's original browser session cannot be diagnosed without that resource identity; no claim that an unseen warning was fixed.

## Mobile and learning behavior

The assistant previously called page-level `scrollIntoView` on mount, even with no conversation. At 375x667 this moved the initial page to scrollY 5619. Chat now scrolls only its own log after activity; initial lesson scrollY stays zero.

Scoped learning CSS adds safe Armenian heading/legend wrapping, flexible answer text, explicit radio alignment, 44px touch targets, readable assistant actions, 16px mobile text inputs to avoid iOS focus zoom, bounded chat height, full-width mobile submit, code-panel containment and aligned consent controls. Existing content, premium gradients, backend and database records were preserved.

Browser tests verify: multiple-choice check; `typeof` written answer; correct feedback and 2/4 summary; local read-progress update and retention across lesson reloads; quiz answers/question retained after AI failure; 375x667, 768px and desktop widths without page overflow or unhandled JS errors. Progress remains explicitly browser-local reading marks, not server grades. Authenticated protected task-editor flow cannot be fully exercised without the real DB/API; existing CodeMirror implementation is preserved.

## Files changed

- `apps/web/src/server/lesson-ai.mjs`
- `apps/web/src/app/api/ai/chat/route.ts`
- `apps/web/src/components/learning/LessonAssistant.tsx`
- `apps/web/src/app/learning.css`
- `apps/web/src/app/favicon.ico`
- `.env.example` (optional timeout documentation; actual `.env` untouched)
- `tests/learning.test.mjs`, `tests/e2e/learning.spec.ts`, new `tests/e2e/lesson-qa.spec.ts`
- README and implementation/acceptance checkpoint docs.

## Verification

- TypeScript and ESLint passed.
- Native test result appended below.
- **20 browser cases passed** (1.8 minutes): desktop/mobile learning + focused QA. Successful AI transport cases are explicitly mocked tests; real readiness/auth/origin failures are checked independently.
- Favicon 200 and valid ICO header verified.
- No unhandled page errors or unused script-preload warnings in tested lesson flows. Narrow-screen screenshots inspected.
- Production build attempted with separate `.next-build` output; **blocked by missing installed @tailwindcss/postcss**, not passed. Package installation is restricted by EACCES.
- Live authenticated OpenAI lesson request **BLOCKED**: SDK absent, auth API/DB not ready, provider network access denied. Do not mark operational.

## Next bounded action

Restore normal package-registry and api.openai.com network access, run `corepack.cmd pnpm install`, configure/start the real DB/API/session stack, then restart with `corepack.cmd pnpm dev`. No new key is requested; the existing key stays in ignored root `.env`. Run `node scripts/ai-status.mjs`, sign in and execute the exact Armenian question and follow-up on the lesson. Re-run production build after dependencies are installed. The current UI preview is running at http://127.0.0.1:3000.

Final native result: 52 tests passed, 0 failed. Client cancellation mapping (408) and safe network diagnostic codes were added and verified.
