# Lesson AI assistant repair — 2026-10-17

## Findings and root causes

- Inspected frontend submission, Next route, strict payload/response parsers, Fastify session contract, scripts and safe environment presence. Root `.env` is absent; `OPENAI_API_KEY`, `OPENAI_MODEL`, enable flag and APP_BASE_URL are unset. No keys were printed or invented.
- The previous integration also required a third enable flag set exactly to `true`; key/model alone silently selected authored fallback. This is now an optional explicit disable switch (`false`).
- Previous error handling caught all provider errors, hid the actual status and returned the same teacher-authored response. It never provided a genuine answer to the student's arbitrary question when unavailable.
- Frontend displayed a conversation but sent only the latest question. Follow-up context was lost.
- Official OpenAI SDK was not installed or declared; previous adapter used raw fetch. SDK v6 is now declared and the real path calls `client.responses.create`. Installation attempt `npm.cmd view openai version --fetch-retries=0 --fetch-timeout=15000` failed with network EACCES; no cached SDK was found. No live SDK/provider success is claimed.
- The original reported UI error could not be reconstructed as a provider failure without a configured provider. Confirmed local blocker is absent configuration; the repaired actual endpoint now reports `503 AI_KEY_MISSING`, rather than presenting an authored reply as generated output.

## Changes

- `apps/web/src/server/lesson-ai.mjs`: lazy official SDK, Responses API, configured model, actual question, trusted public lesson context, bounded last four completed exchanges, Armenian tutoring instructions, no tools/hidden grader material, `store:false`, 20s timeout, no automatic retries, process-local quota/concurrency caps, per-error mapping and allowlisted JSON diagnostics. No hardcoded chat answers remain.
- `apps/web/src/app/api/ai/chat/route.ts`: bounded 80KB JSON, strict history validation, existing same-origin guard and immutable public lesson allowlist. Configured paid chat additionally validates the actual session through fixed internal `/api/me` (401/403/503 fail closed). Anonymous sample reading does not grant paid chat access. Private task contexts are not accepted by this endpoint.
- `apps/web/src/components/learning/LessonAssistant.tsx` and scoped learning styles: student/AI bubbles, visible loading, automatic scrolling, Enter/Shift+Enter and IME handling, disabled controls while sending, bounded history, retry without duplicate messages, clear conversation, explicit consent and configuration/error messages. Plain React text rendering avoids unsafe HTML.
- `scripts/web.mjs` plus web package scripts: load ignored root `.env` without Node env-file flags propagating into Next build workers. The first build exposed `--env-file-if-exists= is not allowed in NODE_OPTIONS`; the launcher fixes that failure.
- `apps/web/next.config.ts`: optional separate build output (`ARMTEC_NEXT_DIST_DIR`) for verification without overwriting a running dev server; `.next-build` ignored in Git/ESLint.
- `.env.example`, README, tests and checkpoint docs updated.

## Verification actually run

- Web TypeScript: passed.
- ESLint: passed after excluding generated `.next-build` files.
- Native tests: 46 passed, covering actual SDK method/payload contract using an injected test client, follow-up history, all provider error mappings, consent, session authorization failures, bounds, limit release and redacted diagnostics. These are mock transport tests, not live OpenAI responses.
- Eight desktop/mobile learning browser cases: passed. Exact Armenian question `Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։` sent through UI; follow-up includes prior user/assistant exchange; response rendering, clear, retry, Shift+Enter and consent tested using explicitly mocked HTTP transport. Real route tested separately for missing key (503) and foreign origin (403).
- Standard production build attempted. Initial launcher issue fixed; retry reached webpack compilation but failed because installed offline runtime lacks `@tailwindcss/postcss`. No production build PASS is claimed. Dependency download is blocked; no unrelated styling dependencies removed to hide this.
- Live requested scenario (successful OpenAI request, generated Armenian answer, contextual follow-up): **BLOCKED**, no credentials/model/installed SDK or running authenticated database/API environment. Provider failures/model validity cannot be diagnosed against a real account yet.

## Operator setup / exact next action

1. Restore permitted npm registry access and run `corepack pnpm install` from root. Resolve/install declared SDK v6 and generate the workspace lockfile; none is fabricated here.
2. Copy `.env.example` to ignored `.env` if absent. Set actual `OPENAI_API_KEY` and an account-accessible Responses-compatible `OPENAI_MODEL`. Do not paste secrets into chat/source or use NEXT_PUBLIC_ prefixes. Optional enable flag may remain empty; `false` disables.
3. Configure DB/session environment and start the existing API/authentication stack. AI cannot bypass login when the API is unavailable. Set APP_BASE_URL to the exact browser origin for deployed environments.
4. Restart using `corepack pnpm dev`; sign in with a real learner account. Open `/courses/javascript-himunqner/variables`, give transmission consent, ask the exact Armenian question above and ask `Իսկ const-ը ինչո՞վ է տարբերվում։`.
5. Verify real provider response and safe server request ID, rerun build/tests, record the result. This is the remaining live verification, not completed here.

Official contract checked: https://developers.openai.com/api/reference/typescript . `store:false` is not a claim of zero provider retention. Chat stays in page memory; clearing/navigating removes it. Quotas are process-local; distributed deployment needs shared limits.

Final regression run: all 20 desktop/mobile browser cases passed (57.3 seconds), including the eight assistant/learning cases and 12 existing public/editor cases. Web TypeScript, ESLint and Git diff whitespace checks passed. No live-provider or production-build status changed.
