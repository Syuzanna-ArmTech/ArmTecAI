import { test, expect } from '@playwright/test';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

for (const [locale, messages] of [
  ['hy', hy],
  ['en', en],
  ['ru', ru],
] as const) {
  test(`${locale}: premium four steps preserve content and fit responsive layouts`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [375, 768, 1200, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const section = page.locator('#journey'),
        heading = section.locator('h2'),
        cards = section.locator('.steps article');
      await expect(heading.locator('br')).toHaveCount(0);
      await expect(heading).toHaveText(
        messages['Home.006'] + ' ' + messages['Home.007'],
      );
      await expect(cards).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        await expect(cards.nth(i).locator('h3')).toHaveText(
          messages['Home.' + String(9 + i * 2).padStart(3, '0')],
        );
        await expect(cards.nth(i).locator('p')).toHaveText(
          messages['Home.' + String(10 + i * 2).padStart(3, '0')],
        );
        await expect(cards.nth(i).locator('.step-number')).toHaveText(
          '0' + (i + 1),
        );
      }
      const layout = await section.evaluate((section) => {
        const h = section.querySelector('h2')!,
          hs = getComputedStyle(h);
        const cards = [...section.querySelectorAll('article')];
        return {
          columns: getComputedStyle(
            section.querySelector('.steps')!,
          ).gridTemplateColumns.split(' ').length,
          headingLines:
            h.getBoundingClientRect().height / parseFloat(hs.lineHeight),
          headingFont: parseFloat(hs.fontSize),
          weight: hs.fontWeight,
          overflow: document.documentElement.scrollWidth > innerWidth,
          cards: cards.map((card) => ({
            height: card.getBoundingClientRect().height,
            gradient: getComputedStyle(card).backgroundImage,
            radius: getComputedStyle(card).borderRadius,
            title: parseFloat(
              getComputedStyle(card.querySelector('h3')!).fontSize,
            ),
            description: parseFloat(
              getComputedStyle(card.querySelector('p')!).fontSize,
            ),
            number: parseFloat(
              getComputedStyle(card.querySelector('.step-number')!).fontSize,
            ),
            overflow: card.scrollWidth > card.clientWidth,
          })),
        };
      });
      expect(layout.columns).toBe(width >= 1200 ? 4 : width >= 640 ? 2 : 1);
      expect(layout.overflow).toBe(false);
      expect(layout.weight).toBe('800');
      if (width >= 1200) {
        expect(layout.headingLines).toBeLessThan(1.1);
        expect(layout.headingFont).toBeGreaterThanOrEqual(42);
        expect(layout.headingFont).toBeLessThanOrEqual(48);
        expect(
          Math.max(...layout.cards.map((c) => c.height)) -
            Math.min(...layout.cards.map((c) => c.height)),
        ).toBeLessThan(1);
      }
      for (const card of layout.cards) {
        expect(card.height).toBeGreaterThanOrEqual(250);
        expect(card.gradient).toContain('linear-gradient');
        expect(card.radius).toBe('24px');
        expect(card.title).toBeGreaterThanOrEqual(21);
        expect(card.description).toBeGreaterThanOrEqual(16);
        expect(card.number).toBe(21);
        expect(card.overflow).toBe(false);
      }
      await section.screenshot({
        path: info.outputPath(`${locale}-${width}.png`),
        animations: 'disabled',
      });
    }
  });
}

test('card hover elevates subtly and reduced motion disables movement', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const card = page.locator('#journey .steps article').first();
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveAttribute('data-revealed', 'true');
  await card.hover();
  await expect
    .poll(() =>
      card.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42),
    )
    .toBe(-6);
  await expect
    .poll(() =>
      card
        .locator('.step-number')
        .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42),
    )
    .toBe(-2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() => card.evaluate((el) => getComputedStyle(el).transform))
    .toBe('none');
  await expect
    .poll(() => card.evaluate((el) => getComputedStyle(el).transitionDuration))
    .toBe('0s');
});
