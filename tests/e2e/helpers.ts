import { expect, type Page } from '@playwright/test';

/** Block Google tiles (deterministic fallback) and open the app. */
export async function open(page: Page, hash = ''): Promise<void> {
  await page.route('**/tile.googleapis.com/**', (r) => r.fulfill({ status: 403, body: 'forbidden' }));
  await page.route('**/tile.openstreetmap.org/**', (r) => r.fulfill({ status: 204, body: '' }));
  await page.goto(`/${hash}`);
  await expect(page.locator('canvas').first()).toBeVisible();
}

export async function sample(page: Page, id: 'narrow-soi' | 'thonglor-corner' | 'flag-lot'): Promise<void> {
  await page.getByTestId(`sample-${id}`).click();
  await expect(page.getByTestId('headline-main')).toBeVisible();
}

/** Paste "E N" lines into the deed-coordinate box and use them. */
export async function paste(page: Page, lines: string, datum: 'wgs84' | 'indian1975'): Promise<void> {
  await page.getByTestId('paste').locator('summary').click();
  await page.getByTestId('paste-text').fill(lines);
  await page.getByTestId('paste-datum').selectOption(datum);
  await page.getByTestId('paste-preview').click();
  await expect(page.getByTestId('paste-result')).toBeVisible();
  await page.getByTestId('paste-use').click();
}

/** Set a range input the way a drag does (React listens for input events). */
export async function setRange(page: Page, testid: string, value: number): Promise<void> {
  await page.getByTestId(testid).evaluate((el, v) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    set.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

export const num = (s: string): number => Number(s.replace(/[^0-9.]/g, ''));
