import { test, expect } from '@playwright/test';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

for (const [locale, messages] of [
  ['hy', hy],
  ['en', en],
  ['ru', ru],
] as const) {
  test(`${locale}: all database courses and real lessons work across responsive layouts`, async ({
    page,
    context,
    request,
  }, info) => {
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    const response = await request.get('/api/academy/courses');
    expect(response.ok()).toBe(true);
    const courses = (await response.json()).data;
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto('/courses');
      await expect(page.locator('.academy-course-card')).toHaveCount(5, {
        timeout: 20000,
      });
      await expect(page.locator('#academy-catalog-title')).toHaveText(
        messages['Academy.catalog'],
      );
      await page.evaluate(() => document.fonts.ready);
      const cards = await page
        .locator('.academy-course-card')
        .evaluateAll((elements) =>
          elements.map((card) => {
            const box = card.getBoundingClientRect();
            const art = card.querySelector('.academy-course-art')!;
            const title = card.querySelector('h3')!;
            const description = card.querySelector(
              '.catalog-course-description',
            )!;
            const button = card.querySelector('.button')!;
            return {
              row: Math.round(box.top),
              height: box.height,
              coverHeight: art.getBoundingClientRect().height,
              gradient: getComputedStyle(art).backgroundImage,
              radius: getComputedStyle(card).borderRadius,
              titleTop: title.getBoundingClientRect().top,
              titleSize: parseFloat(getComputedStyle(title).fontSize),
              titleWeight: getComputedStyle(title).fontWeight,
              descriptionTop: description.getBoundingClientRect().top,
              descriptionSize: parseFloat(
                getComputedStyle(description).fontSize,
              ),
              clamp: getComputedStyle(description).webkitLineClamp,
              factsTop: card
                .querySelector('.course-facts')!
                .getBoundingClientRect().top,
              buttonBottom: button.getBoundingClientRect().bottom,
              buttonHeight: button.getBoundingClientRect().height,
              buttonWidth: button.getBoundingClientRect().width,
              contentWidth: card
                .querySelector('.catalog-course-description')!
                .getBoundingClientRect().width,
            };
          }),
        );
      expect(new Set(cards.map((card) => card.gradient)).size).toBe(5);
      for (const card of cards) {
        expect(card.gradient).toContain('linear-gradient(135deg');
        expect(card.radius).toBe('26px');
        expect(card.coverHeight).toBe(200);
        expect(card.titleSize).toBeGreaterThanOrEqual(23);
        expect(card.titleWeight).toBe('800');
        expect(card.descriptionSize).toBe(16);
        expect(card.clamp).toBe('4');
        expect(card.buttonHeight).toBeGreaterThanOrEqual(54);
        expect(Math.abs(card.buttonWidth - card.contentWidth)).toBeLessThan(1);
      }
      if (width > 600) {
        for (const row of new Set(cards.map((card) => card.row))) {
          const siblings = cards.filter((card) => card.row === row);
          for (const metric of [
            'height',
            'titleTop',
            'descriptionTop',
            'factsTop',
            'buttonBottom',
          ] as const) {
            const values = siblings.map((card) => card[metric]);
            expect(
              Math.max(...values) - Math.min(...values),
              `${locale} ${width}px: ${metric}`,
            ).toBeLessThanOrEqual(1);
          }
        }
      }
      for (const course of courses) {
        const card = page.locator('.academy-theme-' + course.slug);
        await expect(card.locator('h3')).toHaveText(
          course.metadata.title[locale],
        );
        await expect(card.locator('.catalog-course-description')).toHaveText(
          course.metadata.description[locale],
        );
        await expect(card.locator('.course-facts')).toContainText(
          String(course.lessons.length),
        );
        await expect(card.locator('.course-facts')).toContainText(
          String(
            course.lessons.reduce(
              (sum: number, lesson: { estimatedMinutes: number }) =>
                sum + lesson.estimatedMinutes,
              0,
            ),
          ),
        );
        await expect(card.locator('.button')).toHaveAttribute(
          'href',
          '/courses/' + course.slug,
        );
      }
      const cols = await page
        .locator('.academy-course-grid')
        .evaluate(
          (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
        );
      expect(cols).toBe(width === 1440 ? 3 : width === 768 ? 2 : 1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(`${locale}-catalog-${width}.png`),
        fullPage: true,
        animations: 'disabled',
      });
    }
    for (const course of courses) {
      await page.goto('/courses/' + course.slug);
      await expect(page.locator('.course-detail-header h1')).toHaveText(
        course.metadata.title[locale],
        { timeout: 15000 },
      );
      await expect(page.locator('.course-lessons li')).toHaveCount(
        course.lessons.length,
      );
      await page.locator('.course-lessons li a').first().click();
      await expect(page.locator('.lesson-header h1')).toHaveText(
        course.lessons[0].content[locale].title,
        { timeout: 15000 },
      );
      await expect(
        page.locator('.lesson-theory-block p').first(),
      ).not.toBeEmpty();
      await expect(page.locator('.lesson-example')).toHaveCount(
        course.lessons[0].content[locale].examples.length,
      );
      await expect(page.locator('.lesson-question')).toHaveCount(
        course.slug === 'javascript' ? 3 : 1,
      );
      await expect(page.locator('#lesson-assistant textarea')).toHaveAttribute(
        'placeholder',
        messages['Academy.askLesson'],
      );
      await expect(page.locator('.academy-assignment textarea')).toHaveCount(3);
      if (course.slug === 'graphic-design')
        await expect(page.locator('input[type=file]')).toBeAttached();
      else await expect(page.locator('input[type=file]')).toHaveCount(0);
      if (['smm', 'graphic-design'].includes(course.slug))
        await expect(page.locator('.monaco-editor')).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(`${locale}-${course.slug}-lesson.png`),
        fullPage: true,
        animations: 'disabled',
      });
    }
    await page.goto('/learn/courses/nodejs');
    await expect(page.locator('.course-lessons li')).toHaveCount(8);
  });
}

test('catalog hover, keyboard focus and reduced motion preserve usable course actions', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/courses');
  const card = page.locator('.academy-theme-javascript');
  await expect(card).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const shadow = await card.evaluate((el) => getComputedStyle(el).boxShadow);
  await card.hover();
  await expect(card).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -6)');
  await expect
    .poll(() => card.evaluate((el) => getComputedStyle(el).boxShadow))
    .not.toBe(shadow);
  const button = card.locator('.button');
  await button.hover();
  await expect(button).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -2)');
  await expect(card.locator('.catalog-button-arrow')).toHaveCSS(
    'transform',
    'matrix(1, 0, 0, 1, 4, 0)',
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(card).toHaveCSS('transform', 'none');
  await expect(button).toHaveCSS('transform', 'none');
  await expect(card.locator('.catalog-button-arrow')).toHaveCSS(
    'transform',
    'none',
  );
  await page.mouse.move(0, 0);
  await button.focus();
  await expect(button).toBeFocused();
  await expect(button).toHaveCSS('outline-style', 'solid');
  await card.screenshot({
    path: info.outputPath('premium-course-card.png'),
    animations: 'disabled',
  });
  await button.click();
  await expect(page).toHaveURL(/\/courses\/javascript$/);
  await expect(page.locator('.course-lessons li')).toHaveCount(6);
});

test('language switching retains lesson inputs and the selected route', async ({
  page,
}) => {
  await page.goto('/courses/smm/introduction');
  await expect(page.locator('.academy-assignment textarea')).toHaveCount(3, {
    timeout: 15000,
  });
  // Guests cannot submit; the assistant draft remains editable and does not call OpenAI.
  await page
    .locator('#lesson-assistant textarea')
    .fill('Explain my content strategy');
  const url = page.url();
  for (const label of ['EN', 'RU', 'HY']) {
    await page
      .locator('header')
      .locator('button[lang=' + label.toLowerCase() + ']')
      .click();
    await expect(page.locator('#lesson-assistant textarea')).toHaveValue(
      'Explain my content strategy',
    );
    expect(page.url()).toBe(url);
  }
});
