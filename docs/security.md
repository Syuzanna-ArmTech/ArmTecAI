# Security status

## Implemented source controls (not penetration-tested)

- Argon2id password hashing, 12-character minimum; 16-character first-admin CLI minimum.
- Opaque random session tokens; database stores only hashes; HttpOnly, SameSite=Strict cookies; Secure in production. Seven-day absolute expiry, logout and all-device revocation.
- JSON-only mutations with exact Origin check; loopback API; per-process request throttling and tighter login/registration/submit limits. No trust-proxy assumed.
- Zod validation and Prisma parameterized queries. Learner queries restrict userId; tasks restrict enrollment; teacher group queries restrict teacherId.
- Learner task DTO uses a whitelist. Hidden results only aggregated. No private tests/reference solutions sent to AI; external AI is not implemented.
- CSV quoting, formula-injection prefix and UTF-8 BOM; group-scoped export with audit row; 10,000-row bound (pagination/export continuation pending).
- Next response CSP, nosniff, referrer policy. Inline script/style allowance supports current framework; production nonce CSP and HSTS need implementation and validation.
- Submitted JavaScript is stored, never evaluated in the primary service.

## Runner is BLOCKED

Launcher source uses gVisor, no networking, no host mounts, non-root, capability drops, read-only root, limited tmpfs, CPU/memory/PID/time/output limits. These arguments have unit checks only. No running sandbox image/harness/result attestation, crash reaper, queue lifecycle or adversarial verification. **AC-03 and AC-13 cannot pass.** Do not enable this skeleton for learner execution.

## Known unfinished controls

Reset/email delivery, invite/approval policy, optional email verification, distributed rate limiter, brute-force timing equalization, task validation/publishing, full admin mutations/confirmations, fine-grained event schemas, assessment scope/policy, retention/anonymization, provider quotas/solution-leak guards and active-time integrity are incomplete. Auth database ownership, cookie behavior, XSS, CSRF and IDOR need integration/E2E validation. Dependencies are not installed/audited. No production deployment, security certification or legal compliance claim.

## Operations

Keep `.env` private. API logs redact cookies/authorization; avoid logging request bodies or database errors. The current error handler sends generic Armenian server failures; strengthen allowlisted public codes before production. Production requires HTTPS reverse proxy, secret manager, separate least-privilege DB identities, dedicated runner host, monitoring, alerting and a verified restore procedure. Never expose a Docker socket to API/web containers.
