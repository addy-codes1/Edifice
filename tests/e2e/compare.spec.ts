import { test, expect } from '@playwright/test';
import { open, sample } from './helpers';

test('corner sample (tower site) shows "Going high-rise gets you +X m² (+Y%)" with values from evaluation', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.getByTestId('pill-compare').click();
  const s = page.getByTestId('scorecard-sentence');
  await expect(s).toContainText(/Going high-rise gets you \+[\d,]+ m² \(\+\d+%\)/);
});

test('narrow-soi sample shows the basement sentence', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  await page.getByTestId('pill-compare').click();
  await expect(page.getByTestId('scorecard-sentence')).toContainText('A basement gets you');
  await expect(page.getByTestId('scorecard-sentence')).toContainText('of basement');
});

test('tap swaps which design is solid and which is outline', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.getByTestId('pill-compare').click();
  await expect(page.getByTestId('swap')).toContainText('A solid, B outline');
  await expect(page.getByTestId('floors-A')).toBeVisible();
  await page.getByTestId('swap').click();
  await expect(page.getByTestId('swap')).toContainText('B solid, A outline');
  await expect(page.getByTestId('floors-B')).toBeVisible();
});
