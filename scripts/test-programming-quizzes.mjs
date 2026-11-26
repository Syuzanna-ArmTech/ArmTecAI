import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
if (fs.existsSync('.env')) process.loadEnvFile('.env');
const target = process.env.TEST_DATABASE_URL;
if (!target || !new URL(target).pathname.endsWith('_test'))
  throw Error('Dedicated _test database required');
const env = {
  ...process.env,
  DATABASE_URL: target,
  DIRECT_URL: target,
  NODE_ENV: 'test',
  ARMTEC_API_TEST: 'true',
};
for (const args of [
  ['node_modules/prisma/build/index.js', 'migrate', 'deploy'],
  [
    '--test',
    '--test-concurrency=1',
    'tests/integration/programming-quizzes.test.mjs',
  ],
]) {
  const result = spawnSync(process.execPath, args, {
    env,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
