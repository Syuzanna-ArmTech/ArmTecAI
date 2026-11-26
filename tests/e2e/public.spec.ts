import { test, expect } from '@playwright/test';
test('Armenian home, working navigation and mobile width', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Սովորի՛ր ստեղծելով',
  );
  await expect(page.locator('html')).toHaveAttribute('lang', 'hy');
  await expect(
    page.locator('#hero-live-demo, .hero-code-viewport'),
  ).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole('link', { name: /Սկսել ուսուցումը/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/register$/, { timeout: 15000 });
  await expect(
    page.getByRole('heading', { name: 'Ստեղծել հաշիվ' }),
  ).toBeVisible({ timeout: 15000 });
});

test('navigation works with keyboard and mobile menu closes', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Հիմնական', exact: true });
  if ((page.viewportSize()?.width ?? 1440) > 900) {
    await expect(nav).toBeVisible();
    return;
  }
  await expect(nav).toBeHidden();
  const toggle = page.getByRole('button', { name: 'Բացել ընտրացանկը' });
  await toggle.click();
  await expect(nav).toBeVisible();
  await nav.getByRole('link', { name: 'Թեմաներ' }).focus();
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(toggle).toBeFocused();
});

test('unknown public route gives 404', async ({ page }) => {
  const result = await page.goto('/does-not-exist');
  expect(result?.status()).toBe(404);
});
