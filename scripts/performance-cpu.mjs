import { performance } from 'node:perf_hooks';
import { writeFile } from 'node:fs/promises';
// tsx keeps this runnable against the same TypeScript source used by Next.
import { translateText } from '../apps/web/src/lib/locale.ts';
const samples = [];
for (let run = 0; run < 7; run++) {
  const start = performance.now();
  for (let i = 0; i < 10000; i++) translateText('unregistered public title ' + i, 'hy');
  samples.push(performance.now() - start);
}
const result = { operation: '10000 unknown exact-text translations', samplesMs: samples, medianMs: [...samples].sort((a,b) => a-b)[3] };
console.log(JSON.stringify(result));
if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(result, null, 2));
