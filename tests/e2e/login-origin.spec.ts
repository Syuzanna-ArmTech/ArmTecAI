import 'dotenv/config';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

test('same-origin login preserves validation, sessions and localization on the served port', async ({
  page,
  context,
  baseURL,
}, info) => {
  test.setTimeout(180000);
  const db = new PrismaClient();
  const password = randomBytes(24).toString('base64url');
  let userId: string | undefined;
  try {
    const user = await db.user.create({
      data: {
        email: `origin-${randomBytes(10).toString('hex')}@example.test`,
        firstName: 'Origin',
        lastName: 'Regression',
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        role: 'LEARNER',
      },
    });
    userId = user.id;
    for (const [locale, messages] of [
      ['hy', hy],
      ['en', en],
      ['ru', ru],
    ] as const) {
      await context.clearCookies();
      await context.addCookies([
        { name: 'armtec_locale', value: locale, url: baseURL! },
      ]);
      await page.goto('/login');
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await page.locator('[name=email]').fill(user.email);
      await page.locator('[name=password]').fill(password + 'wrong');
      const failed = page.waitForResponse(
        (r) =>
          r.url().endsWith('/api/auth/login') &&
          r.request().method() === 'POST',
      );
      await page.locator('.auth-submit').click();
      expect((await failed).status()).toBe(401);
      await expect(page.locator('.auth-card [role=alert]')).toContainText(
        messages['auth.error.INVALID_CREDENTIALS'],
      );
      await expect(page.locator('[name=email]')).toHaveValue(user.email);
      expect(
        (await context.cookies()).some((c) => c.name === 'armtec_session'),
      ).toBe(false);
      let requests = 0;
      const listener = (r: import('@playwright/test').Request) => {
        if (r.url().endsWith('/api/auth/login') && r.method() === 'POST')
          requests++;
      };
      page.on('request', listener);
      await page.locator('[name=password]').fill(password);
      await page.locator('form').evaluate((form) => {
        form.dispatchEvent(
          new Event('submit', { bubbles: true, cancelable: true }),
        );
        form.dispatchEvent(
          new Event('submit', { bubbles: true, cancelable: true }),
        );
      });
      await expect(page).toHaveURL(/\/learn\/dashboard$/, { timeout: 20000 });
      expect(requests).toBe(1);
      page.off('request', listener);
      const session = (await context.cookies()).find(
        (c) => c.name === 'armtec_session',
      );
      expect(session?.httpOnly).toBe(true);
      expect(session?.sameSite).toBe('Strict');
      expect((await page.request.get('/api/auth/me')).status()).toBe(200);
      expect((await page.request.get('/api/admin/users')).status()).toBe(403);
      const logout = await page.evaluate(
        async () =>
          (
            await fetch('/api/auth/logout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: '{}',
            })
          ).status,
      );
      expect(logout).toBe(200);
      expect((await page.request.get('/api/auth/me')).status()).toBe(401);
    }
    await page.goto('/learn/dashboard');
    await expect(page).toHaveURL(/\/login$/, { timeout: 15000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    await page.screenshot({ path: info.outputPath('login.png') });
  } finally {
    if (userId) await db.user.delete({ where: { id: userId } });
    await db.$disconnect();
  }
});
