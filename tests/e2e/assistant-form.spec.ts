import { test, expect } from '@playwright/test';
const question = 'Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։';
test.beforeEach(async ({ page }, info) => {
  if (info.project.name === 'mobile')
    await page.setViewportSize({ width: 375, height: 667 });
});

test('controlled input validates empty, spaces, seven characters and consent despite blocked readiness', async ({
  page,
}) => {
  let posts = 0;
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({
        json: {
          ok: true,
          data: {
            available: false,
            configurationError: 'SDK կախվածությունը տեղադրված չէ։',
          },
        },
      });
    posts++;
    await route.fulfill({
      status: 401,
      json: {
        ok: false,
        error: { code: 'AUTH_REQUIRED', message: 'Նախ մուտք գործիր։' },
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant'),
    field = assistant.locator('textarea'),
    consent = assistant.locator('input[type=checkbox]'),
    submit = assistant.getByRole('button', { name: 'Ուղարկել հարցը' });
  await expect(submit).toBeDisabled();
  await expect(assistant.locator('.assistant-validation')).toContainText(
    'առնվազն 1',
  );
  await consent.check();
  await expect(submit).toBeDisabled();
  await field.fill('  \n  ');
  await expect(submit).toBeDisabled();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await field.fill('հարց123');
  await expect(assistant.locator('.assistant-counter')).toContainText(
    '7 / 1500',
  );
  await expect(submit).toBeEnabled();
  await expect(assistant.locator('.assistant-source-note')).toContainText(
    'SDK',
  );
  await consent.uncheck();
  await expect(submit).toBeDisabled();
  await expect(assistant.locator('.assistant-validation')).toContainText(
    'հաստատիր',
  );
  await consent.check();
  await expect(submit).toBeEnabled();
  await submit.click();
  expect(posts).toBe(1);
  await expect(assistant.getByRole('alert')).toContainText('Նախ մուտք գործիր');
  await expect(field).toHaveValue('հարց123');
  await expect(submit).toBeEnabled();
});

test('1500 characters are accepted, typing beyond limit is prevented and oversized state is invalid', async ({
  page,
}) => {
  await page.route('**/api/ai/chat', (route) =>
    route.fulfill({ json: { ok: true, data: { available: true } } }),
  );
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant'),
    field = assistant.locator('textarea'),
    submit = assistant.getByRole('button', { name: 'Ուղարկել հարցը' });
  await assistant.locator('input[type=checkbox]').check();
  const maximum = 'ա'.repeat(1500);
  await field.fill(maximum);
  await expect(field).toHaveAttribute('maxlength', '1500');
  await expect(submit).toBeEnabled();
  await field.press('End');
  await field.press('x');
  await expect(field).toHaveValue(maximum);
  await field.evaluate((element) => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    )!.set!;
    setter.call(element, 'ա'.repeat(1501));
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(submit).toBeDisabled();
  await expect(assistant.locator('.assistant-validation')).toContainText(
    'առավելագույնը 1500',
  );
});

test('valid Armenian text enables during readiness loading; submission trims, loads and renders response (mocked transport)', async ({
  page,
}) => {
  let resolveReadiness = () => {};
  const readiness = new Promise<void>((resolve) => {
    resolveReadiness = resolve;
  });
  let releaseAnswer = () => {};
  const answer = new Promise<void>((resolve) => {
    releaseAnswer = resolve;
  });
  const received: any[] = [];
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET') {
      await readiness;
      return route.fulfill({
        json: {
          ok: true,
          data: {
            available: false,
            configurationError: 'Ծառայության կարգավորումը ստուգման կարիք ունի։',
          },
        },
      });
    }
    received.push(route.request().postDataJSON());
    await answer;
    await route.fulfill({
      json: {
        ok: true,
        data: {
          source: 'openai',
          reply: 'Թեստային բացատրություն․ let count = 0;',
        },
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant'),
    field = assistant.locator('textarea'),
    submit = assistant.getByRole('button', { name: 'Ուղարկել հարցը' });
  await field.fill('  ' + question + '  ');
  await assistant.locator('input[type=checkbox]').check();
  await expect(submit).toBeEnabled();
  resolveReadiness();
  await expect(assistant.locator('.assistant-source-note')).toBeVisible();
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(assistant.locator('.assistant-submit')).toBeDisabled();
  await expect(assistant.locator('.assistant-thinking')).toBeVisible();
  await expect(assistant.locator('.assistant-validation')).toContainText(
    'ուղարկվում',
  );
  await expect.poll(() => received.length).toBe(1);
  expect(received[0].message).toBe(question);
  expect(received[0].consent).toBe(true);
  releaseAnswer();
  await expect(assistant.locator('.assistant')).toContainText('let count = 0;');
  await expect(field).toHaveValue('');
  await expect(submit).toBeDisabled();
});

test('actual endpoint retains authorization and preserves question on its real failure', async ({
  page,
}) => {
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant'),
    submit = assistant.getByRole('button', { name: 'Ուղարկել հարցը' });
  await assistant.locator('textarea').fill(question);
  await assistant.locator('input[type=checkbox]').check();
  await expect(submit).toBeEnabled();
  const result = page.waitForResponse(
    (r) => r.url().endsWith('/api/ai/chat') && r.request().method() === 'POST',
  );
  await submit.click();
  const response = await result;
  expect([401, 403, 503]).toContain(response.status());
  await expect(assistant.getByRole('alert')).toBeVisible();
  await expect(assistant.locator('textarea')).toHaveValue(question);
  await expect(submit).toBeEnabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
