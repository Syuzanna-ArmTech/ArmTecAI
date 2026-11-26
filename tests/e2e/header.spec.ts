import { test, expect } from '@playwright/test';
const labels = ['Գլխավոր', 'Թեմաներ', 'AI հնարավորություններ'];
async function openNavigation(page: any) {
  const toggle = page.getByRole('button', { name: 'Բացել ընտրացանկը' });
  if (await toggle.isVisible()) await toggle.click();
  return page.getByRole('navigation', { name: 'Հիմնական', exact: true });
}
test('premium header has exact order, no brand and responsive geometry', async ({
  page,
}, info) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const header = page.locator('.premium-header');
  await expect(header.locator('.brand')).toHaveCount(0);
  const nav = await openNavigation(page);
  expect(await nav.locator('.nav-link').allTextContents()).toEqual(labels);
  await expect(
    header.getByRole('link', { name: 'Մուտք', exact: true }),
  ).toHaveAttribute('href', '/login');
  const bounds = await header.boundingBox();
  expect(bounds?.height).toBeGreaterThanOrEqual(82);
  expect(bounds?.height).toBeLessThanOrEqual(83);
  if ((page.viewportSize()?.width ?? 0) > 1200) {
    const boxes = await nav
      .locator('.nav-link')
      .evaluateAll((elements) =>
        elements.map((el) => el.getBoundingClientRect().top),
      );
    expect(new Set(boxes).size).toBe(1);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await header.screenshot({ path: info.outputPath('header.png') });
});
test('remaining page links retain active navigation and the journey section is preserved', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#journey .steps article')).toHaveCount(4);
  await page.locator('#journey').scrollIntoViewIfNeeded();
  let nav = await openNavigation(page);
  await expect(
    nav.locator('a[href="/#journey"], a[href="/how-it-works"]'),
  ).toHaveCount(0);
  await expect(page.locator('#navigation .is-active')).toHaveText(labels[0]);
  expect(
    await page
      .locator('.premium-header')
      .evaluate((el) => el.getBoundingClientRect().top),
  ).toBe(0);
  for (const [label, path] of [
    [labels[1], '/courses'],
    [labels[2], '/features'],
    [labels[0], '/'],
  ]) {
    nav = await openNavigation(page);
    await nav.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(path + '$'));
    nav = await openNavigation(page);
    await expect(nav.locator('[aria-current=page]')).toHaveText(label);
    await expect(page.locator('main h1')).toBeVisible();
  }
});
test('route active state and unchanged login destination', async ({ page }) => {
  await page.goto('/courses/javascript-himunqner');
  let nav = await openNavigation(page);
  await expect(nav.locator('[aria-current=page]')).toHaveText('Թեմաներ');
  await page.locator('.header-login').click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('main h1')).toBeVisible();
  nav = await openNavigation(page);
  await nav.getByRole('link', { name: labels[2], exact: true }).click();
  await expect(page).toHaveURL(/\/features$/);
  await expect(page.locator('#navigation .is-active')).toHaveText(labels[2]);
});
test('tablet and narrow mobile navigation never overflow', async ({ page }) => {
  test.setTimeout(90000);
  for (const width of [1440, 1101, 1024, 901, 768, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const nav = await openNavigation(page);
    await expect(
      nav.getByRole('link', { name: 'AI հնարավորություններ' }),
    ).toBeVisible();
    if (width <= 1200) {
      await nav.getByRole('link', { name: 'Թեմաներ', exact: true }).focus();
      await page.keyboard.press('Escape');
      await expect(nav).toBeHidden();
      await expect(
        page.getByRole('button', { name: 'Բացել ընտրացանկը' }),
      ).toBeFocused();
    }
  }
});
