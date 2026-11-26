import { test, expect } from '@playwright/test';
test('course and lesson remain functional on desktop and mobile', async ({
  page,
}) => {
  await page.goto('/learn/courses');
  await page.locator('.academy-legacy-link').click();
  await expect(page.locator('.course-lessons li')).toHaveCount(6);
  await page.locator('.course-lessons li a').first().click();
  await expect(page.locator('.lesson-question')).toHaveCount(4);
  await expect(page.locator('#lesson-assistant h2')).toHaveText('AI օգնական');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('actual API reports missing configuration rather than a fake answer', async ({
  request,
}) => {
  const readiness = (await (await request.get('/api/ai/chat')).json()).data;
  const r = await request.post('/api/ai/chat', {
    headers: { Origin: 'http://127.0.0.1:3000' },
    data: {
      lessonId: 'js-variables',
      action: 'ask',
      message: 'Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։',
      consent: true,
      history: [],
    },
  });
  const missing = [
    'AI_KEY_MISSING',
    'AI_MODEL_MISSING',
    'AI_DISABLED',
  ].includes(readiness.configurationCode);
  expect(r.status()).toBe(missing ? 503 : 401);
  expect((await r.json()).error.code).toBe(
    missing ? readiness.configurationCode : 'AUTH_REQUIRED',
  );
  const bad = await request.post('/api/ai/chat', {
    headers: { Origin: 'https://untrusted.example' },
    data: {},
  });
  expect(bad.status()).toBe(403);
});
test('UI sends exact Armenian question and follow-up history (mocked API transport)', async ({
  page,
}) => {
  const received: any[] = [];
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({
        json: { ok: true, data: { available: true, configurationError: null } },
      });
    const body = route.request().postDataJSON();
    received.push(body);
    await route.fulfill({
      json: {
        ok: true,
        data: {
          source: 'openai',
          reply:
            received.length === 1
              ? 'Օգտագործիր let կամ const։'
              : 'const-ը կանխում է վերագրումը։',
        },
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant');
  await assistant.locator('input[type=checkbox]').check();
  const q = assistant.locator('textarea');
  await q.fill('Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։');
  await assistant.getByRole('button', { name: 'Ուղարկել հարցը' }).click();
  await expect(assistant.locator('.assistant p')).toHaveText(
    'Օգտագործիր let կամ const։',
  );
  await q.fill('Իսկ const-ը ինչո՞վ է տարբերվում։');
  await q.press('Enter');
  await expect(assistant.locator('.assistant').last()).toContainText(
    'const-ը կանխում է վերագրումը։',
  );
  expect(received[0].message).toBe('Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։');
  expect(received[1].history).toEqual([
    { role: 'user', text: received[0].message },
    { role: 'assistant', text: 'Օգտագործիր let կամ const։' },
  ]);
  await assistant.getByRole('button', { name: 'Մաքրել զրույցը' }).click();
  await expect(assistant.locator('.lesson-chat-message')).toHaveCount(0);
});
test('UI keeps question retryable after failure and Shift+Enter inserts a line (mocked transport)', async ({
  page,
}) => {
  let attempts = 0;
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({ json: { ok: true, data: { available: true } } });
    attempts++;
    if (attempts === 1)
      return route.fulfill({
        status: 504,
        json: {
          ok: false,
          error: { code: 'AI_TIMEOUT', message: 'Սպասման ժամանակը սպառվել է։' },
        },
      });
    await route.fulfill({
      json: {
        ok: true,
        data: { source: 'openai', reply: 'Փորձնական պատասխան թեստի համար։' },
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant'),
    q = assistant.locator('textarea');
  await q.fill('Հարց');
  await q.press('Shift+Enter');
  await expect(q).toHaveValue('Հարց\n');
  await expect(
    assistant.getByRole('button', { name: 'Ուղարկել հարցը' }),
  ).toBeDisabled();
  await expect(assistant.locator('.assistant-validation')).toContainText(
    'հաստատիր',
  );
  expect(attempts).toBe(0);
  await assistant.locator('input[type=checkbox]').check();
  await assistant.getByRole('button', { name: 'Ուղարկել հարցը' }).click();
  await expect(assistant.getByRole('alert')).toContainText('Սպասման');
  await assistant.getByRole('button', { name: 'Փորձել կրկին' }).click();
  await expect(assistant.locator('.assistant')).toContainText(
    'Փորձնական պատասխան',
  );
  expect(attempts).toBe(2);
  await expect(assistant.locator('.user')).toHaveCount(1);
});

test('three hint requests advance only after success (mocked transport)', async ({
  page,
}) => {
  const levels: number[] = [];
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({ json: { ok: true, data: { available: true } } });
    const body = route.request().postDataJSON();
    levels.push(body.hintLevel);
    await route.fulfill({
      json: {
        ok: true,
        data: { source: 'openai', reply: `Թեստային հուշում ${body.hintLevel}` },
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant');
  await assistant.locator('input[type=checkbox]').check();
  for (const level of [1, 2, 3]) {
    await assistant
      .getByRole('button', { name: `Տո՛ւր հուշում ${level}/3`, exact: true })
      .click();
    await expect(assistant.locator('.assistant').last()).toContainText(
      `Թեստային հուշում ${level}`,
    );
  }
  await expect(
    assistant.getByRole('button', { name: 'Երեք հուշումներն օգտագործված են' }),
  ).toBeDisabled();
  expect(levels).toEqual([1, 2, 3]);
  await assistant.getByRole('button', { name: 'Մաքրել զրույցը' }).click();
  await expect(
    assistant.getByRole('button', { name: 'Տո՛ւր հուշում 1/3', exact: true }),
  ).toBeEnabled();
});
