import { test, expect } from '@playwright/test';
import hy from '../../apps/web/messages/hy.json' with { type: 'json' };
import en from '../../apps/web/messages/en.json' with { type: 'json' };
import ru from '../../apps/web/messages/ru.json' with { type: 'json' };

for (const [locale, messages] of [
  ['hy', hy],
  ['en', en],
  ['ru', ru],
] as const) {
  test(`${locale}: features robot, real workflow and existing content fit every viewport`, async ({
    page,
    context,
  }, info) => {
    const errors: string[] = [],
      calls: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().includes('/api/ai/'))
        calls.push(request.url());
    });
    await context.addCookies([
      { name: 'armtec_locale', value: locale, url: 'http://localhost:3000' },
    ]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto('/features');
      const hero = page.locator('.features-hero'),
        canvas = page.locator('.feature-robot-canvas');
      await expect(hero.locator('h1')).toHaveText(
        messages['Features.headlineStart'] +
          ' ' +
          messages['Features.headlineAccent'],
      );
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(canvas).toHaveAttribute('data-renderer', 'webgl2', {
        timeout: 20000,
      });
      await expect(canvas).toHaveAttribute('data-motion', 'static');
      await expect(canvas).toHaveAttribute(
        'aria-label',
        messages['Features.robotLabel'],
      );
      await expect(page.locator('.feature-workflow-list > li')).toHaveCount(6);
      const workflow = page.locator('.feature-workflow-list');
      const layout = await workflow.evaluate((el) => {
        const cards = Array.from(el.children);
        return {
          columns: getComputedStyle(el).gridTemplateColumns.split(' ').length,
          heights: cards.map((card) => card.getBoundingClientRect().height),
          radius: getComputedStyle(cards[0]).borderRadius,
          padding: getComputedStyle(cards[0]).paddingTop,
          gap: getComputedStyle(el).columnGap,
          widths: cards.map((card) => card.getBoundingClientRect().width),
          sectionMaxWidth: getComputedStyle(el.closest('section')!).maxWidth,
        };
      });
      expect(layout.columns).toBe(width <= 640 ? 1 : 2);
      expect(layout.radius).toBe('26px');
      expect(layout.sectionMaxWidth).toBe('1360px');
      expect(layout.gap).toBe(width <= 640 ? '20px' : '26px');
      expect(layout.padding).toBe(
        width > 900 ? '40px' : width > 520 ? '28px' : '24px',
      );
      if (width > 640)
        for (let index = 0; index < 6; index += 2) {
          expect(layout.heights[index]).toBe(layout.heights[index + 1]);
          expect(layout.widths[index]).toBe(layout.widths[index + 1]);
        }
      await expect(workflow.locator('a')).toHaveAttribute('href', '/courses');
      await workflow.screenshot({
        path: info.outputPath(`${locale}-workflow-${width}.png`),
        animations: 'disabled',
      });
      const illustrations = workflow.locator('.feature-workflow-visual img');
      await expect(illustrations).toHaveCount(4);
      for (let index = 0; index < 4; index++) {
        const illustration = illustrations.nth(index);
        await expect(illustration).toHaveAttribute(
          'alt',
          messages[`Features.step${index + 1}ImageAlt`],
        );
        await expect(illustration).toHaveAttribute('loading', 'lazy');
        await expect
          .poll(() =>
            illustration.evaluate((img: HTMLImageElement) => img.naturalWidth),
          )
          .toBe(600);
      }
      const visuals = await illustrations.evaluateAll((images) =>
        images.map((image) => {
          const img = image as HTMLImageElement;
          const imageBox = img.getBoundingClientRect();
          const card = img.closest('li')!;
          const heading = card.querySelector('h3')!.getBoundingClientRect();
          const cardBox = card.getBoundingClientRect();
          return {
            source: img.getAttribute('src'),
            noOverlap: imageBox.bottom <= heading.top,
            contained:
              imageBox.left >= cardBox.left && imageBox.right <= cardBox.right,
            animation: getComputedStyle(img).animationName,
          };
        }),
      );
      expect(new Set(visuals.map((visual) => visual.source)).size).toBe(4);
      expect(
        visuals.every((visual) => visual.noOverlap && visual.contained),
      ).toBe(true);
      expect(visuals.every((visual) => visual.animation === 'none')).toBe(true);
      await page.evaluate(() =>
        window.scrollTo({ top: 0, behavior: 'instant' }),
      );
      await expect(page.locator('.feature-capabilities > div')).toHaveCount(6);
      const information = page.locator('.features-information');
      const details = await information.evaluate((el) => {
        const grids = [...el.querySelectorAll('.feature-capabilities')];
        const example = el.querySelector('.feature-example')!;
        const copy = example
          .querySelector('.feature-example-copy')!
          .getBoundingClientRect();
        const demo = example
          .querySelector('.feature-example-demo')!
          .getBoundingClientRect();
        return {
          maxWidth: getComputedStyle(el).maxWidth,
          columns: grids.map(
            (grid) =>
              getComputedStyle(grid).gridTemplateColumns.split(' ').length,
          ),
          cards: grids.flatMap((grid) =>
            [...grid.children].map((card) => ({
              height: card.getBoundingClientRect().height,
              radius: getComputedStyle(card).borderRadius,
            })),
          ),
          headingColors: [...el.querySelectorAll('h2, dt')].map(
            (node) => getComputedStyle(node).color,
          ),
          bodyColors: [
            ...el.querySelectorAll(
              'dd, p:not(.feature-demo-label), blockquote',
            ),
          ].map((node) => getComputedStyle(node).color),
          copyRight: copy.right,
          copyBottom: copy.bottom,
          demoLeft: demo.left,
          demoTop: demo.top,
        };
      });
      expect(details.maxWidth).toBe('1360px');
      const columns = width > 1100 ? 3 : width > 640 ? 2 : 1;
      expect(details.columns).toEqual([columns, columns]);
      expect(details.cards.every((card) => card.radius === '24px')).toBe(true);
      if (columns === 3) {
        expect(details.cards[0].height).toBe(details.cards[1].height);
        expect(details.cards[1].height).toBe(details.cards[2].height);
        expect(details.cards[3].height).toBe(details.cards[4].height);
        expect(details.cards[4].height).toBe(details.cards[5].height);
      }
      expect(
        details.headingColors.every((color) => color === 'rgb(22, 69, 160)'),
      ).toBe(true);
      expect(
        details.bodyColors.every((color) => color === 'rgb(17, 17, 17)'),
      ).toBe(true);
      if (width > 1100)
        expect(details.demoLeft).toBeGreaterThan(details.copyRight);
      else expect(details.demoTop).toBeGreaterThan(details.copyBottom);
      expect(await page.locator('.feature-example').innerText()).not.toMatch(
        /\b(undefined|null)\b/,
      );
      await expect(page.locator('.features-service-note')).toHaveCount(0);
      await expect(page.locator('.feature-example-code-label')).toHaveCount(2);
      await expect(page.locator('.features-information h2')).toHaveCount(3);
      for (const key of [
        'Features.supportTitle',
        'Features.progressTitle',
        'Features.exampleTitle',
      ])
        await expect(
          page
            .locator('main')
            .getByRole('heading', { name: messages[key], exact: true }),
        ).toBeVisible();
      await expect(hero.locator('a.button')).toHaveAttribute(
        'href',
        '/register',
      );
      await expect(page.locator('.feature-demo-label')).toHaveText(
        messages['Features.demoLabel'],
      );
      const boxes = await hero.evaluate((el) => {
        const hero = el.getBoundingClientRect(),
          header = document.querySelector('header')!.getBoundingClientRect();
        const scene = el
            .querySelector('.feature-robot-scene')!
            .getBoundingClientRect(),
          copy = el
            .querySelector('.features-hero-copy')!
            .getBoundingClientRect();
        return {
          left: hero.left,
          right: hero.right,
          top: hero.top,
          headerBottom: header.bottom,
          sceneLeft: scene.left,
          sceneRight: scene.right,
          sceneBottom: scene.bottom,
          heroBottom: hero.bottom,
          sceneTop: scene.top,
          copyRight: copy.right,
          copyBottom: copy.bottom,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(boxes.left).toBe(0);
      expect(boxes.right).toBe(width);
      expect(boxes.top).toBe(boxes.headerBottom);
      expect(boxes.sceneLeft).toBeGreaterThanOrEqual(0);
      expect(boxes.sceneRight).toBeLessThanOrEqual(width);
      expect(boxes.sceneBottom).toBeLessThanOrEqual(boxes.heroBottom);
      expect(boxes.overflow).toBe(false);
      if (width > 900) expect(boxes.sceneLeft).toBeGreaterThan(boxes.copyRight);
      else expect(boxes.sceneTop).toBeGreaterThan(boxes.copyBottom);
      if (locale !== 'hy') {
        const text = await page.locator('main').innerText();
        expect(/[\u0530-\u058f]/.test(text)).toBe(false);
      }
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.features-information').screenshot({
        path: info.outputPath(`${locale}-information-${width}.png`),
        animations: 'disabled',
      });
      await page.evaluate(() =>
        window.scrollTo({ top: 0, behavior: 'instant' }),
      );
      await hero.screenshot({
        path: info.outputPath(`${locale}-hero-${width}.png`),
        animations: 'disabled',
      });
    }
    await page.locator('.features-discover').click();
    await expect(page).toHaveURL(/#ai-workflow$/);
    expect(
      await page
        .locator('#ai-workflow')
        .evaluate((el) => el.getBoundingClientRect().top),
    ).toBeGreaterThanOrEqual(80);
    await page
      .locator('.feature-example')
      .screenshot({ path: info.outputPath(`${locale}-example.png`) });
    await page.locator('.feature-example a').click();
    await expect(page).toHaveURL(/\/courses\/javascript\/arrays$/, {
      timeout: 15000,
    });
    await expect(page.locator('.lesson-header h1')).toBeVisible({
      timeout: 15000,
    });
    expect(calls).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('real WebGL robot floats, turns, blinks, waves, follows the pointer and sleeps offscreen', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/features');
  const canvas = page.locator('.feature-robot-canvas');
  await expect(canvas).toHaveAttribute('data-renderer', 'webgl2', {
    timeout: 20000,
  });
  const before = {
    frame: Number(await canvas.getAttribute('data-frame')),
    phase: await canvas.getAttribute('data-phase'),
    head: await canvas.getAttribute('data-head'),
    wave: await canvas.getAttribute('data-wave'),
  };
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-frame')))
    .toBeGreaterThan(before.frame + 3);
  await expect
    .poll(() => canvas.getAttribute('data-wave'))
    .not.toBe(before.wave);
  await expect
    .poll(async () => Number(await canvas.getAttribute('data-blink')), {
      timeout: 12000,
      intervals: [50],
    })
    .toBeLessThan(0.5);
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.35);
  await expect
    .poll(() => canvas.getAttribute('data-head'))
    .not.toBe(before.head);
  await page.mouse.move(0, 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(canvas).toHaveAttribute('data-motion', 'static');
  const phase = await canvas.getAttribute('data-phase');
  await page.waitForTimeout(200);
  expect(await canvas.getAttribute('data-phase')).toBe(phase);
  await page.locator('.features-hero').screenshot({
    path: info.outputPath('robot-studio.png'),
    animations: 'disabled',
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('.feature-example').scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute('data-motion', 'paused');
  const sleeping = await canvas.getAttribute('data-frame');
  await page.waitForTimeout(200);
  expect(await canvas.getAttribute('data-frame')).toBe(sleeping);
  await page.locator('.features-hero').scrollIntoViewIfNeeded();
  await expect.poll(() => canvas.getAttribute('data-frame')).not.toBe(sleeping);
  await canvas.evaluate((el) =>
    el.dispatchEvent(new Event('webglcontextlost', { cancelable: true })),
  );
  await expect(page.locator('.feature-robot-scene')).toHaveAttribute(
    'data-state',
    'fallback',
  );
  await expect(page.locator('.feature-robot-fallback')).toBeVisible();
});

test('WebGL unavailable keeps a lightweight accessible robot and functional calls to action', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type === 'webgl2' || type === 'webgl') return null;
      return original.apply(this, [type, ...args] as never);
    } as typeof original;
  });
  await page.goto('/features');
  await expect(page.locator('.feature-robot-scene')).toHaveAttribute(
    'data-state',
    'fallback',
  );
  await expect(page.locator('.feature-robot-fallback')).toBeVisible();
  await expect(page.locator('.feature-robot-canvas')).toHaveCount(0);
  await expect(page.locator('.feature-robot-scene [role=img]')).toHaveAttribute(
    'aria-label',
    hy['Features.robotLabel'],
  );
  await page
    .locator('.feature-robot-scene')
    .screenshot({ path: info.outputPath('robot-fallback.png') });
  await page.locator('.features-hero a.button').click();
  await expect(page).toHaveURL(/\/register$/, { timeout: 15000 });
  await expect(page.locator('form .auth-submit')).toBeVisible({
    timeout: 15000,
  });
});
