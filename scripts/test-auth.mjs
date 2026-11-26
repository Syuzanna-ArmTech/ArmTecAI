import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
if (fs.existsSync('.env')) process.loadEnvFile('.env');
const target = process.env.TEST_DATABASE_URL;
if (!target || !new URL(target).pathname.endsWith('_test'))
  throw Error(
    'Configure a dedicated TEST_DATABASE_URL ending in _test. Production databases are rejected.',
  );
const env = {
  ...process.env,
  DATABASE_URL: target,
  DIRECT_URL: target,
  ARMTEC_API_TEST: 'true',
  NODE_ENV: 'test',
};
for (const args of [
  ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
  ['--test', '--test-concurrency=1', 'tests/integration/auth.test.mjs'],
]) {
  const result = spawnSync(process.execPath, args, {
    env,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
