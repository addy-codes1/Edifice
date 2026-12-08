import { test, expect } from '@playwright/test';
import { open, sample } from './helpers';

test('rules grouped Gates/Shape/Totals/Heads-up with clause and expandable Thai quote', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.getByTestId('tab-rules').click();
  for (const g of ['gates', 'shape', 'totals', 'headsUp']) await expect(page.getByTestId(`group-${g}`)).toBeVisible();
  const e4 = page.getByTestId('rule-E-4');
  await expect(e4).toContainText('BKK ข้อ 49');
  await e4.locator('.rule-head').click();
  await expect(e4.locator('.th')).toContainText('ตั้งฉาก');
});

test('hovering "Height vs road" draws its plane and shows "removes N m²"', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.getByTestId('tab-rules').click();
  const e4 = page.getByTestId('rule-E-4');
  await expect(page.getByTestId('rule-value-E-4')).toContainText('removes');
  await e4.hover();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __map: { overlay: { count(): number } } }).__map.overlay.count())).toBeGreaterThan(0);
});

test('narrow-soi sample shows no-tower banner with the soi width', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  await expect(page.getByTestId('banner-no-tower-road')).toContainText('This road is 7.0 m');
});
