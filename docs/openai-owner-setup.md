# Owner OpenAI configuration — 2026-10-17

## Exact secret location

The canonical ignored server environment file is:

`C:\Users\COMP\Desktop\ArmTecAI\.env`

It has been created with an empty `OPENAI_API_KEY=` and `OPENAI_MODEL=gpt-4.1-mini`. Paste the new key after the equals sign on the OPENAI_API_KEY line, in the local editor only. No secret was requested, generated, printed or committed. Existing nonempty values were preserved by the preparation step. `git check-ignore .env` confirms exclusion.

The Next server is `apps/web`, with `/api/ai/chat` implemented as a Next Route Handler. `scripts/web.mjs` loads the canonical root `.env` before starting Next. The separate Fastify service at `127.0.0.1:4000` supplies real session validation through `/api/me`; no authentication bypass was added. The offline preview launcher also loads root `.env` but does not start an authenticated API/database.

## Findings

Before this update root `.env` did not exist, key/model were unset and official SDK was absent. The current endpoint correctly reported missing-key 503. Existing Responses SDK adapter, Armenian conversation UI, strict payload validation, bounded history, public lesson projection, origin/session guards, timeout, quota and safe logging were inspected and retained.

The official SDK v6 remains declared in `apps/web/package.json`; an actual SDK installation attempt into ignored temporary tooling failed at registry.npmjs.org with EACCES. No replacement fake package or simulated production answer was created. Standard dependency installation must succeed before a real request.

## Improvements

- Root `.env` prepared; `.env.example` documents the requested model without credentials.
- Tutor instructions explicitly cover Armenian JavaScript teaching, beginner examples, line-by-line code analysis, syntax/logic uncertainty, untrusted user/context strings, no code execution and no complete graded solution disclosure.
- Validated hint levels 1–3, requested explicitly through UI, advancing only after successful responses, stopping after the third and resetting when the conversation is cleared. This is the public lesson chat's session-local guidance UI; it does not replace the separate persisted graded-task hint policy.
- Billing-not-active and billing-limit errors get a distinct safe Armenian diagnosis.
- `scripts/ai-status.mjs` checks configuration presence, SDK resolution and authentication API readiness without showing secrets or calling OpenAI. It intentionally exits nonzero when setup is incomplete.

## Restart and test commands

From the workspace root, with package-registry access restored:

```powershell
corepack.cmd pnpm install
node scripts/ai-status.mjs
corepack.cmd pnpm dev
```

Stop the existing development process with Ctrl+C in its terminal before starting the replacement. The normal dev command starts web and API and needs the existing database/session configuration described in README. If both services are already configured/running, restart only the web process with `corepack pnpm --filter @armtec/web dev`. Do not run an additional web process on the occupied port.

For the existing UI-only cached preview use `node scripts/dev-offline.mjs`; this previews the UI and loads `.env` but cannot supply the required authenticated backend by itself.

After inserting the key, installing dependencies and starting the real API/database:

1. Sign in with a real account at the same origin as the lesson page.
2. Open `/courses/javascript-himunqner/variables` and enable transmission consent.
3. Ask `Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։` and verify an actual successful backend/provider response and Armenian example in the UI.
4. Ask `Իսկ const-ը ինչո՞վ է տարբերվում։` and verify relevant follow-up context.
5. Request hints 1/3, 2/3, 3/3; verify bounds, retry and clear behavior.
6. Record the safe request ID and verification result; never copy the key, session cookie or raw student conversation into logs/reports.

Model is preserved exactly as requested. Official documentation checked: [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini); actual project/model availability and billing require a real authorized request.

## Actual verification and blockers

- 48 native tests passed. Includes empty/long input, consent/session failures, provider authentication/model/quota/billing/network/timeout failures, bounded history, sequential calls/limit release, requested model payload and all three hint levels. Provider success/error transports are test doubles only.
- Web TypeScript and ESLint passed; formatting and whitespace checks passed.
- Browser learning suite run for desktop and 360px mobile: exact question, follow-up history, retry, consent, clear, three hint levels and real missing-key/origin failures. Final outcome appended below.
- `node scripts/ai-status.mjs`: environment file exists; model configured/requested model selected; key missing; SDK absent; auth API not ready; live OpenAI not verified.
- Production build attempted using separate `.next-build` output: failed at missing installed `@tailwindcss/postcss`. Did not remove styles or bypass build checks to hide this.
- SDK install failed with network EACCES. No live request or real account/model/billing verification was possible.

Next bounded action: owner fills the key locally, restores dependency installation and the real authenticated API/database, restarts the services, then executes the live question/follow-up above. No claim of operational live AI until that succeeds.

Final browser result: all 10 desktop/mobile learning cases passed (46.5 seconds), including the three explicit hint levels. Mocked success paths are labeled as such; no live authenticated OpenAI success was obtained.
