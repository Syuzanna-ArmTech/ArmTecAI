// Uses already-recovered local packages; never downloads or executes learner code.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
if (existsSync(resolve('.env'))) process.loadEnvFile(resolve('.env'));
const next = resolve('.cache/runtime/node_modules/next/dist/bin/next');
if (!existsSync(next)) {
  console.error(
    'Offline Next.js runtime is absent. Install project dependencies and use pnpm dev.',
  );
  process.exit(1);
}
console.log(
  'Starting offline UI preview. Database/API/runner are not available in this mode.',
);
const server = spawn(
  process.execPath,
  [next, 'dev', '--hostname', '127.0.0.1', '--port', '3000'],
  {
    cwd: resolve('apps/web'),
    env: {
      ...process.env,
      ARMTEC_OFFLINE_PREVIEW: 'true',
      NEXT_TELEMETRY_DISABLED: '1',
    },
    stdio: 'inherit',
    windowsHide: true,
  },
);
server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => server.kill(signal));
