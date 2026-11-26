import { test, expect } from '@playwright/test';
import { quizBank } from '../../prisma/programming-quiz-bank.mjs';

// Only the fixed, repository-authored fixtures below run in disposable browser
// contexts. No learner/database/editor input is executed, and no web/API runner
// or public code-execution endpoint is introduced.
test('all 96 authored JavaScript answer keys match actual browser behavior', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const context = await browser.newContext();
  await context.route('**/*', (route) => route.abort());
  const page = await context.newPage();
  try {
    await page.goto('about:blank');
    for (const q of quizBank) {
      const output = await page.evaluate(async (code: string) => {
        const messages: unknown[][] = [];
        const original = console.log;
        console.log = (...values: unknown[]) => {
          messages.push(values);
        };
        try {
          new Function(code)();
          await new Promise((resolve) => setTimeout(resolve, 20));
          const format = (value: unknown) =>
            typeof value === 'string' ? JSON.stringify(value) : String(value);
          return messages.length > 1
            ? messages.map((values) => values.map(String).join(', ')).join(', ')
            : messages[0]?.map(format).join(', ');
        } catch (error) {
          return (error as Error).name;
        } finally {
          console.log = original;
        }
      }, q.content.en.code);
      expect(output, q.id).toBe(
        q.content.en.options.find(
          (option: any) => option.id === q.correctOptionId,
        )!.text,
      );
    }
  } finally {
    await context.close();
  }
});
