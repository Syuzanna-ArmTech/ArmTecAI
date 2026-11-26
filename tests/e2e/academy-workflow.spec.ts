import 'dotenv/config';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import argon2 from 'argon2';
import en from '../../apps/web/messages/en.json' with { type: 'json' };

const db = new PrismaClient(),
  created: string[] = [],
  createdGroups: string[] = [];
test.afterAll(async () => {
  await db.learningSubmission.deleteMany({
    where: { userId: { in: created } },
  });
  await db.learningQuizAttempt.deleteMany({
    where: { userId: { in: created } },
  });
  await db.lessonProgress.deleteMany({ where: { userId: { in: created } } });
  await db.enrollment.deleteMany({ where: { userId: { in: created } } });
  await db.group.deleteMany({ where: { id: { in: createdGroups } } });
  await db.auditLog.deleteMany({ where: { actorId: { in: created } } });
  await db.user.deleteMany({ where: { id: { in: created } } });
  await db.$disconnect();
});
test('real design project uploads, teacher review, locale drafts and login persistence', async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  const transitions: {
    path: string;
    status: number;
    retryAfter?: string;
  }[] = [];
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (
      [
        '/api/auth/login',
        '/api/auth/logout',
        '/api/auth/me',
        '/api/academy/me',
      ].includes(path)
    )
      transitions.push({
        path,
        status: response.status(),
        retryAfter: response.headers()['retry-after'],
      });
  });
  try {
    const suffix = randomBytes(6).toString('hex'),
      name = 'Project' + suffix,
      email = `project-${suffix}@example.test`,
      password = randomBytes(24).toString('base64url');
    await context.addCookies([
      { name: 'armtec_locale', value: 'en', url: 'http://localhost:3000' },
    ]);
    // Registration has separate real E2E coverage; use an isolated project fixture.
    const learner = await db.user.create({
      data: {
        firstName: name,
        lastName: 'Browser',
        email,
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        preferredLanguage: 'en',
      },
    });
    created.push(learner.id);
    await page.goto('/login');
    await login(email, password);
    await expect(page).toHaveURL(/\/learn\/dashboard/, { timeout: 20000 });
    const course = await db.course.findUniqueOrThrow({
        where: { slug: 'graphic-design' },
      }),
      lesson = await db.learningLesson.findFirstOrThrow({
        where: { courseId: course.id },
        orderBy: { sortOrder: 'asc' },
        include: {
          questions: { orderBy: { sortOrder: 'asc' } },
          assignment: true,
        },
      });
    await page.goto('/courses/graphic-design');
    await page.locator('.academy-enrollment button').click();
    await expect(page.locator('.academy-enrollment')).toHaveText(
      en['Academy.enrolled'],
    );
    await page.locator('.course-lessons li a').first().click();
    await expect(
      page.locator('.academy-assignment textarea').first(),
    ).toBeEnabled({ timeout: 15000 });
    for (const [i, q] of lesson.questions.entries())
      await page
        .locator('.lesson-question')
        .nth(i)
        .locator('input[type=radio]')
        .nth(q.correctOption)
        .check();
    await page
      .getByRole('button', { name: en['Academy.checkQuiz'], exact: true })
      .click();
    await expect(
      page.getByRole('status').filter({ hasText: en['Academy.quizPassed'] }),
    ).toBeVisible();
    const work =
      'Workshop poster brief: a clear title, readable date and one registration action. Licensed imagery and balanced spacing.';
    await page.locator('.academy-assignment textarea').nth(0).fill(work);
    await page
      .locator('.academy-assignment textarea')
      .nth(1)
      .fill(
        'The title is the first focal point; related date and location stay together.',
      );
    await page
      .locator('.academy-assignment textarea')
      .nth(2)
      .fill(
        'Checked small-screen readability, grayscale contrast and image licensing.',
      );
    for (const locale of ['ru', 'hy', 'en']) {
      await page.locator(`header button[lang=${locale}]`).click();
      await expect(
        page.locator('.academy-assignment textarea').first(),
      ).toHaveValue(work);
    }
    await page.locator('input[type=file]').setInputFiles({
      name: 'poster.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMr8AAAAASUVORK5CYII=',
        'base64',
      ),
    });
    await page.locator('.academy-assignment button[type=submit]').click();
    await expect(
      page.getByRole('status').filter({ hasText: en['Academy.submitted'] }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.academy-review')).toContainText('poster.png');
    const lessonUrl = page.url();
    async function logout() {
      const response = page.waitForResponse(
        (r) =>
          new URL(r.url()).pathname === '/api/auth/logout' &&
          r.request().method() === 'POST',
      );
      if (await page.locator('.app-topbar').isVisible()) {
        await page
          .locator('.app-topbar')
          .getByRole('button', { name: en['AppShell.026'], exact: true })
          .click();
        expect((await response).status()).toBe(200);
        await expect(page).toHaveURL(/\/login$/);
        await expect(page.locator('.auth-submit')).toBeVisible();
      } else {
        await page.locator('.header-account summary').click();
        await page
          .locator('.account-dropdown')
          .getByRole('button', { name: en['auth.logout'], exact: true })
          .click();
        expect((await response).status()).toBe(200);
        // A URL assertion alone can pass before location.assign('/') has committed.
        await expect(page.locator('.header-account')).toHaveCount(0);
        await expect(page.locator('.header-login')).toBeVisible();
        await expect(page).toHaveURL('http://localhost:3000/');
      }
      expect(
        (await context.cookies()).some(
          (cookie) => cookie.name === 'armtec_session',
        ),
      ).toBe(false);
    }
    async function login(address: string, pass: string) {
      if (new URL(page.url()).pathname !== '/login')
        await page.locator('.header-login').click();
      await expect(page).toHaveURL(/\/login$/);
      await page.locator('[name=email]').fill(address);
      await page.locator('[name=password]').fill(pass);
      const response = page.waitForResponse(
        (r) =>
          new URL(r.url()).pathname === '/api/auth/login' &&
          r.request().method() === 'POST',
      );
      await page.locator('.auth-submit').click();
      expect((await response).status()).toBe(200);
    }
    await logout();
    const staff = await db.user.create({
      data: {
        firstName: 'Project',
        lastName: 'Reviewer',
        email: `reviewer-${suffix}@example.test`,
        role: 'TEACHER',
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        preferredLanguage: 'en',
      },
    });
    created.push(staff.id);
    const group = await db.group.create({
      data: {
        title: 'Workflow ' + suffix,
        courseId: course.id,
        teacherId: staff.id,
      },
    });
    createdGroups.push(group.id);
    await db.enrollment.update({
      where: { userId_courseId: { userId: learner.id, courseId: course.id } },
      data: { groupId: group.id },
    });
    await login(staff.email, password);
    await expect(page).toHaveURL(/\/teacher\/dashboard/, { timeout: 15000 });
    await page.goto('/teacher/academy');
    const review = page.locator('.academy-review').filter({ hasText: name });
    await expect(review).toBeVisible({ timeout: 15000 });
    for (const input of await review.locator('input[type=number]').all())
      await input.fill('4');
    await review
      .locator('textarea')
      .fill(
        'The brief, hierarchy and source checks meet the stated rubric. Approved after review.',
      );
    await review.locator('select').selectOption('APPROVED');
    const savedReview = page.waitForResponse(
      (r) =>
        /\/api\/teacher\/academy\/submissions\/[^/]+\/review$/.test(
          new URL(r.url()).pathname,
        ) && r.request().method() === 'POST',
    );
    await review.locator('button').click();
    expect((await savedReview).status()).toBe(200);
    // The select always contains an "Approved" option, even before saving.
    await expect(review.locator(':scope > p').first()).toContainText(
      en['Academy.status.APPROVED'],
    );
    const stored = await db.learningSubmission.findFirstOrThrow({
      where: { userId: learner.id, assignmentId: lesson.assignment!.id },
    });
    expect(stored.status).toBe('APPROVED');
    expect(stored.reviewerId).toBe(staff.id);
    expect(stored.fileName).toBe('poster.png');
    const download = await context.request.get(
      '/api/academy/submissions/' + stored.id + '/file',
    );
    expect(download.status()).toBe(200);
    expect(download.headers()['content-disposition']).toMatch(/^attachment;/);
    expect(await download.body()).toEqual(Buffer.from(stored.file!));
    await logout();
    await login(email, password);
    await expect(page).toHaveURL(/\/learn\/dashboard/, { timeout: 15000 });
    await page.goto(lessonUrl);
    await expect(page.locator('.academy-review')).toContainText(
      en['Academy.status.APPROVED'],
    );
    await expect(
      page.locator('.academy-assignment textarea').first(),
    ).toHaveValue(work);
    await expect(page.locator('.academy-meter')).toContainText('1 / 10');
  } catch (error) {
    const me = await context.request.get('/api/auth/me');
    const path = test.info().outputPath('sanitized-auth-transitions.json');
    await writeFile(
      path,
      JSON.stringify(
        {
          url: page.url(),
          hasSessionCookie: (await context.cookies()).some(
            (c) => c.name === 'armtec_session',
          ),
          sessionStatus: me.status(),
          transitions,
        },
        null,
        2,
      ),
    );
    await test.info().attach('sanitized-auth-transitions', {
      path,
      contentType: 'application/json',
    });
    throw error;
  }
});
