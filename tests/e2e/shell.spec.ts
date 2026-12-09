import { test, expect } from '@playwright/test';
import { open } from './helpers';

test('app shell renders rail, map canvas and drawer', async ({ page }) => {
  await open(page);
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.getByTestId('step-1')).toContainText('Plot');
  await expect(page.getByTestId('tab-floors')).toBeVisible();
  await expect(page.getByTestId('headline')).toContainText('Draw a plot to start');
});

test('invalid key shows fallback banner and BMA buildings', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('banner-tiles')).toContainText('Photorealistic city unavailable');
  // the extruded BMA building layer is in the scene
  await expect.poll(() => page.evaluate(() => {
    const m = (window as unknown as { __map?: { viewer: { scene: { primitives: { length: number } } } } }).__map;
    return m ? m.viewer.scene.primitives.length : 0;
  })).toBeGreaterThan(0);
});

test('Google and BMA attribution visible', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('bma-credit')).toContainText('BMA CPUD');
  await expect(page.locator('.cesium-widget-credits')).toBeAttached();
});

test('phone viewport shows read-only "best on a laptop" notice and hides editing controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.getByText('Best on a laptop')).toBeVisible();
  await expect(page.getByTestId('draw')).toHaveCount(0);
  await expect(page.getByTestId('step-1')).toHaveCount(0);
});
