// Development only: use the existing ignored, loopback-only PostgreSQL cluster.
// Never prints credentials and never replaces an existing configured database.
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
const envPath = new URL('../.env', import.meta.url);
let env = fs.readFileSync(envPath, 'utf8');
if (/^(DATABASE_URL|DIRECT_URL)=.+/m.test(env)) {
  console.log('Existing database configuration retained.');
  process.exit(0);
}
const root = new URL('../', import.meta.url);
const admin = fs
  .readFileSync(new URL('.cache/local-db-admin-user', root), 'utf8')
  .trim();
const adminPass = fs
  .readFileSync(new URL('.cache/pg-password', root), 'utf8')
  .trim();
const client = new PrismaClient({
  datasources: {
    db: {
      url: `postgresql://${encodeURIComponent(admin)}:${encodeURIComponent(adminPass)}@127.0.0.1:55432/postgres`,
    },
  },
});
try {
  const passwordFile = new URL('.cache/app-db-password', root);
  const password = fs.existsSync(passwordFile)
    ? fs.readFileSync(passwordFile, 'utf8').trim()
    : randomBytes(32).toString('base64url');
  if (!/^[A-Za-z0-9_-]{43}$/.test(password))
    throw Error('Invalid local credential format');
  const roles =
    await client.$queryRaw`SELECT rolname FROM pg_roles WHERE rolname = 'armtec_app'`;
  if (!roles.length) {
    await client.$executeRawUnsafe(
      `CREATE ROLE armtec_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '${password}'`,
    );
    fs.writeFileSync(passwordFile, password, { mode: 0o600 });
  } else if (!fs.existsSync(passwordFile))
    throw Error('Existing role credentials must be configured manually');
  for (const name of ['armtec_learning', 'armtec_auth_test']) {
    const rows =
      await client.$queryRaw`SELECT datname FROM pg_database WHERE datname = ${name}`;
    if (!rows.length)
      await client.$executeRawUnsafe(
        `CREATE DATABASE ${name} OWNER armtec_app`,
      );
  }
  const url = `postgresql://armtec_app:${password}@127.0.0.1:55432/armtec_learning?schema=public`;
  const values = {
    DATABASE_URL: url,
    DIRECT_URL: url,
    TEST_DATABASE_URL: url.replace('/armtec_learning?', '/armtec_auth_test?'),
    SESSION_SECRET: randomBytes(32).toString('base64url'),
    APP_BASE_URL: 'http://localhost:3000',
  };
  for (const [key, value] of Object.entries(values)) {
    const pattern = new RegExp(`^${key}=.*$`, 'm');
    if (pattern.test(env))
      env = env.replace(pattern, (previous) =>
        previous === `${key}=` ? `${key}=${value}` : previous,
      );
    else env += `\n${key}=${value}\n`;
  }
  fs.writeFileSync(envPath, env, { mode: 0o600 });
  console.log(
    'Dedicated local application and test databases are configured. Credentials remain in ignored local files.',
  );
} finally {
  await client.$disconnect();
}
