import { test, expect } from '@playwright/test';
import { open, sample, num } from './helpers';

test('type switch Condo→Hotel relabels unit size to room size and updates headline count label to rooms', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  await expect(page.getByTestId('headline-main')).toContainText('units');
  await page.getByTestId('step-3').click();
  await expect(page.getByText('Average unit size (gross)')).toBeVisible();
  await page.getByTestId('type-hotel').click();
  await expect(page.getByText('Average room size (gross)')).toBeVisible();
  await expect(page.getByTestId('unit-size')).toHaveValue('35');
  await expect(page.getByTestId('headline-main')).toContainText('rooms');
});

test('Advanced: supermarket > 0 on a non-Sukhumvit plot shows G-4 fail with reason', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.getByTestId('step-3').click();
  await page.getByTestId('supermarket').fill('500');
  await expect(page.getByTestId('g4-fail')).toContainText('30 m');
  await page.getByTestId('tab-rules').click();
  await expect(page.getByTestId('rule-G-4')).toContainText('Fail');
});

test('bonus inputs collapsed by default; rainwater 48 m³ on 1 rai raises FAR limit by 7.5%', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  await page.getByTestId('step-3').click();
  await expect(page.getByTestId('bonuses')).not.toHaveAttribute('open', '');
  await page.getByTestId('tab-rules').click();
  const limit = async (): Promise<number> => num((await page.getByTestId('rule-value-A-1').innerText()).split('vs')[1]);
  const before = await limit();
  await page.getByTestId('bonuses').locator('summary').click();
  // 48 m³ is 1 m³ per 50 m² of 1 rai (2,400 m² would need 48): use 1.5× the threshold for this plot
  const area = before / 8;
  await page.getByTestId('rainwater').fill(String(Math.ceil((1.5 * area) / 50)));
  await expect.poll(limit).toBeGreaterThan(before * 1.07);
  expect(await limit()).toBeLessThan(before * 1.0751);
});
