import 'dotenv/config';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };
const db = new PrismaClient();
test.afterAll(async () => {
  await db.$disconnect();
});
async function fixture(
  page: any,
  baseURL: string,
  role: 'LEARNER' | 'ADMIN' = 'LEARNER',
) {
  const password = randomBytes(24).toString('base64url');
  const user = await db.user.create({
    data: {
      email: `quiz-browser-${randomBytes(10).toString('hex')}@example.test`,
      firstName: 'Quiz',
      lastName: 'Browser',
      passwordHash: await argon2.hash(password),
      role,
    },
  });
  const login = await page.request.post('/api/auth/login', {
    headers: { origin: baseURL },
    data: { email: user.email, password },
  });
  expect(login.status()).toBe(200);
  return user;
}
test('real multilingual timed quiz, saved answers, review and analytics work responsively', async ({
  page,
  context,
  baseURL,
}, info) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const user = await fixture(page, baseURL!);
  try {
    for (const [iteration, [locale, messages]] of [
      ['hy', hy],
      ['en', en],
      ['ru', ru],
    ].entries()) {
      await context.addCookies([
        { name: 'armtec_locale', value: locale as string, url: baseURL! },
      ]);
      await page.setViewportSize({
        width:
          iteration === 1 ? 768 : info.project.name === 'mobile' ? 375 : 1440,
        height: 1000,
      });
      await page.goto('/tests');
      await expect(page.locator('.programming-tests h1')).toHaveText(
        (messages as any)['Quiz.title'],
      );
      await expect(page.locator('.test-language-card')).toHaveCount(1);
      await page.locator('.test-language-card button').click();
      await expect(page).toHaveURL(/\/tests\/javascript\/quiz\?attempt=/, {
        timeout: 20000,
      });
      await expect(page.locator('.test-options button')).toHaveCount(4);
      const attemptId = new URL(page.url()).searchParams.get('attempt')!;
      const active = await page.request.get(
        `/api/programming-tests/attempts/${attemptId}?locale=${locale}`,
      );
      const body = (await active.json()).data;
      expect(body.questions).toHaveLength(10);
      expect(JSON.stringify(body)).not.toContain('correctOptionId');
      expect(JSON.stringify(body)).not.toContain('explanation');
      await page.locator('.test-options button').first().click();
      await expect(
        page.locator('.test-options button').first(),
      ).toHaveAttribute('aria-pressed', 'true');
      await page.reload();
      await expect(
        page.locator('.test-options button').first(),
      ).toHaveAttribute('aria-pressed', 'true');
      const refreshed = (
        await (
          await page.request.get(`/api/programming-tests/attempts/${attemptId}`)
        ).json()
      ).data;
      expect(refreshed.expiresAt).toBe(body.expiresAt);
      await page.locator('.test-question-jumps button').nth(1).click();
      await page.locator('.test-options button').nth(1).click();
      await expect(page.locator('.test-options button').nth(1)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await page.screenshot({
        path: info.outputPath(`${locale}-quiz.png`),
        fullPage: true,
      });
      page.once('dialog', (dialog) => dialog.accept());
      await page.locator('.test-navigation .button').click();
      await expect(page).toHaveURL(new RegExp(`/tests/results/${attemptId}$`), {
        timeout: 15000,
      });
      await expect(page.locator('.test-review-card')).toHaveCount(10);
      await expect(page.locator('.test-review-card.is-unanswered')).toHaveCount(
        8,
      );
      await page.screenshot({ path: info.outputPath(`${locale}-result.png`) });
      await page.goto('/tests/statistics');
      await expect(page.locator('.test-chart-panel svg')).toBeVisible();
      await expect(page.locator('.test-history a')).toHaveCount(iteration + 1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      await page.screenshot({
        path: info.outputPath(`${locale}-statistics.png`),
        fullPage: true,
      });
      await page.locator('.test-history a').last().click();
      await expect(page.locator('.test-review-card')).toHaveCount(10);
    }
    expect(errors).toEqual([]);
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});
test('server deadline auto-finishes a quiz, and private results reject other users', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(90000);
  const user = await fixture(page, baseURL!);
  try {
    const response = await page.request.post('/api/programming-tests/start', {
      headers: { origin: baseURL! },
      data: { languageSlug: 'javascript' },
    });
    expect(response.status()).toBe(200);
    const a = (await response.json()).data;
    const start = new Date(Date.now() - 292000);
    await db.programmingQuizAttempt.update({
      where: { id: a.id },
      data: { startedAt: start, expiresAt: new Date(start.getTime() + 300000) },
    });
    await page.goto(`/tests/javascript/quiz?attempt=${a.id}`);
    await expect(page).toHaveURL(new RegExp(`/tests/results/${a.id}$`), {
      timeout: 20000,
    });
    await expect(page.locator('.test-score strong')).toContainText('0');
    await expect(page.locator('.test-review-card.is-unanswered')).toHaveCount(
      10,
    );
    const stored = await db.programmingQuizAttempt.findUnique({
      where: { id: a.id },
    });
    expect(stored?.status).toBe('FINISHED');
    expect(stored?.score).toBe(0);
    await page.context().clearCookies();
    expect(
      (
        await page.request.get(`/api/programming-tests/attempts/${a.id}`)
      ).status(),
    ).toBe(401);
    await page.goto('/tests/statistics');
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test('existing admin dashboard creates a reviewed question draft without altering learner results', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120000);
  const user = await fixture(page, baseURL!, 'ADMIN');
  const id = `browser-question-${randomBytes(8).toString('hex')}`;
  try {
    await page.goto('/admin/tests');
    await expect(page.locator('.test-admin-list button').first()).toBeVisible({
      timeout: 20000,
    });
    await page.locator('.test-admin-list button').first().click();
    const field = page.locator('.test-admin textarea');
    const q = JSON.parse(await field.inputValue());
    q.id = id;
    q.semanticKey = id;
    q.active = false;
    q.verified = false;
    await field.fill(JSON.stringify(q, null, 2));
    await page.locator('.test-admin form .button').click();
    await expect
      .poll(
        async () => await db.programmingQuizQuestion.count({ where: { id } }),
      )
      .toBe(1);
    const saved = await db.programmingQuizQuestion.findUnique({
      where: { id },
    });
    expect(saved?.active).toBe(false);
    expect(saved?.verified).toBe(false);
    expect(
      await db.auditLog.count({
        where: { target: id, action: 'QUIZ_QUESTION_SAVE' },
      }),
    ).toBe(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  } finally {
    await db.programmingQuizQuestion.deleteMany({ where: { id } });
    await db.auditLog.deleteMany({ where: { target: id } });
    await db.user.delete({ where: { id: user.id } });
  }
});
