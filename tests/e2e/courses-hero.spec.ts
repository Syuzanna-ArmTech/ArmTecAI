import { test, expect } from '@playwright/test';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

for (const [locale, messages] of [
  ['hy', hy],
  ['en', en],
  ['ru', ru],
] as const) {
  test(`${locale}: course hero is full bleed, compact and retains course access`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const [width, height] of [
      [375, 800],
      [768, 1000],
      [1440, 1000],
      [1440, 600],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto('/courses');
      await page.evaluate(() => document.fonts.ready);
      const hero = page.locator('.courses-hero');
      await expect(hero.locator('h1')).toContainText(
        messages['CourseCatalog.002'],
      );
      await expect(hero.locator('h1 em')).toHaveText(
        messages['CourseCatalog.003'],
      );
      const headline = await hero.locator('h1').evaluate((heading) => {
        const phrase = heading.querySelector('em')!;
        const range = document.createRange();
        range.selectNodeContents(phrase);
        const style = getComputedStyle(heading);
        return {
          fontSize: parseFloat(style.fontSize),
          fontWeight: style.fontWeight,
          phraseLines: range.getClientRects().length,
          phraseRight: phrase.getBoundingClientRect().right,
          containerRight: heading.getBoundingClientRect().right,
          height: heading.getBoundingClientRect().height,
          lineHeight: parseFloat(style.lineHeight),
        };
      });
      expect(headline.fontWeight).toBe('800');
      if (width > 900) {
        expect(headline.fontSize).toBeGreaterThanOrEqual(48);
        expect(headline.fontSize).toBeLessThanOrEqual(58);
        expect(headline.phraseLines).toBe(1);
        expect(headline.phraseRight).toBeLessThanOrEqual(
          headline.containerRight,
        );
        expect(headline.height).toBeLessThanOrEqual(
          headline.lineHeight * 2 + 1,
        );
      }
      await expect(hero.locator('.catalog-note, .eyebrow')).toHaveCount(0);
      await expect(hero.locator('.course-ecosystem')).toBeVisible();
      await expect(hero.locator('.ecosystem-course')).toHaveCount(5);
      await expect(hero.locator('.ecosystem-hub')).toContainText('ArmTec');
      await expect(
        hero.locator(
          '.course-code-visual, .course-code-cube, .course-code-face',
        ),
      ).toHaveCount(0);
      for (const label of ['JavaScript', 'Node.js', 'React', 'SMM', 'Design'])
        await expect(
          hero
            .locator('.ecosystem-course-label')
            .getByText(label, { exact: true }),
        ).toBeVisible();
      await expect(hero.locator('.learning-breadcrumb, nav')).toHaveCount(0);
      const layout = await hero.evaluate((hero) => {
        const box = hero.getBoundingClientRect(),
          header = document.querySelector('header')!.getBoundingClientRect();
        const card = hero
            .querySelector('.course-ecosystem')!
            .getBoundingClientRect(),
          copy = hero
            .querySelector('.courses-hero-copy')!
            .getBoundingClientRect();
        const inner = hero
          .querySelector('.courses-hero-inner')!
          .getBoundingClientRect();
        return {
          left: box.left,
          right: box.right,
          top: box.top,
          height: box.height,
          headerBottom: header.bottom,
          radius: getComputedStyle(hero).borderRadius,
          background: getComputedStyle(hero).backgroundImage,
          innerWidth: inner.width,
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          cardBottom: card.bottom,
          heroBottom: box.bottom,
          cardLeft: card.left,
          copyRight: copy.right,
          cardTop: card.top,
          copyBottom: copy.bottom,
          cardCenter: card.top + card.height / 2,
          copyCenter: copy.top + copy.height / 2,
          heroCenter: box.top + box.height / 2,
          clippedObjects: Array.from(
            hero.querySelectorAll('.ecosystem-card'),
          ).filter((object) => {
            const rect = object.getBoundingClientRect();
            return (
              rect.top < box.top ||
              rect.bottom > box.bottom ||
              rect.left < box.left ||
              rect.right > box.right
            );
          }).length,
          followingTop: document
            .querySelector('.course-catalog-content')!
            .getBoundingClientRect().top,
        };
      });
      expect(layout.left).toBe(0);
      expect(layout.right).toBe(width);
      expect(layout.top).toBe(layout.headerBottom);
      expect(layout.cardBottom).toBeLessThanOrEqual(layout.heroBottom);
      expect(layout.clippedObjects).toBe(0);
      expect(layout.followingTop).toBe(layout.heroBottom);
      expect(layout.radius).toBe('0px');
      expect(layout.background).toContain('linear-gradient(115deg');
      expect(layout.innerWidth).toBeLessThanOrEqual(1440);
      expect(layout.overflow).toBe(false);
      if (width > 900)
        expect(layout.cardLeft).toBeGreaterThan(layout.copyRight);
      else expect(layout.cardTop).toBeGreaterThan(layout.copyBottom);
      if (width > 900) {
        expect(layout.height).toBeGreaterThanOrEqual(480);
        expect(layout.height).toBeLessThanOrEqual(520);
        expect(
          Math.abs(layout.cardCenter - layout.heroCenter),
        ).toBeLessThanOrEqual(1);
        expect(
          Math.abs(layout.copyCenter - layout.heroCenter),
        ).toBeLessThanOrEqual(1);
      } else {
        expect(layout.heroBottom - layout.cardBottom).toBeLessThanOrEqual(32);
      }
      await hero.screenshot({
        path: info.outputPath(`${locale}-${width}-${height}.png`),
        animations: 'disabled',
      });
    }
    await page.locator('.academy-legacy-link').click();
    await expect(page.locator('.course-lessons li')).toHaveCount(6);
    await page.locator('.course-lessons li a').first().click();
    await expect(page.locator('.lesson-question')).toHaveCount(4);
    await expect(page.locator('#lesson-assistant textarea')).toBeAttached();
    await page.goto('/learn/courses');
    await expect(page.locator('.courses-hero')).toBeVisible();
    await expect(page.locator('.academy-legacy-link')).toHaveAttribute(
      'href',
      '/learn/courses/javascript-himunqner',
    );
  });
}

test('course hero entrance and lighting respect reduced-motion preferences', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/courses');
  const hero = page.locator('.courses-hero');
  await expect(hero.locator('h1')).toHaveCSS('animation-name', 'courses-enter');
  await expect(hero.locator('.course-ecosystem')).toHaveAttribute(
    'data-motion',
    'running',
  );
  expect(
    await hero.evaluate((el) => getComputedStyle(el, '::before').animationName),
  ).toBe('courses-glow');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(hero.locator('h1')).toHaveCSS('animation-name', 'none');
  await expect(hero.locator('.course-ecosystem')).toHaveAttribute(
    'data-motion',
    'static',
  );
  await expect(hero.locator('.ecosystem-atom')).toHaveCSS(
    'animation-name',
    'none',
  );
  expect(
    await hero.evaluate((el) => getComputedStyle(el, '::before').animationName),
  ).toBe('none');
});
