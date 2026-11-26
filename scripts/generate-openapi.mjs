import { readFileSync, writeFileSync } from 'node:fs';
const entries = [];
for (const file of ['../apps/api/src/server.ts', '../apps/api/src/cms.ts']) {
  const source = readFileSync(new URL(file, import.meta.url), 'utf8');
  for (const [, method, path] of source.matchAll(
    /app\.(get|post|put|patch|delete)\('([^']+)'/g,
  ))
    entries.push([method, path]);
}
for (const mode of ['run', 'submit'])
  entries.push(['post', `/api/tasks/:id/${mode}`]);
const paths = {};
const errorResponse = {
  description: 'Armenian safe error',
  content: {
    'application/json': { schema: { $ref: '#/components/schemas/Error' } },
  },
};
const success = {
  description: 'Success',
  content: {
    'application/json': { schema: { $ref: '#/components/schemas/Success' } },
  },
};
for (const [method, sourcePath] of entries) {
  const path = sourcePath.replace(/:(\w+)/g, '{$1}');
  const operation = {
    operationId: method + sourcePath.replace(/[^a-zA-Z0-9]+/g, '_'),
    summary: method.toUpperCase() + ' ' + sourcePath,
    security:
      sourcePath.startsWith('/api/auth/') ||
      ['/health', '/ready', '/api/courses', '/api/courses/:id/topics'].includes(
        sourcePath,
      )
        ? []
        : [{ session: [] }],
    responses: {
      200: success,
      400: errorResponse,
      401: errorResponse,
      403: errorResponse,
      404: errorResponse,
      409: errorResponse,
      429: errorResponse,
      503: errorResponse,
    },
  };
  if (sourcePath.includes(':id'))
    operation.parameters = [
      {
        in: 'path',
        name: 'id',
        required: true,
        schema: { type: 'string', format: 'uuid' },
      },
    ];
  if (method !== 'get')
    operation.parameters = [
      ...(operation.parameters ?? []),
      {
        in: 'header',
        name: 'Origin',
        required: true,
        schema: { type: 'string', example: 'http://localhost:3000' },
      },
    ];
  if (method !== 'get')
    operation.requestBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            type: 'object',
            description:
              'See Zod contract and docs/api.md for complete per-route constraints.',
          },
        },
      },
    };
  if (/\/(run|submit)$/.test(path)) {
    operation.requestBody.content['application/json'].schema = {
      $ref: '#/components/schemas/CodeInput',
    };
    delete operation.responses['200'];
    operation.responses['202'] = success;
    operation.description =
      'Fail-closed current implementation: persists UNAVAILABLE; no code execution.';
  }
  if (
    method === 'post' &&
    [
      '/api/auth/register',
      '/api/courses/{id}/enroll',
      '/api/teacher/tasks',
      '/api/teacher/tasks/{id}/versions',
    ].includes(path)
  ) {
    delete operation.responses['200'];
    operation.responses['201'] = success;
  }
  if (path === '/api/teacher/reports/export') {
    operation.parameters = [
      {
        in: 'query',
        name: 'groupId',
        required: true,
        schema: { type: 'string', format: 'uuid' },
      },
      ...['from', 'to'].map((name) => ({
        in: 'query',
        name,
        schema: { type: 'string', format: 'date-time' },
      })),
    ];
    operation.responses['200'] = {
      description: 'UTF-8 BOM CSV with audit entry; 10k row cap',
      content: { 'text/csv': { schema: { type: 'string' } } },
    };
  }
  paths[path] ??= {};
  paths[path][method] = operation;
}
const specification = {
  openapi: '3.0.3',
  info: {
    title: 'ArmTec AI prototype API',
    version: '0.1.0',
    description:
      'Source contract inventory. Not integration-verified. Assessment execution and task publishing unavailable. Detailed request constraints reside in shared contracts and cms.ts; this is not yet a complete typed OpenAPI schema.',
  },
  servers: [{ url: 'http://127.0.0.1:4000' }],
  paths,
  components: {
    securitySchemes: {
      session: { type: 'apiKey', in: 'cookie', name: 'armtec_session' },
    },
    schemas: {
      Success: {
        type: 'object',
        required: ['ok', 'data', 'requestId'],
        properties: {
          ok: { type: 'boolean', enum: [true] },
          data: {},
          requestId: { type: 'string' },
        },
      },
      Error: {
        type: 'object',
        required: ['ok', 'error', 'requestId'],
        properties: {
          ok: { type: 'boolean', enum: [false] },
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
            },
          },
          requestId: { type: 'string' },
        },
      },
      CodeInput: {
        type: 'object',
        additionalProperties: false,
        required: ['code', 'taskVersionId', 'idempotencyKey'],
        properties: {
          code: { type: 'string', maxLength: 30000 },
          taskVersionId: { type: 'string', format: 'uuid' },
          idempotencyKey: { type: 'string', format: 'uuid' },
        },
      },
    },
  },
};
writeFileSync(
  new URL('../docs/openapi.json', import.meta.url),
  JSON.stringify(specification, null, 2) + '\n',
);
console.log(`OpenAPI inventory: ${entries.length} operations`);
