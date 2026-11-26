import { test, expect } from '@playwright/test';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

for (const [locale, messages] of [
  ['hy', hy],
  ['en', en],
  ['ru', ru],
] as const) {
  test(`${locale}: one pending POST, billing has no retry loop and preserves the question (mock transport)`, async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    let count = 0,
      release!: () => void;
    const pending = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/ai/chat', async (route) => {
      if (route.request().method() === 'GET')
        return route.fulfill({ json: { ok: true, data: { available: true } } });
      count++;
      await pending;
      if (count > 1)
        return route.fulfill({
          json: {
            ok: true,
            data: {
              source: 'openai',
              reply: 'TEST TRANSPORT: restored billing',
              notice: '',
            },
          },
        });
      return route.fulfill({
        status: 429,
        json: {
          ok: false,
          error: {
            code: 'AI_QUOTA_EXCEEDED',
            message: messages['lesson_ai.016'],
            retryable: false,
            origin: 'openai',
          },
          requestId: 'safe-test-trace',
        },
      });
    });
    await page.goto('/courses/javascript-himunqner/variables');
    const assistant = page.locator('#lesson-assistant');
    const question = assistant.locator('textarea');
    await question.fill('Explain const');
    await assistant.locator('input[type=checkbox]').check();
    await assistant.locator('.assistant-submit').click();
    await expect(assistant.locator('.assistant-submit')).toBeDisabled();
    await assistant.locator('form').evaluate((form) => {
      form.requestSubmit();
      form.requestSubmit();
    });
    await expect.poll(() => count).toBe(1);
    release();
    await expect(assistant.locator('.assistant-error')).toContainText(
      messages['lesson_ai.016'],
    );
    await expect(question).toHaveValue('Explain const');
    await expect(assistant.locator('.assistant-error button')).toHaveCount(0);
    await page.waitForTimeout(1200);
    expect(count).toBe(1);
    // Simulate restored provider access only inside this mocked regression test.
    await assistant.locator('.assistant-submit').click();
    await expect(
      assistant.locator('.lesson-chat-message.assistant'),
    ).toContainText('TEST TRANSPORT: restored billing');
    await expect(assistant.locator('.assistant-source-note')).toHaveCount(0);
    expect(count).toBe(2);
  });
}

test('temporary and application limits enforce Retry-After without auto POSTs (mock transport)', async ({
  page,
}) => {
  let count = 0;
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({ json: { ok: true, data: { available: true } } });
    count++;
    return route.fulfill({
      status: 429,
      headers: { 'Retry-After': '2' },
      json: {
        ok: false,
        error: {
          code: count === 1 ? 'AI_PROVIDER_RATE_LIMITED' : 'AI_RATE_LIMITED',
          message: hy['lesson_ai.017'],
          retryable: true,
          retryAfterSeconds: 2,
        },
        requestId: 'safe',
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  const assistant = page.locator('#lesson-assistant');
  await assistant.locator('textarea').fill('Explain let');
  await assistant.locator('input[type=checkbox]').check();
  await assistant.locator('.assistant-submit').click();
  const retry = assistant.locator('.assistant-error button');
  await expect(retry).toBeDisabled();
  await expect(assistant.locator('.assistant-submit')).toBeDisabled();
  await expect(
    assistant.getByText(hy['LessonAssistant.cooldown']),
  ).toBeVisible();
  await expect(retry).toBeEnabled({ timeout: 6000 });
  expect(count).toBe(1);
  await retry.click();
  await expect(retry).toBeDisabled();
  await expect(retry).toBeEnabled({ timeout: 6000 });
  expect(count).toBe(2);
  await expect(assistant.locator('textarea')).toHaveValue('Explain let');
});
