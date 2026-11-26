import { expect, test } from '@playwright/test';

for (const locale of ['hy', 'en', 'ru']) {
  test(`${locale}: compact hero, removed demo and contiguous following section`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('.hero-copy > :first-child')).toHaveJSProperty(
        'tagName',
        'H1',
      );
      await expect(
        page.locator(
          '#hero-live-demo, .scene-caption, .laptop-scene button, .hero-demo-heading, .hero-trust-badges, .hero-editor-link, .interactive-hero-art, .hero-code-viewport',
        ),
      ).toHaveCount(0);
      await expect(page.locator('.topic-ribbon')).toHaveCount(0);
      await expect(
        page.locator('.cinematic-hero + .gradient-light > :first-child'),
      ).toHaveAttribute('id', 'journey');
      await expect(page.locator('#journey')).toBeAttached();
      await expect(page.locator('#journey .section-heading > h2')).toHaveCount(
        1,
      );
      await expect(
        page.locator(
          '#journey .section-heading .eyebrow, #journey .section-heading p',
        ),
      ).toHaveCount(0);
      await expect(page.locator('#journey .steps article')).toHaveCount(4);
      const layout = await page.evaluate(() => {
        const heading = document.querySelector('.hero-copy h1')!;
        const style = getComputedStyle(heading);
        const hero = document
          .querySelector('.cinematic-hero')!
          .getBoundingClientRect();
        const next = document
          .querySelector('#journey')!
          .getBoundingClientRect();
        return {
          font: parseFloat(style.fontSize),
          weight: style.fontWeight,
          line: parseFloat(style.lineHeight) / parseFloat(style.fontSize),
          gap: next.top - hero.bottom,
          overflow: document.documentElement.scrollWidth > innerWidth,
          headingOverflow: heading.scrollWidth > heading.clientWidth,
        };
      });
      expect(layout.overflow).toBe(false);
      expect(layout.headingOverflow).toBe(false);
      expect(layout.weight).toBe('800');
      expect(layout.line).toBeCloseTo(1.12, 1);
      expect(layout.gap).toBeGreaterThanOrEqual(-1);
      expect(layout.gap).toBeLessThanOrEqual(1);
      expect(layout.font).toBeLessThanOrEqual(width === 1440 ? 60 : 40);
      if (width === 1440) {
        expect(layout.font).toBeGreaterThanOrEqual(50);
        if (locale === 'hy') {
          const lines = await page
            .locator('.hero-copy h1')
            .evaluate(
              (el) =>
                el.getBoundingClientRect().height /
                parseFloat(getComputedStyle(el).lineHeight),
            );
          expect(lines).toBeLessThan(2.2);
        }
      }
      await page.screenshot({
        path: info.outputPath(`${locale}-${width}.png`),
        animations: 'disabled',
      });
    }
  });
}
