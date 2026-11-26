# Architecture and implementation boundary

`apps/web`: Next App Router, same-origin `/api` proxy, Armenian public pages, cookie-backed server guards, responsive role shells, lazy CodeMirror.
`apps/api`: Fastify, Argon2id passwords, opaque 256-bit cookie sessions stored as SHA-256 hashes, Zod input validation, origin checks, rate limits, Prisma persistence. API binds loopback by default.
`packages/shared`: contracts and dependency-free deterministic domain rules.
`prisma`: normalized PostgreSQL schema and private seed fixture catalog. Reference solutions never imported in frontend.
`apps/runner`: disabled dedicated-host launch skeleton. No evaluator, queue worker or result channel exists yet. It is not an operational execution service.
`infra/compose.yaml`: local PostgreSQL and Redis only. Web/API run through pnpm on the host. Full app containerization and production manifests are pending.

## Current submission flow

Authenticate → check published task/enrollment → validate exact version, code size and idempotency key → transactionally persist UNAVAILABLE submission and event → return 202 → display truthful unavailable state. No JavaScript evaluation occurs in web/API. BullMQ is declared but not connected, and Redis is not a prerequisite for this fail-closed flow.

## Intended verified flow

Outbox + BullMQ → authenticated dedicated controller → one gVisor sandbox/job → trusted independent harness → bounded signed result channel → transactional result/score/history update → independent AI explanation job. Requires implementation, integration tests, crash recovery and adversarial verification. Student stdout cannot be authoritative results.

## Assumptions

Local open learner registration; first administrator through CLI; no default users/passwords. Seed tasks remain DRAFT pending reference validation. Summative assessment start/finish fail closed. No metrics are synthesized for authenticated dashboards. Public skills preview explicitly uses synthetic values.

## Dependency maintenance

Next pinned to 15.5.28 following the [official 14 October 2026 security update](https://nextjs.org/blog/nextjs-security-update-october-14-2026). Registry installation/audit and transitive resolution have not run; no lockfile was fabricated. Review all dependencies and generate/commit pnpm-lock.yaml before reproducibility claims.
