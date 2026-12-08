import { test, expect } from '@playwright/test';
import { open, sample, paste } from './helpers';

test('question per road in frontage order with why-it-matters line when within 2 m of 10 m', async ({ page }) => {
  await open(page);
  await sample(page, 'flag-lot'); // Soi Ekkamai 6, register 12.0 m
  await page.getByTestId('step-2').click();
  const q = page.locator('[data-testid^="question-"]').first();
  await expect(q).toContainText('faces Soi Ekkamai 6');
  await expect(q).toContainText('12.0 m wide');
  await expect(q.getByTestId('why')).toContainText('at 10 m or more you may build a tower');
  // Thong Lo corner: two roads, longest frontage first
  await page.getByTestId('step-1').click();
  await sample(page, 'thonglor-corner');
  await page.getByTestId('step-2').click();
  const qs = page.locator('[data-testid^="question-"]');
  await expect(qs).toHaveCount(2);
  await expect(qs.nth(0)).toContainText('58 m');
  await expect(qs.nth(1)).toContainText('55 m');
});

test('Not sure shows two headline answers and survey-required badge', async ({ page }) => {
  await open(page);
  await sample(page, 'flag-lot');
  await page.getByTestId('step-2').click();
  await page.getByTestId('use-unsure').click();
  await expect(page.getByTestId('headline-main')).toContainText('12.0 m:');
  await expect(page.getByTestId('headline-alt')).toContainText('If 10.0 m or less');
  await expect(page.getByTestId('headline-alt')).toContainText('survey required');
  await expect(page.getByTestId('banner-survey-required')).toBeVisible();
});

test('unregistered lane asks "Is this a public road?" and defaults to not frontage', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  await page.getByTestId('step-2').click();
  await page.locator('details.edges summary').click();
  const edge = page.locator('[data-testid^="edge-"]').first();
  await expect(edge).toContainText('Is this a public road?');
  await expect(edge.getByRole('button', { name: 'No / not sure' })).toHaveClass(/primary/);
  await expect(page.locator('[data-testid^="question-"]')).toHaveCount(1);
});

test('after answering, chips appear on edges and reopen the question on click', async ({ page }) => {
  await open(page);
  await sample(page, 'narrow-soi');
  await page.getByTestId('step-2').click();
  await page.getByTestId('use-register').click();
  const chip = page.locator('[data-testid^="chip-"]').first();
  await expect(chip).toContainText('Soi Ekkamai 10 · 7.0 m · BMA register');
  await chip.click();
  await expect(page.locator('[data-testid^="question-"]')).toHaveCount(1);
  // the same chip is drawn on the map as a label entity
  const mapChips = await page.evaluate(() => {
    const m = (window as unknown as { __map?: { viewer: { dataSources: { length: number; get(i: number): { name: string; entities: { values: { id: string }[] } } } } } }).__map!;
    for (let i = 0; i < m.viewer.dataSources.length; i++) {
      const ds = m.viewer.dataSources.get(i);
      if (ds.name === 'plot') return ds.entities.values.filter((e) => String(e.id).startsWith('chip:')).length;
    }
    return 0;
  });
  expect(mapChips).toBe(1);
});

test('plot on Soi Charoen Chai shows the planned 16 m road edge shifted 3 m with a note', async ({ page }) => {
  await open(page);
  await paste(page, '672052.98 1518416.21\n672012.98 1518416.64\n672012.55 1518376.65\n672052.55 1518376.22', 'wgs84');
  await page.getByTestId('step-2').click();
  await expect(page.getByTestId('planned-note')).toContainText('widens this road to 16 m');
  await expect(page.getByTestId('planned-note')).toContainText('3.0 m inside your boundary');
});
