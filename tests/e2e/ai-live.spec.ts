import 'dotenv/config';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };

test('owner-requested genuine frontend → authenticated route → OpenAI verification (no mocks)', async ({
  page,
  context,
}) => {
  test.skip(
    process.env.OPENAI_LIVE_DIAGNOSTIC !== '1',
    'Explicit opt-in required: genuine OpenAI requests may incur API charges.',
  );
  test.setTimeout(120000);
  const db = new PrismaClient(),
    password = randomBytes(24).toString('hex');
  const user = await db.user.create({
    data: {
      email: `ai-probe-${randomBytes(8).toString('hex')}@example.test`,
      firstName: 'AI',
      lastName: 'Diagnostic',
      role: 'LEARNER',
      passwordHash: await argon2.hash(password),
    },
  });
  try {
    const login = await context.request.post('/api/auth/login', {
      headers: { Origin: 'http://localhost:3000' },
      data: { email: user.email, password },
    });
    const loginBody = await login.json();
    expect(
      login.ok(),
      JSON.stringify({ status: login.status(), code: loginBody.error?.code }),
    ).toBe(true);
    let posts = 0;
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/ai/chat'))
        posts++;
    });
    await page.goto('/courses/javascript-himunqner/variables');
    const assistant = page.locator('#lesson-assistant'),
      question = assistant.locator('textarea');
    const original = 'Ինչպե՞ս ստեղծել փոփոխական JavaScript-ում։';
    await question.fill(original);
    await assistant.locator('input[type=checkbox]').check();
    const responsePromise = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' && r.url().endsWith('/api/ai/chat'),
    );
    await assistant.locator('.assistant-submit').click();
    const response = await responsePromise,
      body = await response.json();
    console.log(
      JSON.stringify({
        event: 'live_frontend_ai',
        status: response.status(),
        code: body.error?.code,
        origin: body.error?.origin,
        requestId: body.requestId,
        success: body.ok,
      }),
    );
    if (!body.ok) {
      expect(body.error.code).toBe('AI_QUOTA_EXCEEDED');
      expect(body.error.origin).toBe('openai');
      expect(body.error.retryable).toBe(false);
      await expect(assistant.locator('.assistant-error')).toContainText(
        hy['lesson_ai.016'],
      );
      await expect(question).toHaveValue(original);
      await expect(assistant.locator('.assistant-error button')).toHaveCount(0);
      await page.waitForTimeout(1500);
      expect(posts).toBe(1);
      console.log(
        'Live assistant success is BLOCKED by provider billing; no successful answer or follow-up is claimed.',
      );
    } else {
      expect(body.data.source).toBe('openai');
      expect(body.data.reply).toMatch(/[\u0530-\u058f]/);
      await expect(
        assistant.locator('.lesson-chat-message.assistant'),
      ).toContainText(body.data.reply);
      await question.fill('Իսկ const-ը ինչո՞վ է տարբերվում let-ից։');
      const followupResponse = page.waitForResponse(
        (r) =>
          r.request().method() === 'POST' && r.url().endsWith('/api/ai/chat'),
      );
      await assistant.locator('.assistant-submit').click();
      const followup = await (await followupResponse).json();
      expect(followup.ok).toBe(true);
      expect(followup.data.reply).toMatch(/[\u0530-\u058f]/);
      await expect(
        assistant.locator('.lesson-chat-message.assistant'),
      ).toHaveCount(2);
      expect(posts).toBe(2);
    }
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
