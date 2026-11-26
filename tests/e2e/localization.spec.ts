import { expect, test } from '@playwright/test';
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

test('default Armenian, full language cycle, persistence and unchanged navigation URL', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hy');
  await expect(page.locator('.hero-copy > :first-child')).toHaveJSProperty(
    'tagName',
    'H1',
  );
  await expect(page.locator('.cinematic-overline')).toHaveCount(0);
  for (const [locale, title] of [
    ['en', en['CinematicHero.002']],
    ['ru', ru['CinematicHero.002']],
    ['hy', 'Սովորի՛ր ստեղծելով,'],
  ]) {
    await page
      .locator('.language-switcher button')
      .filter({ hasText: locale.toUpperCase() })
      .click();
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('.hero-copy h1')).toContainText(title);
    await expect(
      page.locator(`.language-switcher button[lang="${locale}"]`),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL('http://localhost:3000/');
    await expect(
      page.locator('#hero-live-demo, .hero-code-viewport'),
    ).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.hero-copy h1')).toContainText(
    en['CinematicHero.002'],
  );
  await page.goto('/courses');
  await expect(page.locator('h1')).toContainText(en['CourseCatalog.002']);
  expect(errors).toEqual([]);
});

for (const [locale, messages] of [
  ['en', en],
  ['ru', ru],
] as const) {
  test(`${locale}: all public routes and lesson narratives are localized without overflow`, async ({
    page,
    context,
  }, info) => {
    test.setTimeout(120000);
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    for (const path of [
      '/how-it-works',
      '/features',
      '/faq',
      '/contact',
      '/privacy',
      '/terms',
      '/forgot-password',
      '/login',
      '/register',
      '/courses',
      '/courses/javascript-himunqner',
      '/learn/courses/javascript-himunqner',
    ]) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(page.locator('main')).not.toBeEmpty();
      const untranslated = await page.locator('main').evaluate((main) => {
        const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        const texts: string[] = [];
        let node;
        while ((node = walker.nextNode()))
          if (!node.parentElement?.closest('script,style,pre,code')) {
            const value = node.textContent ?? '';
            if (/[\u0530-\u058f]/.test(value)) texts.push(value);
          }
        return texts;
      });
      expect(untranslated, path).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      ).toBe(true);
    }
    for (const slug of [
      'variables',
      'conditions',
      'loops',
      'functions',
      'arrays',
      'objects',
    ]) {
      await page.goto('/courses/javascript-himunqner/' + slug);
      await expect(page.locator('#theory h2')).toHaveText(
        messages['LearningPages.025'],
      );
      await expect(page.locator('#questions h2')).toHaveText(
        messages['LessonQuestions.002'],
      );
      await expect(page.locator('#practice h2')).toHaveText(
        messages['LearningPages.031'],
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.screenshot({
      path: info.outputPath(`${locale}-lesson.png`),
      fullPage: true,
    });
  });
}

test('quiz answer, checked result, reading progress and assistant draft survive switching', async ({
  page,
}) => {
  await page.goto('/courses/javascript-himunqner/functions');
  const question = page.locator('.lesson-question').first();
  await question.locator('input[type=radio]').nth(1).check();
  await question.getByRole('button').click();
  await expect(question.locator('[data-correct=true]')).toBeVisible();
  const draft = 'Explain return without running code';
  await page.locator('#lesson-assistant textarea').fill(draft);
  await page
    .getByRole('button', { name: 'Նշել որպես կարդացած', exact: true })
    .click();
  for (const locale of ['en', 'ru', 'hy']) {
    await page.locator(`.language-switcher button[lang="${locale}"]`).click();
    await expect(question.locator('input[type=radio]').nth(1)).toBeChecked();
    await expect(question.locator('[data-correct=true]')).toBeVisible();
    await expect(page.locator('#lesson-assistant textarea')).toHaveValue(draft);
    await expect(page.locator('.course-progress').first()).toContainText(
      '1 / 6',
    );
  }
  await page.reload();
  await expect(page.locator('.course-progress').first()).toContainText('1 / 6');
});

test('assistant transmits selected locale with existing consent and tutor request fields', async ({
  page,
}) => {
  await page.route('**/api/ai/chat', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({
        json: {
          ok: true,
          data: { available: true },
          requestId: 'mock-readiness',
        },
      });
    const input = route.request().postDataJSON();
    expect(input.consent).toBe(true);
    expect(input.lessonId).toBe('js-variables');
    expect(['en', 'ru', 'hy']).toContain(input.locale);
    return route.fulfill({
      json: {
        ok: true,
        data: {
          source: 'openai',
          reply: {
            en: 'English mock answer',
            ru: 'Русский тестовый ответ',
            hy: 'Հայերեն փորձնական պատասխան',
          }[input.locale as 'en' | 'ru' | 'hy'],
        },
        requestId: 'mock-response',
      },
    });
  });
  await page.goto('/courses/javascript-himunqner/variables');
  await page.locator('#lesson-assistant input[type=checkbox]').check();
  for (const locale of ['en', 'ru', 'hy']) {
    await page.locator(`.language-switcher button[lang="${locale}"]`).click();
    await page.locator('#lesson-assistant textarea').fill('Explain const');
    const request = page.waitForRequest(
      (req) => req.url().includes('/api/ai/chat') && req.method() === 'POST',
    );
    await page.locator('.assistant-submit').click();
    expect((await request).postDataJSON().locale).toBe(locale);
    await expect(page.locator('.lesson-chat-message.assistant')).toHaveCount(
      ['en', 'ru', 'hy'].indexOf(locale) + 1,
    );
  }
});

test('registration fields and localized validation survive a language switch', async ({
  page,
}) => {
  await page.goto('/register');
  await page.locator('input[name=firstName]').fill('Test');
  await page.locator('input[name=lastName]').fill('Learner');
  await page.locator('input[name=email]').fill('test@example.test');
  await page.locator('.language-switcher button[lang=en]').click();
  await expect(page.locator('input[name=firstName]')).toHaveValue('Test');
  await page.locator('form button[type=submit], form button.button').click();
  await expect
    .poll(() =>
      page
        .locator('input[name=password]')
        .evaluate((field: HTMLInputElement) => field.validationMessage),
    )
    .toBe(en['validation.required']);
  await page.locator('.language-switcher button[lang=ru]').click();
  await expect
    .poll(() =>
      page
        .locator('input[name=password]')
        .evaluate((field: HTMLInputElement) => field.validationMessage),
    )
    .toBe(ru['validation.required']);
});
