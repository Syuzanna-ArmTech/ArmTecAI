import { test, expect } from '@playwright/test';

for (const locale of ['hy', 'en', 'ru']) {
  test(`${locale}: header controls and links fit every breakpoint`, async ({
    page,
    context,
  }, info) => {
    test.setTimeout(90000);
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/courses');
    await page.evaluate(() => document.fonts.ready);
    const header = page.locator('.premium-header');
    for (const width of [320, 375, 768, 1024, 1201, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const toggle = header.locator('.menu-toggle');
      await expect(header.locator('.header-login')).toBeVisible();
      await expect(header.locator(`button[lang=${locale}]`)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      if (width <= 1200) await toggle.click();
      expect(
        await header
          .locator('.nav-link')
          .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href')),
          ),
      ).toEqual(['/', '/courses', '/features']);
      await expect(
        header.locator('a[href="/#journey"], a[href="/how-it-works"]'),
      ).toHaveCount(0);
      for (const link of await header.locator('.nav-link').all())
        await expect(link).toBeVisible();
      const geometry = await header.evaluate((el) => {
        const controls = el
          .querySelector('.header-controls')!
          .getBoundingClientRect();
        const links = [...el.querySelectorAll('.nav-link')].map((link) =>
          link.getBoundingClientRect(),
        );
        const menu = el.querySelector('.menu-toggle')!.getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          controlsRight: controls.right,
          menuLeft: menu.left,
          links: links.map((r) => ({
            left: r.left,
            right: r.right,
            top: r.top,
          })),
        };
      });
      expect(geometry.overflow).toBe(false);
      expect(geometry.controlsRight).toBeLessThanOrEqual(width);
      for (const link of geometry.links) {
        expect(link.left).toBeGreaterThanOrEqual(0);
        expect(link.right).toBeLessThanOrEqual(width);
      }
      if (width > 1200) {
        expect(new Set(geometry.links.map((r) => r.top)).size).toBe(1);
        const controls = await header.locator('.header-controls').boundingBox();
        expect(geometry.links.at(-1)!.right).toBeLessThan(controls!.x);
      } else {
        expect(geometry.menuLeft).toBeLessThanOrEqual(24);
        await page.keyboard.press('Escape');
        await expect(toggle).toBeFocused();
      }
      if (width === 320 || width === 1440)
        await header.screenshot({
          path: info.outputPath(`${locale}-${width}.png`),
        });
    }
    const initialUrl = page.url();
    for (const next of ['en', 'ru', 'hy']) {
      await header.locator(`button[lang=${next}]`).click();
      await expect(page.locator('html')).toHaveAttribute('lang', next);
      await expect(header.locator('.language-switcher')).toHaveAttribute(
        'data-locale',
        next,
      );
      await expect(page).toHaveURL(initialUrl);
    }
  });
}
