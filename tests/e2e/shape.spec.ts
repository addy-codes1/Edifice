import { test, expect } from '@playwright/test';
import { open, sample, setRange } from './helpers';

test('floors slider shows legal max mark; dragging past it turns storeys red with rule named in table and label', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  await page.getByTestId('step-4').click();
  await expect(page.getByTestId('floors-legal')).toContainText('max');
  const max = Number((await page.getByTestId('floors-legal').innerText()).replace(/\D/g, ''));
  await setRange(page, 'floors', max + 2);
  await expect(page.getByTestId('over-msg')).toContainText('over the limit by');
  await expect(page.locator('tr.over').first()).toContainText('MR33 ข้อ 2');
  await expect(page.getByTestId('over-A')).toBeVisible();
});

test('hover a storey row highlights it and shows the callout with gross, sellable, units, limited by', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  const row = page.locator('[data-testid^="row-A-"]').first();
  await row.hover();
  await expect(row).toHaveClass(/hl/);
  const callout = page.getByTestId('callout');
  await expect(callout).toContainText('Gross');
  await expect(callout).toContainText('limited by');
});

test('Reset to best restores best controls and clears red', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  await page.getByTestId('step-4').click();
  const best = await page.getByTestId('floors-value').innerText();
  await setRange(page, 'floors', parseInt(best, 10) + 3);
  await expect(page.locator('tr.over').first()).toBeVisible();
  await page.getByTestId('reset-best').click();
  await expect(page.getByTestId('floors-value')).toHaveText(best);
  await expect(page.locator('tr.over')).toHaveCount(0);
});

test('identical storeys collapse in the table and totals row equals headline', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await expect(page.locator('[data-testid^="row-A-"]').filter({ hasText: 'each' }).first()).toBeVisible();
  const head = (await page.getByTestId('headline-main').innerText()).match(/Up to ([\d,]+) m²/)![1];
  await expect(page.getByTestId('total-gross-A')).toHaveText(`${head} m²`);
});

test('Design A/B pills switch the rendered design and controls', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.getByTestId('step-4').click();
  await expect(page.getByTestId('pos')).toBeVisible();
  await page.getByTestId('pill-B').click();
  await expect(page.getByTestId('floors-B')).toBeVisible();
  await expect(page.getByTestId('pos')).toHaveCount(0);
  await page.getByTestId('pill-A').click();
  await expect(page.getByTestId('floors-A')).toBeVisible();
});
