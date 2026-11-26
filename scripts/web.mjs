// Load root configuration without forwarding Node env-file flags to Next build workers.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const rootEnv = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);
const webRoot = fileURLToPath(new URL('../apps/web/', import.meta.url));
const cli = fileURLToPath(
  new URL('../apps/web/node_modules/next/dist/bin/next', import.meta.url),
);
const command = process.argv[2];
if (!['dev', 'build', 'start'].includes(command))
  throw new Error('Expected dev, build or start');
const extraArgs = process.argv.slice(3);
if (command !== 'build' && !extraArgs.some((arg) => arg === '-p' || arg === '--port' || arg.startsWith('--port=')))
  extraArgs.push('--port', process.env.WEB_PORT || '3000');
if (command === 'dev' && !process.env.ARMTEC_NEXT_DIST_DIR)
  process.env.ARMTEC_NEXT_DIST_DIR = '.next-dev';
const child = spawn(
  process.execPath,
  [cli, command, ...extraArgs],
  { cwd: webRoot, env: process.env, stdio: 'inherit', windowsHide: true },
);
child.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on('exit', (code) => {
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => child.kill(signal));
