import { test, expect } from '@playwright/test';
for (const width of [375, 768, 1440, 1920]) {
  test(`shared gradient and top navigation at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: width === 375 ? 667 : 1000 });
    for (const path of [
      '/',
      '/courses',
      '/courses/javascript-himunqner/variables',
      '/login',
      '/features',
      '/reset-password',
    ]) {
      await page.goto(path + '?layoutWidth=' + width);
      const header = page.locator('.premium-header');
      await expect(header).toBeVisible();
      await expect(page.locator('body>.notice')).toHaveCount(0);
      await expect(
        page.getByText('Տեղային նախադիտում․', { exact: false }),
      ).toHaveCount(0);
      const before = await header.boundingBox();
      expect(before?.y).toBe(0);
      await page.evaluate(() => document.fonts.ready);
      const metrics = await page.evaluate(() => {
        const header = document.querySelector<HTMLElement>('.premium-header')!,
          main = document.querySelector<HTMLElement>('main')!;
        const body = getComputedStyle(document.body),
          head = getComputedStyle(header);
        return {
          headerTop: header.getBoundingClientRect().top,
          headerBottom: header.getBoundingClientRect().bottom,
          mainTop: main.getBoundingClientRect().top,
          bodyGradient: body.backgroundImage,
          headerGradient: head.backgroundImage,
          bodyAttachment: body.backgroundAttachment,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(metrics.headerTop).toBe(0);
      expect(metrics.mainTop).toBe(metrics.headerBottom);
      expect(metrics.headerGradient).toBe(
        'linear-gradient(110deg, rgb(255, 255, 255) 0%, rgb(247, 249, 255) 55%, rgb(234, 241, 255) 100%)',
      );
      expect(metrics.bodyGradient).toContain('linear-gradient');
      expect(metrics.bodyAttachment).toBe('fixed');
      expect(metrics.overflow).toBe(false);
      expect((await header.boundingBox())?.height).toBe(before?.height);
      const toggle = header.getByRole('button', { name: 'Բացել ընտրացանկը' });
      if (width <= 1200) await toggle.click();
      expect(await header.locator('.nav-link').allTextContents()).toEqual([
        'Գլխավոր',
        'Թեմաներ',
        'AI հնարավորություններ',
      ]);
      await expect(
        header.getByRole('link', { name: 'Մուտք', exact: true }),
      ).toHaveAttribute('href', '/login');
      if (width > 1200) {
        const box = await header
          .getByRole('link', { name: 'Մուտք', exact: true })
          .boundingBox();
        const switcher = await header
          .locator('.language-switcher')
          .boundingBox();
        expect(switcher!.x + switcher!.width).toBeGreaterThan(
          (width + Math.min(width, 1440)) / 2 - 60,
        );
        expect(box!.x + box!.width).toBeLessThanOrEqual(switcher!.x);
      } else {
        await page.keyboard.press('Escape');
        await expect(toggle).toBeFocused();
      }
      if (path === '/') {
        expect(
          await page
            .locator('.hero-section')
            .evaluate((el) => getComputedStyle(el).backgroundImage),
        ).not.toBe(metrics.bodyGradient);
        for (const light of await page.locator('.gradient-light').all())
          await expect(light).toHaveCSS('background-image', 'none');
        await page.screenshot({ path: info.outputPath(`home-${width}.png`) });
      }
      if (path === '/courses')
        await expect(page.locator('.learning-main')).toHaveCSS(
          'background-image',
          'none',
        );
      if (path === '/login')
        await expect(page.locator('.auth-layout')).toHaveCSS(
          'background-image',
          'none',
        );
      if (path === '/reset-password')
        await expect(page.locator('.auth-card [role=alert]')).toBeVisible();
    }
  });
}
