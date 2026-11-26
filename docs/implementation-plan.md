# Implementation plan

Local source prototype. No production readiness claim.

- [x] P0 inspect empty root, initialize Git, record tooling constraints.
- [x] Create requirements matrix before application code.
- [ ] Foundations: Next/Fastify/Prisma source and draft 33-table SQL created; verify against PostgreSQL.
- [ ] CMS: scoped draft authoring/new versions and 30 seed problems created; publishing requires verified runner; integration tests pending.
- [ ] Runner: fail-closed dispatch contract; dedicated sandbox implementation and adversarial validation pending.
- [ ] AI: deterministic labeled hints and separate structured provider adapter created; route integration, quotas and testing pending.
- [ ] Adaptive rules and persisted evidence.
- [ ] Scoped analytics, assessment flows, full admin management.
- [ ] Install, migration, integration/E2E, visual/accessibility and build validation.

## NEXT STEP

Local UI preview now starts with `node scripts/dev-offline.mjs` at http://127.0.0.1:3000 using cached Next 16.4.2 / React 19.3.1. Home/auth/catalog HTTP routes respond, web typecheck and cached-tool lint pass. API/DB/runner are not running. See [runtime-status.md](runtime-status.md); exact pinned dependency installation remains a separate prerequisite.

Follow-up: cached-tool formatting/lint and shared-contract typecheck completed; see [verification-followup.md](verification-followup.md). PostgreSQL cluster initialization succeeded but Windows restricted-token errors prevented server startup. Full project installation remains blocked by registry EACCES.

Restore package-registry access; run `corepack pnpm install`, `corepack pnpm db:generate`, `corepack pnpm typecheck`. Then start a safe PostgreSQL instance, migrate/seed, and test auth/ownership against the database. See acceptance-report.md for remaining gaps.

## Session evidence

24 dependency-free tests passed on repeated final runs; .ts/.mjs syntax checks passed where run. Next build/lint/typecheck and database tests remain blocked by installation failure. `corepack pnpm install` with workspace-local cache reached npm but received EACCES. No Docker executable. No evaluated learner code, paid AI requests or deployment. Root source created directly, no nested project. Source OpenAPI inventory generated with 40 operations. SQL generation is a draft local helper, not a Prisma-engine verification. Final inventory counted 73 files and parsed all JSON files successfully (not a complete source/type review).

## Latest implementation checkpoint

Completed: public six-lesson Armenian learning course, self-check questions, local reading progress, server-side lesson OpenAI adapter/fallback, premium shared gradient tokens and alternating homepage sections. See design-and-learning-update.md for verification and next bounded action. Core DB/runner acceptance blockers are unchanged.

## AI repair next bounded action

Install dependencies with working registry access, configure real OPENAI_API_KEY/OPENAI_MODEL and authenticated DB/API, then run the exact live lesson question/follow-up and production build. See ai-chat-repair.md. Local code verification is complete; live provider verification remains blocked, not passed.

## Owner configuration checkpoint

Created ignored root `.env` with empty OPENAI_API_KEY and OPENAI_MODEL=gpt-4.1-mini; credentials must be inserted locally by the owner. Tutor and three-level public-lesson hint flow updated, billing errors distinguished, secret-safe setup diagnostic script added. See openai-owner-setup.md. Live verification is pending key/SDK/authenticated API; production build attempted and blocked by missing installed postcss plugin. No changes to schema, courses or premium design.

## API/mobile QA continuation

Completed local code fixes and QA recorded in api-mobile-qa-repair.md. Next: restore registry/provider connectivity, install dependencies, start real DB/auth API, restart web and run authenticated live lesson question/follow-up. Existing key was recognized after restart and was never changed. No extra secret is requested.
