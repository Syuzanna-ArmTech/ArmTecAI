# Reproducible metrics (provisional)

Domain model v`provisional-1`: 0.60 × test evidence + 0.25 × independent-success evidence + 0.15 × teacher-approved assessment evidence. Each component uses a 0–100 scale. Missing components are excluded and remaining weights renormalized; no evidence yields null. Fewer than 3 observations or missing components yields provisional=true. These are hypotheses awaiting approval, not validated scientific weights.

Recommendation unit rules cover diagnostic, easier review (<50 or repeated error), similar practice, and advance (>=80 plus two independent successes). Candidate prerequisites/publication/access must be established by the service. Current next-task API provides diagnostics only; automatic evidence aggregation/prerequisite unlocking and score persistence are not implemented.

Absolute paired improvement = post − pre; missing pre/post gives null. Do not substitute zero. Comparable variants must match skill coverage, difficulty, rubric and hint policy; current seed assessment shells are not validated matched instruments.

Active time design: focused, visible editor interaction intervals, a 30-second inactivity threshold, bounded heartbeat duration, server deduplication. **Not implemented:** current submission activeMs defaults to 0 and must not be interpreted as measured time. UI discloses this; teacher reporting must exclude it from research until collection is implemented.

Planned events: task_opened, code_run, code_submitted, error_detected, hint_requested, hint_feedback, skill_updated, assessment_completed. Currently run/submit/hint_requested are transactionally emitted with server-generated event UUID; complete client event retry/dedup and active-time collection remain pending. No fabricated assessment outcomes are seeded. A single-group improvement cannot establish AI causality.
