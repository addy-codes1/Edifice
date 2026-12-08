import { test, expect } from '@playwright/test';
import { open, sample, paste, num } from './helpers';

test('sample plot narrow-soi loads, shows area in m² and rai, enables step 2', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('step-2')).toBeDisabled();
  await sample(page, 'narrow-soi');
  await expect(page.getByTestId('plot-area')).toContainText('m²');
  await expect(page.getByTestId('plot-area')).toContainText('rai');
  await expect(page.getByTestId('step-2')).toBeEnabled();
});

test('pasted Indian 1975 coordinates are converted and previewed before use', async ({ page }) => {
  await open(page);
  // the narrow-soi sample's corners expressed in Indian 1975 / UTM 47N
  const lines = '672085.42 1518012.71\n672125.41 1518011.93\n672126.18 1518051.92\n672086.19 1518052.71';
  await page.getByTestId('paste').locator('summary').click();
  await page.getByTestId('paste-text').fill(lines);
  await page.getByTestId('paste-datum').selectOption('indian1975');
  await page.getByTestId('paste-preview').click();
  const preview = page.getByTestId('paste-result');
  await expect(preview).toContainText('after converting from Indian 1975');
  await expect(preview).toContainText('13.7289');
  await page.getByTestId('paste-use').click();
  const area = async (): Promise<number> => num((await page.getByTestId('plot-area').innerText()).split('m²')[0]);
  await expect.poll(area).toBeGreaterThan(1500);
  expect(await area()).toBeLessThan(1700);
  await expect(page.getByTestId('step-2')).toBeEnabled();
});

test('plot crossing the zone shows the issue message naming the neighbour zone', async ({ page }) => {
  await open(page);
  await paste(page, '672274.6 1516909.5\n672304.6 1516909.5\n672304.6 1516939.5\n672274.6 1516939.5', 'wgs84');
  await expect(page.getByTestId('issue-outside-zone')).toContainText('พ.๓-๓๑');
  await expect(page.getByTestId('banner-outside-zone')).toBeVisible();
  await expect(page.getByTestId('step-2')).toBeDisabled();
});
