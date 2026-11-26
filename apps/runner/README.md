# Runner boundary — incomplete integration

The launcher is an **unverified Linux-only controller skeleton**, disabled by default. It requires a digest-pinned sandbox image and gVisor `runsc`; it never falls back to ordinary Node or ordinary Docker execution.

There is intentionally no evaluator image, queue consumer, signed result ingestion or operational runner endpoint yet. The API never imports this module and persists UNAVAILABLE jobs. This is not an operational grader. Do not enable the launcher in a deployed service until a trusted harness with output attestation, independent test bundles and the adversarial suite has been implemented and independently assessed.

The dedicated host controller would own Docker access; web/API never receive a Docker socket. Sandbox gets JSON via stdin, no DB/Redis/AI credentials, no mounts, no network, non-root UID, read-only FS, bounded tmpfs, dropped caps, resource/time/output limits, gVisor. A host-side concurrency limit, crash reaper and authenticated durable result channel remain required. Student-controlled stdout must never be accepted as authoritative test results; the current skeleton does not solve this.
