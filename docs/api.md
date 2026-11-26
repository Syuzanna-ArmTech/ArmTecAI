# REST API

Machine-readable OpenAPI 3.0.3: [openapi.json](openapi.json). Generated route inventory describes source contracts, not a successful integration run. API is loopback :4000 behind Next same-origin `/api` proxy on :3000.

Success: `{ "ok": true, "data": ..., "requestId": "uuid" }`.
Failure: `{ "ok": false, "error": { "code": "...", "message": "Հայերեն հաղորդագրություն" }, "requestId": "uuid" }`.
All authenticated calls use HttpOnly armtec_session cookie. Mutations require Content-Type application/json and Origin equal to APP_BASE_URL (localhost:3000 default). Unauthenticated 401; role forbidden 403; scoped nonexistence 404; draft/version/idempotency conflict 409; payload/schema 400; request throttle 429; unavailable integrations 503. Max JSON 64 KiB, code 30,000 characters.

| Area        | Implemented source routes                                                   | Limitations                                                      |
| ----------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Auth        | POST register/login/logout/logout-all, GET/PATCH me                         | Reset/email delivery unavailable; no invite policy               |
| Courses     | GET courses, GET courses/:id/topics, POST courses/:id/enroll                | Public catalog, learner self-enrollment                          |
| Task        | GET tasks/:id, GET/PUT tasks/:id/draft                                      | Published enrolled tasks only; revision conflict                 |
| Execution   | POST tasks/:id/run and submit, GET submissions/:id                          | 202 stores UNAVAILABLE; no queue/evaluator                       |
| Hints       | POST submissions/:id/hints, POST hints/:id/feedback                         | Sequential teacher fallback, no external AI                      |
| Progress    | GET learners/me/history, skills, next-task                                  | 50 history rows, diagnostic recommendation only                  |
| Teacher     | GET groups, groups/:id/analytics, reports/export                            | Assigned group scope; limited metrics, active time not collected |
| CMS         | GET topics, GET/POST tasks, GET tasks/:id, POST tasks/:id/versions, archive | New immutable source versions; no duplicate/reorder UI           |
| Publish     | POST teacher/tasks/:id/validate and publish                                 | 503 until secure grader integration                              |
| Assessments | GET assessments, POST :id/start, :id/finish                                 | Start/finish return explicit 503; unimplemented flow             |
| Admin       | GET users, audit, system                                                    | Read-only first 100, no full management                          |
| Health      | GET /health, /ready                                                         | Liveness versus real DB readiness                                |

Do not send hidden test data, referenceSolution, hintPlan, passwordHash or session hashes to learners. Teacher task detail includes private tests only after course/group authorization. Learner submission DTO exposes own hints, public test booleans/timings and hidden aggregate counts. CSV is filtered by group plus optional ISO from/to, pseudonymous participant ID, schema version/export timestamp; capped at 10k rows. Pagination and complete query filters are pending.

Idempotency on run/submit is unique per learner UUID key; exact body/version/mode must match reused key. Saves use optimistic draft revision. Hint uniqueness is submission/level. Other mutation retry contracts are incomplete. Provider adapter exists separately but is not connected to routes; full solution guard is conservative and not proven safe.
