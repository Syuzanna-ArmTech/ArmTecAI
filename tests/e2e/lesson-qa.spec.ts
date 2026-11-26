import { test, expect } from '@playwright/test';

test('lesson navigation retains sticky design without Next auto-scroll warnings', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Skipping auto-scroll')) warnings.push(message.text());
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const header = page.locator('.premium-header');
  const originalHeight = await header.evaluate((element) => element.getBoundingClientRect().height);
  await page.locator('a[href="/courses/javascript-himunqner/conditions"]').first().click();
  await expect(page).toHaveURL(/\/conditions$/);
  await expect(page.locator('#lesson-assistant textarea')).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(warnings).toEqual([]);
  expect(await header.evaluate((element) => getComputedStyle(element).position)).toBe('sticky');
  expect(await header.evaluate((element) => element.getBoundingClientRect().height)).toBe(originalHeight);
  expect(await page.locator('[data-route-scroll-target]').evaluate((element) => element.getBoundingClientRect().height)).toBe(0);
});

test('lesson quiz, written answer, local progress and iPhone SE layout work', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 375 ? 667 : 900 });
    await page.goto('/courses/javascript-himunqner/variables?qaWidth=' + width);
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const first = page.locator('.lesson-question').first();
    await first
      .getByRole('radio', { name: 'let count = 0;', exact: true })
      .check();
    await first.locator('.question-check').click();
    await expect(first.locator('.question-feedback')).toHaveAttribute(
      'data-correct',
      'true',
    );
    const written = page.locator('.lesson-question').last();
    await written.locator('input').fill('typeof');
    await written.locator('.question-check').click();
    await expect(written.locator('.question-feedback')).toHaveAttribute(
      'data-correct',
      'true',
    );
    await expect(page.locator('.quiz-summary')).toContainText('2 / 4');
    if (width === 375) {
      await page
        .locator('#questions')
        .screenshot({ path: info.outputPath('quiz-375.png') });
      await page.locator('.lesson-complete button').click();
      await expect
        .poll(() =>
          page.evaluate(() =>
            JSON.parse(
              localStorage.getItem('armtec:sample-course:v1') || '[]',
            ).includes('js-variables'),
          ),
        )
        .toBe(true);
    }
    if (width === 768)
      await expect(
        page.locator('.lesson-sidebar .course-progress strong'),
      ).toContainText('1 / 6');
  }
  expect(errors).toEqual([]);
});

test('favicon is a real ICO asset and metadata references it', async ({
  page,
  request,
}) => {
  const response = await request.get('/favicon.ico');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/image\//);
  const body = await response.body();
  expect([...body.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
  await page.goto('/courses/javascript-himunqner/variables');
  await expect(page.locator('link[rel=icon]')).toHaveAttribute(
    'href',
    /^\/favicon\.ico/,
  );
});

test('lesson uses its script preload and produces no preload warnings or page errors', async ({
  page,
}) => {
  const warnings: string[] = [],
    errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'warning' && /preload/i.test(m.text()))
      warnings.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/courses/javascript-himunqner/variables');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(6500);
  const unused = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLLinkElement>(
        'link[rel=preload][as=script]',
      ),
    )
      .filter(
        (link) =>
          !Array.from(document.scripts).some(
            (script) => script.src === link.href,
          ),
      )
      .map((link) => link.href),
  );
  expect(unused).toEqual([]);
  expect(warnings).toEqual([]);
  expect(errors).toEqual([]);
});

test('one pending submit produces one request; transient retries require clicks and stop after two', async ({
  page,
}) => {
  let posts = 0;
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({
        json: { ok: true, data: { available: true, requestTimeoutMs: 26000 } },
      });
    posts++;
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.fulfill({
      status: 503,
      json: {
        ok: false,
        error: {
          code: 'AI_PROVIDER_UNAVAILABLE',
          message: 'Ծառայությունը ժամանակավորապես անհասանելի է։',
          retryable: true,
        },
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant');
  await assistant.locator('input[type=checkbox]').check();
  await assistant
    .locator('textarea')
    .fill('Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։');
  await expect(
    assistant.getByRole('button', { name: 'Ուղարկել հարցը' }),
  ).toBeEnabled();
  await assistant.locator('form').evaluate((form) => {
    (form as HTMLFormElement).requestSubmit();
    (form as HTMLFormElement).requestSubmit();
  });
  await expect(assistant.locator('.assistant-error')).toBeVisible();
  expect(posts).toBe(1);
  for (const expected of [2, 3]) {
    await assistant.getByRole('button', { name: 'Փորձել կրկին' }).click();
    await expect.poll(() => posts).toBe(expected);
    await expect(assistant.locator('.assistant-thinking')).toHaveCount(0);
  }
  await expect(
    assistant.getByRole('button', { name: 'Փորձել կրկին' }),
  ).toHaveCount(0);
  await page.waitForTimeout(400);
  expect(posts).toBe(3);
  await expect(assistant.locator('textarea')).toHaveValue(
    'Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։',
  );
});

test('readiness is advisory; credential failure is not retried and keeps answers', async ({
  page,
}) => {
  let ready = false,
    posts = 0;
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({
        json: {
          ok: true,
          data: {
            available: ready,
            configurationError: ready
              ? null
              : 'SDK կախվածությունը տեղադրված չէ։',
          },
        },
      });
    posts++;
    await route.fulfill({
      status: 401,
      json: {
        ok: false,
        error: {
          code: 'AI_KEY_INVALID',
          message: 'Բանալին մերժվել է։',
          retryable: false,
        },
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant');
  const first = page.locator('.lesson-question').first();
  await first
    .getByRole('radio', { name: 'let count = 0;', exact: true })
    .check();
  await first.locator('.question-check').click();
  await assistant.locator('textarea').fill('Իմ հարցը');
  await assistant.locator('input[type=checkbox]').check();
  await expect(
    assistant.getByRole('button', { name: 'Ուղարկել հարցը' }),
  ).toBeEnabled();
  expect(posts).toBe(0);
  ready = true;
  await assistant
    .getByRole('button', { name: 'Ստուգել հասանելիությունը' })
    .click();
  await assistant.getByRole('button', { name: 'Ուղարկել հարցը' }).click();
  await expect(assistant.locator('.assistant-error')).toContainText(
    'Բանալին մերժվել է։',
  );
  await expect(
    assistant.getByRole('button', { name: 'Փորձել կրկին' }),
  ).toHaveCount(0);
  await expect(assistant.locator('textarea')).toHaveValue('Իմ հարցը');
  await expect(first.locator('.question-feedback')).toHaveAttribute(
    'data-correct',
    'true',
  );
  expect(posts).toBe(1);
});
