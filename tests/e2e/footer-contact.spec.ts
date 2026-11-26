import { test, expect } from '@playwright/test';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

for (const [locale, messages] of [
  ['hy', hy],
  ['en', en],
  ['ru', ru],
] as const) {
  test(`${locale}: responsive footer preserves links and exposes correct localized contacts`, async ({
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
      const footer = page.locator('footer');
      await footer.scrollIntoViewIfNeeded();
      await expect(footer.locator('#footer-contact-title')).toHaveText(
        messages['Footer.contactTitle'],
      );
      await expect(footer.locator('.footer-brand .brand')).toHaveText(
        'ArmTec AI Learning',
      );
      await expect(footer.locator('.footer-brand p')).toHaveText(
        messages['Header.008'],
      );
      await expect(footer.locator('.footer-note')).toHaveText(
        messages['Header.014'],
      );
      await expect(footer.locator('a[href="tel:+37477135349"]')).toContainText(
        '077135349',
      );
      await expect(
        footer.locator('a[href="mailto:armteq2025@gmail.com"]'),
      ).toContainText('armteq2025@gmail.com');
      await expect(footer.locator('.footer-contact-label')).toHaveText([
        messages['Footer.phone'],
        messages['Footer.email'],
        messages['Footer.addressLabel'],
      ]);
      const map = footer.locator('.footer-contact-row').last();
      await expect(map).toContainText(messages['Footer.address']);
      await expect(map).toHaveAttribute('target', '_blank');
      await expect(map).toHaveAttribute('rel', 'noopener noreferrer');
      const url = new URL((await map.getAttribute('href'))!);
      expect(url.origin + url.pathname).toBe(
        'https://www.google.com/maps/search/',
      );
      expect(url.searchParams.get('api')).toBe('1');
      expect(url.searchParams.get('query')).toBe(
        '4 Yerevanyan Street, Ashtarak, Armenia',
      );
      await expect(
        footer.locator('.footer-contact-row svg[aria-hidden=true]'),
      ).toHaveCount(3);
      expect(
        await footer
          .locator('.footer-navigation a')
          .evaluateAll((links) =>
            links.map((link) => link.getAttribute('href')),
          ),
      ).toEqual(['/contact', '/privacy', '/terms']);
      const layout = await footer.evaluate((footer) => ({
        columns: getComputedStyle(
          footer.querySelector('.footer-grid')!,
        ).gridTemplateColumns.split(' ').length,
        gradient: getComputedStyle(footer).backgroundImage,
        overflow: document.documentElement.scrollWidth > innerWidth,
        rows: [...footer.querySelectorAll('.footer-contact-row')].map(
          (row) => ({
            height: row.getBoundingClientRect().height,
            overflow: row.scrollWidth > row.clientWidth,
          }),
        ),
        brand: footer.querySelector('.footer-brand')!.getBoundingClientRect()
          .left,
        navigation: footer
          .querySelector('.footer-navigation')!
          .getBoundingClientRect().left,
        contact: footer
          .querySelector('.footer-contact')!
          .getBoundingClientRect().left,
      }));
      expect(layout.columns).toBe(width > 1024 ? 3 : width > 639 ? 2 : 1);
      expect(layout.gradient).toContain('linear-gradient');
      expect(layout.overflow).toBe(false);
      layout.rows.forEach((row) => {
        expect(row.height).toBeGreaterThanOrEqual(44);
        expect(row.overflow).toBe(false);
      });
      if (width === 1440) {
        expect(layout.brand).toBeLessThan(layout.navigation);
        expect(layout.navigation).toBeLessThan(layout.contact);
      }
      await footer.screenshot({
        path: info.outputPath(`${locale}-${width}.png`),
        animations: 'disabled',
      });
    }
    for (const path of ['/privacy', '/terms', '/contact']) {
      await page.locator(`footer .footer-navigation a[href="${path}"]`).click();
      await expect(page).toHaveURL(new RegExp(path + '$'), { timeout: 15000 });
      await expect(page.locator('main h1')).toBeVisible();
      await expect(
        page.locator('footer a[href="tel:+37477135349"]'),
      ).toBeAttached();
    }
  });
}

test('footer language switch updates address and labels while contact destinations remain stable', async ({
  page,
}) => {
  await page.goto('/');
  for (const [locale, messages] of [
    ['en', en],
    ['ru', ru],
    ['hy', hy],
  ] as const) {
    await page.locator(`.language-switcher button[lang=${locale}]`).click();
    const footer = page.locator('footer');
    await expect(footer.locator('#footer-contact-title')).toHaveText(
      messages['Footer.contactTitle'],
    );
    await expect(footer.locator('.footer-contact-row').last()).toContainText(
      messages['Footer.address'],
    );
    await expect(footer.locator('a[href="tel:+37477135349"]')).toContainText(
      '077135349',
    );
    await expect(
      footer.locator('a[href="mailto:armteq2025@gmail.com"]'),
    ).toContainText('armteq2025@gmail.com');
  }
});
