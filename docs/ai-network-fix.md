# AI assistant network repair — 2026-10-29

## Exact cause

The actual Next development logs recorded two authenticated failures:
`AI_NETWORK_ERROR`, HTTP 502, `networkCode: EACCES`, in 5–56 ms. The Next server
was running inside the restricted execution sandbox, which denied outbound
OpenAI connections. This was not a bad model, missing key, quota response,
PostgreSQL failure, invalid request or response-parsing failure.

The same root environment and installed SDK, run outside that sandbox after
approval, successfully retrieved `gpt-4.1-mini` and completed one real 64-token
Responses API test. It returned Armenian text (99 characters); no API key or
provider error body was logged. Current credentials, model access and quota were
therefore sufficient for that test. No billing/account change is indicated by
the observed evidence; future account status cannot be guaranteed.

Restarted the real frontend on localhost:3000 outside the sandbox. API remains on
127.0.0.1:4000. No security sandbox was globally disabled, TLS verification was not
disabled, and no authentication or database records were changed by this repair.

## Actual request flow

1. LessonAssistant posts the question, completed conversation history, lesson ID,
   locale and explicit consent to same-origin `/api/ai/chat`.
2. The existing Next Node-runtime route handles this local route before the
   afterFiles `/api/*` rewrite. It is not proxied as a chat request to Fastify.
3. Next reads allowlisted public lesson context. Database lesson content and real
   session validation use the existing API origin on port 4000.
4. Next's server-side OpenAI SDK 6.49.0 calls the official
   `https://api.openai.com/v1/responses` endpoint with the configured model,
   `store:false`, validated language, bounded context and deadlines.
5. Completed assistant output text is extracted into the existing structured JSON
   response and rendered in the chat. No authored text replaces provider answers.

OPENAI_API_KEY and OPENAI_MODEL are present in the root server environment.
There are no competing apps/web or apps/api environment files. No proxy,
custom OPENAI_BASE_URL, organization or project override was configured.
The existing Responses payload and completed-output parser are compatible with
the installed SDK. No dependency upgrade or API migration was necessary.

## Targeted fixes

- Replaced generic credential/billing 502 mappings: invalid OpenAI credentials
  now return 401/AI_KEY_INVALID; billing and quota return 429 with distinct
  nonretryable codes. Temporary rate limits keep bounded retries/Retry-After;
  provider outages remain 503, connection errors 502 and timeouts 504.
- Added allowlisted cause-chain diagnostics for network policy and TLS failures.
  EACCES/EPERM become 503/AI_NETWORK_BLOCKED; certificate failures become
  503/AI_TLS_ERROR. Armenian, English and Russian messages identify an operator
  problem and do not encourage useless retry loops. No raw exception, key, URL,
  prompt or stack trace is sent to the browser.
- The readiness GET remains free of live provider calls and now explicitly says
  `providerVerified:false`. `available` means local configuration/SDK readiness,
  not verified network access, model authorization or credit availability.
- Browser timeout budget now includes 5 seconds for database lesson lookup,
  3 seconds for session validation and 2 seconds of response margin, in addition
  to the configured provider deadline. Default is 30 seconds; maximum is 70.
- Tutor instructions explicitly include related JavaScript, HTML, CSS, React and
  Node.js questions, while retaining Armenian-language enforcement, consent,
  progressive hints and protection of hidden tests/reference solutions.
- Reproduced Next's sticky-header scroll warning during client lesson navigation.
  Added an aria-hidden zero-height normal-flow target before the existing header,
  allowing Next to locate its scroll target without skipping the sticky element.
  Header height remains 83px and positioning remains sticky on desktop/mobile.

Error semantics and SDK use were checked against the installed source and the
[official TypeScript SDK reference](https://developers.openai.com/api/reference/typescript)
and [OpenAI error guidance](https://developers.openai.com/api/docs/guides/error-codes).
The model choice was retained.

## Verification and limits

- Genuine external SDK test: model access succeeded; real Responses completion
  succeeded with Armenian output. It was intentionally limited to 64 output
  tokens and logged only booleans/counts, not credentials.
- Actual local endpoint: GET 200 with configuration readiness and 30000ms browser
  budget; malformed JSON returns structured 400/INVALID_JSON; missing session
  returns structured 401/AUTH_REQUIRED, request ID and no fabricated reply.
- 88/88 dependency-free tests passed, including new credential/billing HTTP
  statuses, cause-chain redaction, translated permanent network errors, five
  programming subjects and unverified-provider readiness.
- Workspace TypeScript, ESLint and full production build passed. The existing
  Next ESLint-plugin advisory remains informational.
- Direct Chromium UI checks at 1440px and 375px passed four injected error cases
  each: invalid key, quota, blocked network and TLS. Question and consent remain;
  submit validation and manual retry policy remain; no page errors or overflow.
  Those UI transports were injected tests, not claims of genuine chat replies.
- Sticky warnings reproduced before the marker; both viewports report zero after
  it, with the same 83px sticky header. Existing lesson navigation works.
- The checked-in Playwright runner again stalled without output. It was
  interrupted; direct Chromium checks are reported separately from a suite pass.
- No connected owner browser is available through the browser plugin. An existing
  account/session was confirmed only by read-only counts; no cookie was inspected
  and no new account or session was created. Requested a signed-in question from
  the owner to confirm the entire authenticated HTTP route after restart.
  Until that result is observed, a live authenticated `/api/ai/chat` 200 is not
  claimed. Direct provider success and endpoint protection are verified separately.

## Required configuration and restart

Keep the existing root `.env`; this repair does not change it:

```dotenv
# Keep the existing secret value locally; never use NEXT_PUBLIC_ for it.
OPENAI_API_KEY=<existing secret>
OPENAI_MODEL=gpt-4.1-mini
APP_BASE_URL=http://localhost:3000
# Optional:
OPENAI_TIMEOUT_MS=20000
OPENAI_LESSON_CHAT_ENABLED=true
```

OPENAI_ORG_ID/OPENAI_PROJECT_ID are optional only when an explicit scope is
needed. API_PORT defaults to 4000; optional API_INTERNAL_URL selects another
trusted backend origin. Do not point OPENAI_BASE_URL at the local API.

In a normal PowerShell terminal with outbound HTTPS/DNS access to api.openai.com,
from `C:\Users\COMP\Desktop\ArmTecAI`, use `corepack pnpm dev` after stopping
duplicate development processes. If the API is already running, restart only the
web with `corepack pnpm --filter @armtec/web dev`. Root environment edits require
a web restart. A restricted agent sandbox needs explicit process/network approval;
source-code retry changes cannot grant network access. Do not disable TLS checks.

For future external account errors: 401 requires an active correct API key;
429 quota/billing codes require the owner to inspect API credits/project spending
limits. Neither condition was observed in the successful live probe for this fix.

## Files changed for this AI repair

- apps/web/src/server/lesson-ai.mjs
- apps/web/src/server/openai-recovery.mjs
- apps/web/src/components/learning/LessonAssistant.tsx
- apps/web/src/components/Header.tsx
- apps/web/messages/hy.json
- apps/web/messages/en.json
- apps/web/messages/ru.json
- tests/learning.test.mjs
- tests/openai-recovery.test.mjs
- tests/e2e/lesson-qa.spec.ts
- docs/ai-network-fix.md (new)
- docs/acceptance-report.md
- README.md

Ignored .cache scripts are diagnostic artifacts. No `.env`, authentication,
Prisma schema/migration, PostgreSQL data or /SRAM implementation was changed.
