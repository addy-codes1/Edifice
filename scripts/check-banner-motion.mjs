// Deterministic 30 fps recording of the banner transitions: pause the element's CSS transitions and step
// them in 33.3 ms increments, reading opacity/transform/boxes (and screenshots for the appear GIF).
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:5173/';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

// step every running transition on `sel` through 0..end at 30 fps; returns one row per frame
const stepper = `(sel) => {
  const el = document.querySelector(sel);
  if (!el) return { error: 'no element' };
  const anims = el.getAnimations();
  if (!anims.length) return { frames: [], props: [], note: 'no running transition (instant)' };
  anims.forEach((a) => a.pause());
  const end = Math.max(...anims.map((a) => a.effect.getComputedTiming().endTime));
  const rowsBox = () => [...document.querySelectorAll('.floors tbody tr, .rules li')].slice(0, 6).map((r) => { const b = r.getBoundingClientRect(); return Math.round(b.top) + ':' + Math.round(b.height); }).join(',');
  const frames = [];
  for (let t = 0; t <= end + 0.01; t += 1000 / 30) {
    anims.forEach((a) => { a.currentTime = Math.min(t, end); });
    const cs = getComputedStyle(el); const b = el.getBoundingClientRect();
    frames.push({ t: Math.round(t), opacity: +(+cs.opacity).toFixed(3), transform: cs.transform, box: Math.round(b.top) + ',' + Math.round(b.left) + ',' + Math.round(b.width) + 'x' + Math.round(b.height), rows: rowsBox() });
  }
  return { end: Math.round(end), props: anims.map((a) => a.transitionProperty), frames };
}`;

async function waitAnimating(page, sel) {
  await page.waitForFunction((s) => { const el = document.querySelector(s); return !!el && el.getAnimations().length > 0; }, sel, { timeout: 15000 }).catch(() => {});
}

async function run(reduced) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.route('**/tile.googleapis.com/**', (r) => r.fulfill({ status: 403, body: '' }));
  await page.goto(base);
  await page.getByTestId('sample-flag-lot').click();
  await page.getByTestId('headline-main').waitFor();
  await page.getByTestId('step-2').click();
  const out = { reduced };
  const sel = '[data-testid=banner-survey-required]';
  // appear
  await page.getByTestId('use-unsure').click();
  await page.locator(sel).waitFor();
  if (!reduced) await waitAnimating(page, sel);
  out.appear = await page.evaluate(`(${stepper})('${sel}')`);
  if (!reduced && out.appear.frames?.length) {
    // screenshots of each 30 fps step for the GIF
    const dir = '.superpowers/design/gif-appear'; mkdirSync(dir, { recursive: true });
    const box = await page.locator('.banners').boundingBox();
    const n = out.appear.frames.length;
    for (let i = 0; i < n; i++) {
      await page.evaluate(([s, t]) => document.querySelector(s).getAnimations().forEach((a) => { a.currentTime = t; }), [sel, out.appear.frames[i].t]);
      await page.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.png`, clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 24 } });
    }
    await page.evaluate((s) => document.querySelector(s).getAnimations().forEach((a) => a.finish()), sel);
  } else {
    await page.evaluate((s) => document.querySelector(s)?.getAnimations().forEach((a) => a.finish()), sel);
  }
  // leave: answer with the register width; the banner closes, then unmounts after --dur-flip
  await page.locator('[data-testid^="chip-"]').first().click();
  await page.getByTestId('use-register').click();
  if (!reduced) await waitAnimating(page, sel);
  out.leave = await page.evaluate(`(${stepper})('${sel}')`);
  await page.waitForTimeout(400);
  out.leaveGone = await page.locator(sel).count() === 0;
  // focus survives a banner appearing (keyboard on the floors slider pushes design B past 23 m)
  await page.getByTestId('step-1').click();
  await page.getByTestId('sample-thonglor-corner').click();
  await page.getByTestId('headline-main').waitFor();
  await page.getByTestId('step-4').click();
  await page.getByTestId('pill-B').click();
  await page.getByTestId('floors').focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await page.getByTestId('banner-regime-change').waitFor();
  out.focusAfterAppear = await page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
  // keyboard dismiss of a notice: focus stays in the page
  await page.goto(base + '#not-a-valid-link'); await page.reload();
  await page.getByTestId('banner-notice').waitFor();
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'Dismiss' }).focus();
  await page.keyboard.press('Enter');
  if (!reduced) await waitAnimating(page, '[data-testid=banner-notice]');
  out.dismiss = await page.evaluate(`(${stepper})('[data-testid=banner-notice]')`);
  out.focusAfterDismiss = await page.evaluate(() => document.activeElement === document.body ? 'body' : document.activeElement?.tagName.toLowerCase() + '.' + document.activeElement?.className);
  await page.close();
  return out;
}
const results = [];
for (const reduced of [false, true]) results.push(await run(reduced));
writeFileSync('.superpowers/design/banner-30fps.json', JSON.stringify(results, null, 1));
for (const r of results) {
  for (const k of ['appear', 'leave', 'dismiss']) {
    const x = r[k];
    console.log(r.reduced ? 'REDUCED' : 'MOTION ', k.padEnd(7), x.error ?? '', x.note ?? '', 'end', x.end ?? '-', 'ms | props', (x.props ?? []).join('+'), '| frames', x.frames?.length ?? 0,
      '| opacity', (x.frames ?? []).map((f) => f.opacity).join(' '), '| distinct boxes', new Set((x.frames ?? []).map((f) => f.box)).size, '| distinct table-row boxes', new Set((x.frames ?? []).map((f) => f.rows)).size);
  }
  console.log(r.reduced ? 'REDUCED' : 'MOTION ', 'leave unmounted:', r.leaveGone, '| focus after appear:', r.focusAfterAppear, '| after keyboard dismiss:', r.focusAfterDismiss);
}
await browser.close();
