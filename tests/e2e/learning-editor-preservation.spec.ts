import 'dotenv/config';
import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };

test('shared learning editor still edits, saves and sends Run/Submit (mocked task transport)', async ({
  page,
  context,
}) => {
  const db = new PrismaClient();
  const password = randomBytes(24).toString('hex');
  const user = await db.user.create({
    data: {
      email: `editor-${randomBytes(8).toString('hex')}@example.test`,
      firstName: 'Editor',
      lastName: 'Check',
      passwordHash: await argon2.hash(password),
      role: 'LEARNER',
    },
  });
  try {
    const login = await context.request.post('/api/auth/login', {
      headers: { Origin: 'http://localhost:3000' },
      data: { email: user.email, password },
    });
    expect(
      login.ok(),
      JSON.stringify({
        status: login.status(),
        code: (await login.json()).error?.code,
      }),
    ).toBe(true);
    const calls: { mode: string; code: string }[] = [];
    let saved = '';
    await page.route(
      /\/api\/tasks\/homepage-removal-check(?:\/.*)?$/,
      async (route) => {
        const request = route.request(),
          url = new URL(request.url());
        if (url.pathname.endsWith('/draft')) {
          if (request.method() === 'PUT') saved = request.postDataJSON().code;
          return route.fulfill({
            json: {
              ok: true,
              data: request.method() === 'PUT' ? { revision: 1 } : null,
            },
          });
        }
        if (url.pathname.endsWith('/run') || url.pathname.endsWith('/submit')) {
          calls.push({
            mode: url.pathname.split('/').pop()!,
            code: request.postDataJSON().code,
          });
          return route.fulfill({
            status: 503,
            json: {
              ok: false,
              error: {
                code: 'RUNNER_UNAVAILABLE',
                message: 'Isolated runner unavailable',
              },
            },
          });
        }
        return route.fulfill({
          json: {
            ok: true,
            data: {
              id: 'homepage-removal-check',
              title: 'Editor verification',
              statement: 'Edit the authored example.',
              objective: 'Verify editor integration',
              difficulty: 1,
              examples: [],
              starterCode: 'console.log(1);',
            },
          },
        });
      },
    );
    await page.goto('/learn/tasks/homepage-removal-check');
    const editor = page.locator('.editor-shell .cm-content');
    await expect(editor).toBeVisible();
    await editor.fill('console.log(42);');
    await expect.poll(() => saved).toBe('console.log(42);');
    await page
      .getByRole('button', {
        name: hy['HeroInteractiveEditor.007'],
        exact: true,
      })
      .click();
    await expect.poll(() => calls.length).toBe(1);
    await page
      .getByRole('button', { name: hy['TaskWorkspace.014'], exact: true })
      .click();
    await expect.poll(() => calls.length).toBe(2);
    expect(calls).toEqual([
      { mode: 'run', code: 'console.log(42);' },
      { mode: 'submit', code: 'console.log(42);' },
    ]);
    await expect(editor).toHaveText('console.log(42);');
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
