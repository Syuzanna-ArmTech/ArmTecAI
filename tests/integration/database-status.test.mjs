import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import { assertDatabaseReady } from '../../apps/api/src/database-status.mjs';

test('readiness rejects a connected empty database and missing columns across all models', async () => {
  const columns = Prisma.dmmf.datamodel.models.flatMap((m) => m.fields
    .filter((f) => f.kind !== 'object')
    .map((f) => ({ table_name: m.dbName || m.name, column_name: f.dbName || f.name })));
  assert.equal(await assertDatabaseReady({ $queryRaw: async () => columns }), Prisma.dmmf.datamodel.models.length);
  await assert.rejects(assertDatabaseReady({ $queryRaw: async () => [] }), { code: 'P2021' });
  await assert.rejects(assertDatabaseReady({ $queryRaw: async () => columns.slice(0, -1) }), { code: 'P2021' });
});
