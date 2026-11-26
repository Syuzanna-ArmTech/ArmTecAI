// One-time bootstrap aid for this repository's limited Prisma syntax, NOT a general migration tool.
// The resulting SQL MUST be validated against Prisma and PostgreSQL before deployment.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const source = readFileSync(
  new URL('../prisma/schema.prisma', import.meta.url),
  'utf8',
);
const q = (s) => '"' + s.replaceAll('"', '""') + '"';
const enums = [...source.matchAll(/enum (\w+) \{([^}]+)\}/g)];
const models = [...source.matchAll(/model (\w+) \{([^}]+)\}/g)].map(
  ([, name, body]) => ({
    name,
    lines: body
      .trim()
      .split('\n')
      .map((x) => x.trim()),
  }),
);
const modelNames = new Set(models.map((m) => m.name));
const types = {
  String: 'TEXT',
  Int: 'INTEGER',
  Float: 'DOUBLE PRECISION',
  Boolean: 'BOOLEAN',
  DateTime: 'TIMESTAMP(3)',
  Json: 'JSONB',
};
const sql = [
  '-- Initial bootstrap migration; generated locally without Prisma engine. NOT APPLIED.',
  '-- Validate drift against Prisma schema before deploying.',
];
for (const [, name, body] of enums)
  sql.push(
    `CREATE TYPE ${q(name)} AS ENUM (${body
      .trim()
      .split(/\s+/)
      .map((x) => "'" + x + "'")
      .join(', ')});`,
  );
const indexes = [],
  foreign = [];
for (const { name, lines } of models) {
  const columns = [],
    constraints = [];
  for (const line of lines) {
    if (line.startsWith('@@')) {
      const match = line.match(/^@@(id|unique|index)\(\[([^\]]+)\]\)/);
      if (!match) throw new Error('Unsupported model attribute ' + line);
      const [, kind, fields] = match,
        keys = fields.split(',').map((x) => x.trim());
      const label =
        name +
        '_' +
        keys.join('_') +
        (kind === 'id' ? '_pkey' : kind === 'unique' ? '_key' : '_idx');
      if (kind === 'id')
        constraints.push(
          `CONSTRAINT ${q(label)} PRIMARY KEY (${keys.map(q).join(', ')})`,
        );
      else
        indexes.push(
          `CREATE ${kind === 'unique' ? 'UNIQUE ' : ''}INDEX ${q(label)} ON ${q(name)}(${keys.map(q).join(', ')});`,
        );
      continue;
    }
    const field = line.match(/^(\w+)\s+(\w+)(\[\]|\?)?(.*)$/);
    if (!field) throw new Error('Unsupported field ' + line);
    const [, fieldName, type, suffix, attrs] = field;
    if (modelNames.has(type)) {
      const rel = attrs.match(/fields:\[([^\]]+)\],references:\[([^\]]+)\]/);
      if (rel) {
        const local = rel[1].split(',').map((x) => x.trim()),
          remote = rel[2].split(',').map((x) => x.trim());
        const optional = suffix === '?';
        const deletion = attrs.includes('onDelete:Cascade')
          ? 'CASCADE'
          : optional
            ? 'SET NULL'
            : 'RESTRICT';
        foreign.push(
          `ALTER TABLE ${q(name)} ADD CONSTRAINT ${q(name + '_' + local.join('_') + '_fkey')} FOREIGN KEY (${local.map(q).join(', ')}) REFERENCES ${q(type)}(${remote.map(q).join(', ')}) ON DELETE ${deletion} ON UPDATE CASCADE;`,
        );
      }
      continue;
    }
    let dataType = attrs.includes('@db.Uuid')
      ? 'UUID'
      : (types[type] ?? (enums.some((e) => e[1] === type) ? q(type) : null));
    if (!dataType) throw new Error('Unknown scalar ' + type);
    if (suffix === '[]') dataType += '[]';
    let column = `${q(fieldName)} ${dataType}${suffix === '?' ? '' : ' NOT NULL'}`;
    const def = attrs.match(/@default\((now\(\)|uuid\(\)|[^)]+)\)/)?.[1];
    if (def && def !== 'uuid()')
      column +=
        ' DEFAULT ' +
        (def === 'now()'
          ? 'CURRENT_TIMESTAMP'
          : /^(true|false|\d+)$/.test(def)
            ? def
            : "'" + def.replaceAll('"', '') + "'");
    columns.push(column);
    if (attrs.includes('@id'))
      constraints.push(
        `CONSTRAINT ${q(name + '_pkey')} PRIMARY KEY (${q(fieldName)})`,
      );
    if (attrs.includes('@unique'))
      indexes.push(
        `CREATE UNIQUE INDEX ${q(name + '_' + fieldName + '_key')} ON ${q(name)}(${q(fieldName)});`,
      );
  }
  sql.push(
    `CREATE TABLE ${q(name)} (\n  ${[...columns, ...constraints].join(',\n  ')}\n);`,
  );
}
sql.push(...indexes, ...foreign);
const target = new URL(
  '../prisma/migrations/202610170001_initial/',
  import.meta.url,
);
mkdirSync(target, { recursive: true });
writeFileSync(new URL('migration.sql', target), sql.join('\n\n') + '\n');
console.log(
  `Wrote draft SQL: ${models.length} tables, ${foreign.length} foreign keys. Not applied.`,
);
