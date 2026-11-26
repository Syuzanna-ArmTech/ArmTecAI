import 'dotenv/config';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

const db = new PrismaClient(),
  created: string[] = [];
test.afterAll(async () => {
  await db.enrollment.deleteMany({ where: { userId: { in: created } } });
  await db.user.deleteMany({ where: { id: { in: created } } });
  await db.$disconnect();
});

test('roles redirect correctly, retain their settings area and enforce private access', async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  for (const [role, area, locale] of [
    ['LEARNER', 'learn', 'en'],
    ['TEACHER', 'teacher', 'ru'],
    ['ADMIN', 'admin', 'hy'],
  ] as const) {
    const password = randomBytes(24).toString('base64url');
    const user = await db.user.create({
      data: {
        email: `role-${randomBytes(8).toString('hex')}@example.test`,
        firstName: 'Role',
        lastName: 'Verification',
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        role,
        preferredLanguage: locale,
      },
    });
    created.push(user.id);
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    await page.goto('/login');
    await page.locator('[name=email]').fill(user.email);
    await page.locator('[name=password]').fill(password);
    await page.locator('.auth-submit').click();
    await expect(page).toHaveURL(new RegExp('/' + area + '/dashboard$'));
    await page.goto('/');
    await page.locator('.header-account summary').click();
    await expect(page.locator('.account-dropdown a').first()).toHaveAttribute(
      'href',
      '/' + area + '/dashboard',
    );
    await expect(page.locator('.account-dropdown a').nth(2)).toHaveAttribute(
      'href',
      '/' + area + '/profile',
    );
    await page.locator('.account-dropdown a').nth(2).click();
    await expect(page.locator('.account-settings')).toBeVisible();
    if (role === 'LEARNER') {
      await page.goto('/learn/courses');
      await page.locator('.academy-theme-nodejs .button').click();
      await page.locator('.academy-enrollment button').click();
      await expect(page.locator('.academy-enrollment')).toHaveText(en['Academy.enrolled']);
      expect(
        await db.enrollment.count({ where: { userId: user.id } }),
      ).toBeGreaterThan(0);
      expect((await page.request.get('/api/admin/users')).status()).toBe(403);
    }
    await db.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(0) },
    });
    await page.goto('/' + area + '/dashboard');
    await expect(page).toHaveURL(/\/login$/);
  }
});
test('real student registers, saves progress, logs in again and manages their account', async ({
  page,
  context,
}, info) => {
  test.setTimeout(180000);
  const email = `browser-${randomBytes(8).toString('hex')}@example.test`;
  const password = `ArmTec-${randomBytes(18).toString('base64url')}`;
  await page.goto('/');
  const toggle = page.locator('.menu-toggle');
  if (await toggle.isVisible()) await toggle.click();
  await page
    .locator('.premium-header')
    .getByRole('link', { name: hy['auth.register'], exact: true })
    .click();
  await expect(page).toHaveURL(/\/register$/);
  async function fillRegistration() {
    await page.locator('[name=firstName]').fill('Browser');
    await page.locator('[name=lastName]').fill('Learner');
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill(password);
    await page.locator('[name=confirmPassword]').fill(password);
    await page.locator('[name=consent]').check();
  }
  await fillRegistration();
  await page.locator('[name=confirmPassword]').fill(password + 'different');
  await page.locator('[name=confirmPassword]').blur();
  await expect(page.locator('#auth-confirmPassword-error')).toHaveText(
    hy['auth.mismatch'],
  );
  await page.locator('[name=confirmPassword]').fill(password);
  const registration = page.waitForResponse(
    (r) =>
      r.url().endsWith('/api/auth/register') && r.request().method() === 'POST',
  );
  await page.locator('.auth-submit').click();
  expect((await registration).status()).toBe(201);
  await expect(page).toHaveURL(/\/learn\/dashboard(?:\?welcome=1)?$/, {
    timeout: 20000,
  });
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  created.push(user.id);
  expect(user.role).toBe('LEARNER');
  expect(user.passwordHash).toMatch(/^\$argon2id\$/);
  const cookie = (await context.cookies()).find(
    (c) => c.name === 'armtec_session',
  );
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe('Strict');
  await expect(
    page.getByText(hy['auth.welcome'].replace('{name}', 'Browser'), {
      exact: true,
    }),
  ).toBeVisible();
  await page.goto('/');
  await page.locator('.header-account summary').click();
  await expect(page.locator('.header-login')).toHaveCount(0);
  await page
    .locator('.account-dropdown')
    .getByRole('link', { name: hy['auth.courses'] })
    .click();
  await page.locator('.academy-legacy-link').click();
  await page.locator('.course-lessons li a').first().click();
  await expect(page).toHaveURL(/\/variables$/);
  const lessonUrl = page.url();
  await page.locator('.lesson-complete button').click();
  await expect(page.locator('.lesson-complete button')).toHaveClass(
    /secondary/,
  );
  const first = page.locator('.lesson-question').first();
  await first.locator('input[type=radio]').first().check();
  await first.locator('.question-check').click();
  await expect(first.locator('.question-feedback')).toBeVisible();
  await expect
    .poll(
      async () =>
        (
          await db.lessonProgress.findUnique({
            where: {
              userId_lessonId: { userId: user.id, lessonId: 'js-variables' },
            },
          })
        )?.completed,
    )
    .toBe(true);
  await page.locator('.header-account summary').click();
  await page
    .locator('.account-dropdown')
    .getByRole('button', { name: hy['auth.logout'], exact: true })
    .click();
  await expect(page).toHaveURL('http://localhost:3000/');
  await page.goto('/learn/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/register');
  await fillRegistration();
  await page.locator('.auth-submit').click();
  await expect(page.locator('.auth-card [role=alert]')).toHaveText(
    hy['auth.error.CONFLICT'],
  );
  expect(await db.user.count({ where: { email } })).toBe(1);
  await page.goto('/login');
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=password]').fill(password + 'wrong');
  await page.locator('.auth-submit').click();
  await expect(page.locator('.auth-card [role=alert]')).toHaveText(
    hy['auth.error.INVALID_CREDENTIALS'],
  );
  expect(
    (await context.cookies()).some((c) => c.name === 'armtec_session'),
  ).toBe(false);
  await page.locator('[name=password]').fill(password);
  await page.locator('.auth-submit').click();
  await expect(page).toHaveURL(/\/learn\/dashboard$/, { timeout: 20000 });
  await page.goto(lessonUrl);
  await expect(page.locator('.lesson-complete button')).toHaveClass(
    /secondary/,
  );
  await expect(first.locator('input[type=radio]').first()).toBeChecked();
  await expect(first.locator('.question-feedback')).toBeVisible();
  await page.goto('/learn/profile');
  await expect(page.locator('.account-settings')).toBeVisible();
  await page.locator('[name=firstName]').fill('Updated');
  for (const locale of ['en', 'ru', 'hy']) {
    await page
      .locator('.language-switcher button[lang=' + locale + ']')
      .click();
    await expect(page.locator('[name=firstName]')).toHaveValue('Updated');
  }
  await page.locator('[name=preferredLanguage]').selectOption('ru');
  await page
    .locator('.account-settings form')
    .first()
    .getByRole('button')
    .click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect
    .poll(
      async () =>
        (await db.user.findUniqueOrThrow({ where: { id: user.id } })).firstName,
    )
    .toBe('Updated');
  await page.screenshot({
    path: info.outputPath('profile.png'),
    fullPage: true,
  });
  const passwordForm = page.locator('.account-settings form').nth(1);
  await passwordForm.locator('[name=currentPassword]').fill(password);
  await passwordForm.locator('[name=password]').fill(password + 'new');
  await passwordForm.locator('[name=confirmPassword]').fill(password + 'new');
  await passwordForm
    .getByRole('button', { name: ru['auth.changePassword'], exact: true })
    .click();
  await expect(
    page.getByText(ru['auth.changedPassword'], { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: ru['auth.logoutAll'], exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=password]').fill(password + 'new');
  await page.locator('.auth-submit').click();
  await expect(page).toHaveURL(/\/learn\/dashboard$/);
});

test('localized auth forms fit 375, 768 and 1440px and preserve entries', async ({
  page,
  context,
}, info) => {
  test.setTimeout(120000);
  for (const [locale, messages] of [
    ['hy', hy],
    ['en', en],
    ['ru', ru],
  ] as const) {
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    for (const mode of ['register', 'login']) {
      await page.goto('/' + mode);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await page.locator('[name=email]').fill('layout@example.test');
      await page.locator('[name=password]').fill('layout-password-long');
      for (const width of [375, 768, 1440]) {
        await page.setViewportSize({ width, height: 950 });
        await expect(page.locator('.auth-submit')).toHaveText(
          messages['auth.' + mode],
        );
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await expect(page.locator('[name=email]')).toHaveValue(
          'layout@example.test',
        );
        if (width === 375 || width === 1440)
          await page.screenshot({
            path: info.outputPath(`${locale}-${mode}-${width}.png`),
            fullPage: true,
          });
      }
      const password = page.locator('[name=password]');
      await page
        .locator('.password-control')
        .first()
        .getByRole('button')
        .click();
      await expect(password).toHaveAttribute('type', 'text');
      await page
        .locator('.password-control')
        .first()
        .getByRole('button')
        .click();
      await expect(password).toHaveAttribute('type', 'password');
    }
  }
  await page.goto('/forgot-password');
  await page.locator('[name=email]').fill('recovery@example.test');
  await page.locator('.auth-submit').click();
  await expect(page.locator('.auth-card [role=alert]')).toHaveText(
    ru['auth.error.EMAIL_NOT_CONFIGURED'],
  );
  await page.goto('/reset-password');
  await expect(page.locator('.auth-card [role=alert]')).toHaveText(
    ru['auth.error.RESET_TOKEN_INVALID'],
  );
});
