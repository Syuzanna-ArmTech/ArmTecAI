// Windows helper for the existing workspace cluster; never initializes a DB.
import { existsSync, openSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';
const root = fileURLToPath(new URL('../', import.meta.url));
const cluster = fileURLToPath(new URL('../.cache/pgdata', import.meta.url));
const binary = (name) => fileURLToPath(new URL(`../.cache/postgres-package/package/native/bin/${name}.exe`, import.meta.url));
if (process.platform !== 'win32' || !existsSync(`${cluster}/PG_VERSION`) || !existsSync(binary('postgres')))
  throw Error('Existing Windows cluster/binaries missing. Configure an installed PostgreSQL instance in .env. No database was created.');
const run = (name, args) => spawnSync(binary(name), args, { cwd: root, windowsHide: true, stdio: 'ignore' }).status;
if (run('pg_ctl', ['status', '-D', cluster]) === 0) {
  console.log('Workspace PostgreSQL is already running; verify with corepack pnpm exec prisma migrate status.');
} else {
  // Direct hidden launch avoids pg_ctl restricted-token error 87 on Windows.
  const out = openSync(new URL('../.cache/pg-runtime.log', import.meta.url), 'a');
  const err = openSync(new URL('../.cache/pg-runtime-error.log', import.meta.url), 'a');
  const child = spawn(binary('postgres'), ['-D', cluster, '-h', '127.0.0.1', '-p', '55432'], {
    cwd: root, detached: true, windowsHide: true, stdio: ['ignore', out, err],
  });
  closeSync(out);
  closeSync(err);
  let failure;
  child.on('error', (error) => { failure = error; });
  child.unref();
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    await setTimeout(500);
    if (failure || child.exitCode !== null) throw Error('PostgreSQL startup failed. Inspect .cache/pg-runtime-error.log locally.');
    if (run('pg_isready', ['-h', '127.0.0.1', '-p', '55432']) === 0) { ready = true; break; }
  }
  if (!ready) throw Error('PostgreSQL startup timed out. Inspect .cache/pg-runtime-error.log locally.');
  console.log('Workspace PostgreSQL accepts connections on 127.0.0.1:55432.');
}
