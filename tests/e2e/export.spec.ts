import { test, expect } from '@playwright/test';
import { open, sample, setRange } from './helpers';

test('copy link then open it in a new page restores identical headline and controls', async ({ page, context }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.getByTestId('step-4').click();
  await setRange(page, 'floors', 20);
  await expect(page.getByTestId('floors-value')).toHaveText('20 floors');
  await page.getByTestId('copy-link').click();
  const url = page.url();
  expect(url).toContain('#');
  const headline = (await page.getByTestId('headline').textContent()) ?? '';
  expect(headline).toContain('Up to');
  const p2 = await context.newPage();
  await p2.route('**/tile.googleapis.com/**', (r) => r.fulfill({ status: 403, body: '' }));
  await p2.goto(url);
  await expect(p2.getByTestId('headline')).toHaveText(headline);
  await expect(p2.getByTestId('floors-value')).toHaveText('20 floors');
});

test('CSV download has expected header and row count', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('csv').click()]);
  const text = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'));
  const lines = text.trim().split('\n');
  expect(lines[0]).toBe('design,floor,use,gross_m2,sellable_m2,units,top_m,limited_by,status');
  expect(lines.filter((l) => l.startsWith('A,')).length).toBeGreaterThan(3);
  expect(lines.filter((l) => l.startsWith('B,')).length).toBeGreaterThan(3);
});

test('print view renders headline, both designs, scorecard, floor tables, rules and data footer', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.emulateMedia({ media: 'print' });
  const ps = page.getByTestId('print-summary');
  await expect(ps).toBeVisible();
  await expect(ps.getByTestId('print-headline')).toContainText('Up to');
  await expect(ps.getByTestId('scorecard-sentence')).toBeVisible();
  await expect(ps.getByTestId('floors-A')).toBeVisible();
  await expect(ps.getByTestId('floors-B')).toBeVisible();
  await expect(ps.getByTestId('rules').first()).toBeVisible();
  await expect(ps.getByTestId('print-footer')).toContainText('BMA CPUD');
});
