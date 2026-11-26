import { Prisma } from '@prisma/client';

// Read only: verify every Prisma model's scalar columns, not just SELECT 1.
export async function assertDatabaseReady(client) {
  const columns = await client.$queryRaw`
    SELECT c.relname AS table_name, a.attname AS column_name
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = current_schema() AND c.relkind IN ('r', 'p')
      AND a.attnum > 0 AND NOT a.attisdropped`;
  const available = new Set(columns.map((row) => `${row.table_name}.${row.column_name}`));
  for (const model of Prisma.dmmf.datamodel.models) {
    for (const field of model.fields.filter((field) => field.kind !== 'object')) {
      if (!available.has(`${model.dbName || model.name}.${field.dbName || field.name}`)) {
        const error = new Error('Application schema is incomplete; run pnpm db:setup against the intended database.');
        error.code = 'P2021';
        throw error;
      }
    }
  }
  return Prisma.dmmf.datamodel.models.length;
}
