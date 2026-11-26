import { test, expect } from '@playwright/test';
test('real WebGL scene renders with compact hero and working calls to action', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(
    page.locator('.scene-caption, .laptop-scene button'),
  ).toHaveCount(0);
  const canvas = page.locator('.scene-canvas');
  await expect(canvas).toHaveAttribute('data-renderer', 'webgl2', {
    timeout: 30000,
  });
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Սովորի՛ր ստեղծելով',
  );
  await page.locator('.cinematic-grid').screenshot({
    path: info.outputPath('cinematic.png'),
    animations: 'disabled',
  });
  const before = await canvas.getAttribute('data-frame');
  const beforePhase = await canvas.getAttribute('data-phase');
  await page.waitForTimeout(700);
  if (info.project.name === 'mobile') {
    await expect(canvas).toHaveAttribute('data-motion', 'static');
    expect(await canvas.getAttribute('data-phase')).toBe(beforePhase);
  } else {
    await expect
      .poll(async () => Number(await canvas.getAttribute('data-frame')), {
        timeout: 10000,
      })
      .toBeGreaterThan(Number(before));
    await expect(canvas).toHaveAttribute('data-motion', 'running');
  }
  await expect(
    page.locator('#hero-live-demo, .hero-trust-badges, .hero-editor-link'),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
  await expect(
    page.getByRole('link', { name: /Սկսել ուսուցումը/ }),
  ).toHaveAttribute('href', '/register');
  await expect(
    page
      .locator('.hero-actions')
      .getByRole('link', { name: /Ինչպես է աշխատում/ }),
  ).toHaveAttribute('href', '/how-it-works');
});
test('WebGL unavailable keeps accessible laptop fallback and navigation', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type === 'webgl2') return null;
      return original.apply(this, [type, ...args] as never);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.locator('.hero-3d-fallback svg')).toBeVisible();
  await expect(page.locator('.hero-actions a')).toHaveCount(2);
  await expect(page.locator('.scene-canvas')).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('scene sleeps off-screen, survives resizing, and handles context loss', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const canvas = page.locator('.scene-canvas');
  await expect(canvas).toHaveAttribute('data-renderer', 'webgl2');
  await page.waitForTimeout(600);
  await page.locator('footer').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const before = await canvas.getAttribute('data-phase');
  await page.waitForTimeout(450);
  expect(await canvas.getAttribute('data-phase')).toBe(before);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(canvas).toHaveAttribute('data-motion', 'running');
  for (const width of [375, 768, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.waitForTimeout(100);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await canvas.evaluate((element) =>
    (element as HTMLCanvasElement)
      .getContext('webgl2')
      ?.getExtension('WEBGL_lose_context')
      ?.loseContext(),
  );
  await expect(page.locator('.hero-3d-fallback svg')).toBeVisible();
  await expect(canvas).toHaveCount(0);
});
