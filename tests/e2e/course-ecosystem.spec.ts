import { test, expect } from '@playwright/test';

test('actual catalog mounts five independently moving 3D course objects and working links', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/courses');
  const scene = page.locator('.course-ecosystem');
  const objects = scene.locator('.ecosystem-course');
  await expect(scene).toHaveAttribute('data-motion', 'running');
  await expect(objects).toHaveCount(5);
  await expect(
    page.locator('.course-code-cube, .course-code-visual, .course-code-face'),
  ).toHaveCount(0);
  await expect(scene.locator('.ecosystem-hub')).toContainText('ArmTec');
  const snapshot = () =>
    objects.evaluateAll((elements) =>
      elements.map((element) => ({
        matrix: getComputedStyle(element).transform,
        depth: Number((element as HTMLElement).dataset.depth),
      })),
    );
  const before = await snapshot();
  expect(before.some((item) => item.depth < 0)).toBe(true);
  expect(before.some((item) => item.depth > 0)).toBe(true);
  expect(before.every((item) => item.matrix.startsWith('matrix3d('))).toBe(
    true,
  );
  await expect
    .poll(async () => {
      const after = await snapshot();
      return after.filter((item, i) => item.matrix !== before[i].matrix).length;
    })
    .toBe(5);
  for (const slug of [
    'javascript',
    'nodejs',
    'reactjs',
    'smm',
    'graphic-design',
  ]) {
    const link = scene.locator(`[data-course="${slug}"] a`);
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', '/courses/' + slug);
  }
  const world = scene.locator('.ecosystem-world');
  const oldWorld = await world.evaluate((el) => getComputedStyle(el).transform);
  const bounds = (await scene.boundingBox())!;
  await page.mouse.move(
    bounds.x + bounds.width * 0.85,
    bounds.y + bounds.height * 0.2,
  );
  await expect
    .poll(() => world.evaluate((el) => getComputedStyle(el).transform))
    .not.toBe(oldWorld);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(scene).toHaveAttribute('data-motion', 'static');
  const link = scene.locator('[data-course="nodejs"] a');
  await link.hover();
  await expect(link).toHaveCSS('filter', 'brightness(1.16)');
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator('.courses-hero')
    .screenshot({
      path: info.outputPath('five-course-hero.png'),
      animations: 'disabled',
    });
  await link.click();
  await expect(page).toHaveURL(/\/courses\/nodejs$/);
  await expect(page.locator('.course-detail-header h1')).toBeVisible();
  expect(errors).toEqual([]);
});

test('reduced-motion fallback keeps every identity visible without overflow at all sizes and aliases', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const route of ['/courses', '/learn/courses']) {
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(route);
      const scene = page.locator('.course-ecosystem');
      await expect(scene).toHaveAttribute('data-ready', 'true');
      await expect(scene).toHaveAttribute('data-motion', 'static');
      await expect(scene.locator('a')).toHaveCount(5);
      const before = await scene
        .locator('.ecosystem-course')
        .evaluateAll((elements) =>
          elements.map((el) => getComputedStyle(el).transform),
        );
      await page.waitForTimeout(200);
      expect(
        await scene
          .locator('.ecosystem-course')
          .evaluateAll((elements) =>
            elements.map((el) => getComputedStyle(el).transform),
          ),
      ).toEqual(before);
      for (const link of await scene.locator('a').all()) {
        await expect(link).toBeVisible();
        const box = (await link.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        // Check real hit targets, not merely DOM visibility behind the hub.
        await link.click({ trial: true });
        await expect(link).toHaveAttribute(
          'href',
          new RegExp('^' + route + '/'),
        );
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
      await page
        .locator('.courses-hero')
        .screenshot({
          path: info.outputPath(`${route.replaceAll('/', '-')}-${width}.png`),
          animations: 'disabled',
        });
    }
  }
});
