// Run only against an approved local/staging system. No learner-code execution.
const origin = process.env.LOAD_BASE_URL ?? 'http://127.0.0.1:4000';
if (
  !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) &&
  process.env.ALLOW_STAGING_LOAD !== 'true'
)
  throw new Error('Explicit staging load approval required');
const durations = [],
  errors = [];
await Promise.all(
  Array.from({ length: 30 }, async () => {
    for (let i = 0; i < 10; i++) {
      const start = performance.now();
      try {
        const response = await fetch(origin + '/api/courses', {
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) errors.push(response.status);
      } catch {
        errors.push('network');
      }
      durations.push(performance.now() - start);
    }
  }),
);
durations.sort((a, b) => a - b);
console.log(
  JSON.stringify({
    requests: durations.length,
    concurrency: 30,
    errors: errors.length,
    p95ms: durations[Math.ceil(durations.length * 0.95) - 1],
    scope: 'course-list only; not full learner workload',
  }),
);
if (errors.length) process.exitCode = 1;
