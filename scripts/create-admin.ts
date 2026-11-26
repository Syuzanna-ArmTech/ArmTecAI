import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
const db = new PrismaClient();
try {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase(),
    password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (
    !email ||
    !email.includes('@') ||
    !password ||
    password.length < 16 ||
    password.length > 128
  )
    throw new Error(
      'Supply BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (16–128 characters) through environment.',
    );
  if (await db.user.count({ where: { role: 'ADMIN' } }))
    throw new Error(
      'First-admin bootstrap is disabled after an administrator exists.',
    );
  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(482901)`;
    if (await tx.user.count({ where: { role: 'ADMIN' } }))
      throw new Error('Administrator already exists');
    const user = await tx.user.create({
      data: {
        email,
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        firstName: 'Համակարգի',
        lastName: 'Ադմինիստրատոր',
        role: 'ADMIN',
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        role: 'ADMIN',
        action: 'BOOTSTRAP_ADMIN',
        target: user.id,
        requestId: randomUUID(),
        summary: { method: 'local_cli' },
      },
    });
  });
  console.log('First administrator created. Credentials were not printed.');
} finally {
  delete process.env.BOOTSTRAP_ADMIN_PASSWORD;
  await db.$disconnect();
}
