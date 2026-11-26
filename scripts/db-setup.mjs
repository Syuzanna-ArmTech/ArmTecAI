import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
if (existsSync('.env')) process.loadEnvFile('.env');
const checkOnly = process.argv.includes('--check');
class SetupError extends Error {}
function fail(message) { throw new SetupError(message); }
function cli(args, input) {
  const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], {
    cwd: root, env: process.env, encoding: 'utf8', input, windowsHide: true,
  });
  if (result.status !== 0) {
    const output = `${result.stdout || ''}\n${result.stderr || ''}`;
    const code = output.match(/\bP\d{4}\b/)?.[0];
    const reason = {
      P1000: 'PostgreSQL rejected the existing credentials.',
      P1001: 'PostgreSQL is unreachable. Check the configured service, host and port.',
      P1003: 'The configured database does not exist. Create the intended database in pgAdmin first.',
      P1010: 'The database user lacks required access. Check database/schema privileges.',
      P3005: 'The database contains an unmanaged schema. Review and baseline it manually; no reset was attempted.',
      P3009: 'A previous migration failed. Inspect migration history before resolving it manually.',
      P3018: 'A migration failed. Inspect migration history and database permissions; do not reset data.',
    }[code];
    // Never echo CLI output: connection strings or provider errors may contain secrets.
    fail(reason || (output.includes('EPERM')
      ? 'Prisma engine file is locked on Windows. Stop web/API and test processes, then retry db:setup.'
      : `Prisma ${args.slice(0, 2).join(' ')} failed${code ? ` (${code})` : ''}. Check configuration, schema and reviewed migrations locally.`));
  }
}
try {
  let target;
  try { target = new URL(process.env.DATABASE_URL || ''); } catch { fail('Set a valid PostgreSQL DATABASE_URL in the root .env.'); }
  if (!['postgresql:', 'postgres:'].includes(target.protocol) || !target.pathname.slice(1))
    fail('DATABASE_URL must name the intended PostgreSQL database.');
  if (!process.env.DIRECT_URL) process.env.DIRECT_URL = process.env.DATABASE_URL;
  console.log('Checking PostgreSQL connection and target database existence...');
  cli(['db', 'execute', '--schema', 'prisma/schema.prisma', '--stdin'], 'SELECT 1;');
  console.log('Validating Prisma schema...');
  cli(['validate']);
  if (!checkOnly) {
    console.log('Applying pending reviewed migrations (deploy only; no reset or seed)...');
    cli(['migrate', 'deploy']);
    console.log('Generating Prisma Client...');
    cli(['generate']);
  }
  console.log('Checking migration history...');
  cli(['migrate', 'status']);
  const { PrismaClient } = await import('@prisma/client');
  const { assertDatabaseReady } = await import('../apps/api/src/database-status.mjs');
  const db = new PrismaClient();
  try {
    const models = await assertDatabaseReady(db);
    const permissions = await db.$queryRaw`
      SELECT bool_and(has_table_privilege(c.oid, 'SELECT')
        AND has_table_privilege(c.oid, 'INSERT')
        AND has_table_privilege(c.oid, 'UPDATE')
        AND has_table_privilege(c.oid, 'DELETE')) AS allowed
      FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = current_schema() AND c.relkind IN ('r', 'p')
        AND c.relname <> '_prisma_migrations'`;
    if (!permissions[0]?.allowed) fail('The application database user lacks required table permissions.');
    console.log(`Database ready: ${models} application models verified; read/write permissions available.`);
  } finally { await db.$disconnect(); }
} catch (error) {
  console.error(error instanceof SetupError ? error.message
    : 'Database verification failed. Check schema, connection and table permissions; no reset was attempted.');
  process.exitCode = 1;
}
