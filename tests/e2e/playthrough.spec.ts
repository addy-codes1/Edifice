import { test, expect } from '@playwright/test';
import { open, sample } from './helpers';

test('steps follow the fixed order and each shows quote and removed m²; Back/Next/Play work', async ({ page }) => {
  await open(page);
  await sample(page, 'thonglor-corner');
  await page.getByTestId('playthrough-open').click();
  const titles: string[] = [];
  for (;;) {
    await expect(page.getByTestId('pt-removed')).toContainText('Removes');
    titles.push(await page.getByTestId('pt-title').innerText());
    if (await page.getByTestId('pt-next').isDisabled()) break;
    await page.getByTestId('pt-next').click();
  }
  const order = ['Building line from the road', 'Distance from neighbours', 'Height vs road width', 'Open space', 'Whole-building limits'];
  let at = -1;
  for (const o of order) {
    const i = titles.findIndex((t) => t.includes(o));
    expect(i, o).toBeGreaterThan(at);
    at = i;
  }
  await page.getByTestId('pt-back').click();
  await expect(page.getByTestId('pt-title')).toHaveText(titles[titles.length - 2]);
  await page.getByTestId('pt-back').click();
  await page.getByTestId('pt-play').click();
  await expect(page.getByTestId('pt-title')).toHaveText(titles[titles.length - 2], { timeout: 6000 });
});
