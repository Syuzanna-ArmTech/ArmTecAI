import { test, expect } from '@playwright/test';

for (const locale of ['hy', 'en', 'ru']) {
  test(`${locale}: only requested showcases/FAQ are removed; remaining sections, links and lessons work`, async ({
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
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await expect(
        page.locator(
          '#ai-features, #topics, #faq, .hint-preview, .curriculum, .faq-section',
        ),
      ).toHaveCount(0);
      await expect(page.locator('#home h1')).toBeVisible();
      await expect(page.locator('#journey .steps article')).toHaveCount(4);
      await expect(page.locator('.analytics-preview')).toBeAttached();
      await expect(page.locator('.teacher-preview')).toBeAttached();
      await expect(page.locator('.teacher-note .eyebrow')).toHaveCount(0);
      await expect(
        page.locator('.teacher-note > :first-child'),
      ).toHaveJSProperty('tagName', 'H2');
      await expect(page.locator('.teacher-note > p')).toHaveCount(1);
      await expect(page.locator('.teacher-note > a')).toHaveAttribute(
        'href',
        '/features',
      );
      await expect(page.locator('.teacher-quote h3')).toHaveCount(1);
      await expect(page.locator('.teacher-quote p')).toHaveCount(1);
      await expect(page.locator('.finale')).toHaveCount(0);
      await expect(
        page.locator('.home-experience > :last-child .teacher-preview'),
      ).toHaveCount(1);
      await expect(
        page.locator('.hero-actions a[href="/register"]'),
      ).toBeVisible();
      const footerGap = await page
        .locator('footer')
        .evaluate(
          (footer) =>
            footer.getBoundingClientRect().top -
            document.querySelector('.teacher-preview')!.getBoundingClientRect()
              .bottom,
        );
      expect(Math.abs(footerGap)).toBeLessThanOrEqual(1);
      await expect(
        page.locator(
          'a[href="/faq"], a[href="/#faq"], a[href="/#topics"], a[href="/#ai-features"]',
        ),
      ).toHaveCount(0);
      const layout = await page.locator('.home-experience').evaluate((home) => {
        const children = [...home.children];
        return {
          count: children.length,
          gaps: children
            .slice(1)
            .map(
              (el, i) =>
                el.getBoundingClientRect().top -
                children[i].getBoundingClientRect().bottom,
            ),
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(layout.count).toBe(4);
      layout.gaps.forEach((gap) =>
        expect(Math.abs(gap)).toBeLessThanOrEqual(1),
      );
      expect(layout.overflow).toBe(false);
      const toggle = page.locator('button[aria-controls=navigation]');
      if (await toggle.isVisible()) await toggle.click();
      const nav = page.locator('#navigation');
      await expect(nav.locator('.nav-link')).toHaveCount(4);
      expect(
        await nav
          .locator('.nav-link')
          .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href')),
          ),
      ).toEqual(['/', '/courses', '/features', '/tests']);
      await expect(page.locator('.header-login')).toHaveAttribute(
        'href',
        '/login',
      );
      await expect(page.locator('.header-register').first()).toHaveAttribute(
        'href',
        '/register',
      );
      await expect(page.locator('.language-switcher button')).toHaveCount(3);
      if (await toggle.isVisible()) await page.keyboard.press('Escape');
      await page.screenshot({
        path: info.outputPath(`${locale}-${width}.png`),
        fullPage: true,
        animations: 'disabled',
      });
    }
    await page.locator('#navigation .nav-link[href="/courses"]').click();
    await expect(page).toHaveURL(/\/courses$/);
    await page.locator('.academy-legacy-link').click();
    await expect(page.locator('.course-lessons li')).toHaveCount(6);
    await page.locator('.course-lessons li a').first().click();
    await expect(page.locator('.lesson-question')).toHaveCount(4);
    await expect(page.locator('#lesson-assistant textarea')).toBeVisible();
    await expect(
      page.locator('#lesson-assistant .assistant-submit'),
    ).toBeAttached();
    await page.locator('#navigation .nav-link[href="/features"]').click();
    await expect(page).toHaveURL(/\/features$/);
    await expect(page.locator('main h1')).toBeVisible();
  });
}
