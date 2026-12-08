import { test, expect } from 'vitest';
import { storeySpecs, allowedStoreys, highRiseAvailability } from './allowed';
import { straightRoadSite, square } from '../testing/plots';
import { area } from '../geometry/measure';
import type { Ring } from '../types';

const h285 = { groundM: 2.85, typicalM: 2.85, parkingM: 2.85, parapetM: 1.2 };
const h32 = { groundM: 3.2, typicalM: 3.2, parkingM: 3.2, parapetM: 1.2 };
const other = (n: number) => Array(n).fill('other') as ('other' | 'parking')[];
const L: Ring = [[0, 0], [40, 0], [40, 20], [20, 20], [20, 40], [0, 40]];

test('storeySpecs stacks ground, parking and typical heights; basements go below 0', () => {
  const s = storeySpecs(4, ['other', 'parking', 'other', 'other'], { groundM: 3.5, typicalM: 2.85, parkingM: 3, parapetM: 1.2 });
  expect(s.map((x) => x.index)).toEqual([1, 2, 3, 4]);
  expect(s[0]).toEqual({ index: 1, bottomM: 0, topM: 3.5 });
  expect(s[1].topM).toBeCloseTo(6.5, 9);
  expect(s[3].topM).toBeCloseTo(12.2, 9);
  const b = storeySpecs(-2, [], h285);
  expect(b.map((x) => x.index)).toEqual([-1, -2]);
  expect(b[1].bottomM).toBeCloseTo(-5.7, 9);
});

test('TV-1 low-rise, ROW 8: storey 1 plate 34×35=1190, storey 8 (top 22.8+1.2) plate 34×33=1122; E-4 cut on storey 8 = 68', () => {
  const site = straightRoadSite(square(40), 8);
  const st = storeySpecs(8, other(8), h285);
  const env = allowedStoreys(site, 'low-rise', st, 24);
  expect(env).toHaveLength(8);
  expect(env[0].areaM2).toBeCloseTo(1190, 1);
  expect(env[7].areaM2).toBeCloseTo(1122, 1);
  expect(env[7].removedM2['E-4']).toBeCloseTo(68, 1);
  expect(env[0].removedM2['E-1']).toBeCloseTo(80, 1); // 2 m × 40 m front strip
  expect(env[0].removedM2['E-4']).toBeCloseTo(0, 6);
});

test('TV-2 high-rise, ROW 12, 3.2 m storeys: storeys 1–10 = 784, storey 11 = 778.4, storey 18 = 464.8', () => {
  const site = straightRoadSite(square(40), 12);
  const st = storeySpecs(18, other(18), h32);
  const env = allowedStoreys(site, 'high-rise', st, 18 * 3.2 + 1.2);
  for (let k = 0; k < 10; k++) expect(env[k].areaM2).toBeCloseTo(784, 1);
  expect(env[10].areaM2).toBeCloseTo(778.4, 1);
  expect(env[17].areaM2).toBeCloseTo(464.8, 1);
});

test('L-shaped plot high-rise: plate equals L minus 6 m ring (exact concave corner)', () => {
  const site = straightRoadSite(L, 12);
  const env = allowedStoreys(site, 'high-rise', storeySpecs(2, other(2), h32), 7.6);
  expect(env[0].areaM2).toBeCloseTo(28 * 28 - 20 * 20 + (36 - 9 * Math.PI), 0); // ≈ 391.7 m²
  expect(area(env[0].plate)).toBeCloseTo(env[0].areaM2, 9);
});

test('high-rise regime unavailable (returns [] with reason) when G-3 fails', () => {
  const site = straightRoadSite(square(40), 8);
  const av = highRiseAvailability(site);
  expect(av.ok).toBe(false);
  expect(av.reason).toContain('10 m');
  expect(allowedStoreys(site, 'high-rise', storeySpecs(10, other(10), h32), 33.2)).toEqual([]);
  expect(highRiseAvailability(straightRoadSite(square(40), 12)).ok).toBe(true);
});

test('planned widening shifts the road edge 3 m into the plot for E-1/E-4 only', () => {
  const plain = allowedStoreys(straightRoadSite(square(40), 10), 'low-rise', storeySpecs(8, other(8), h285), 24);
  const widened = allowedStoreys(straightRoadSite(square(40), 10, { planAnnexRowM: 16 }), 'low-rise', storeySpecs(8, other(8), h285), 24);
  // E-1 on a 10 m road: 1.0 m; on the planned 16 m road: 1.6 m from the planned edge, 3 m inside the boundary
  expect(plain[0].areaM2).toBeCloseTo(34 * (40 - 1.0 - 3), 1);
  expect(widened[0].areaM2).toBeCloseTo(34 * (40 - 4.6 - 3), 1);
  // E-2 is unchanged: sides and back stay 3 m
  expect(widened[0].removedM2['E-2']).toBeCloseTo(plain[0].removedM2['E-2'] - 2 * 3 * 3.6, 1);
});

test('basement storeys use only clearances: low-rise basement fills the plot, high-rise keeps 6 m', () => {
  const site = straightRoadSite(square(40), 12);
  const b = storeySpecs(-1, [], h285);
  expect(allowedStoreys(site, 'low-rise', b, 24)[0].areaM2).toBeCloseTo(1600, 1);
  expect(allowedStoreys(site, 'high-rise', b, 40)[0].areaM2).toBeCloseTo(784, 1);
});

test('slivers narrower than 4 m are removed (I-26)', () => {
  // 40×40 plot with a 15 m wide, 20 m long tail on the back: the 6 m ring leaves a 3 m sliver in it
  const tail: Ring = [[0, 0], [40, 0], [40, 40], [27.5, 40], [27.5, 60], [12.5, 60], [12.5, 40], [0, 40]];
  const env = allowedStoreys(straightRoadSite(tail, 12), 'high-rise', storeySpecs(1, other(1), h32), 4.4);
  // the 3 m × 14 m sliver above y = 40 goes; the fillet where the tail meets the plate (≤ 33.5 m²) stays
  expect(env[0].removedM2.SLIVER).toBeGreaterThan(40);
  expect(env[0].areaM2).toBeGreaterThan(784 - 0.5);
  expect(env[0].areaM2).toBeLessThan(784 + 33.5 + 0.5);
});

test('real plots on either side of Soi Ekkamai 6 (12 m) step back identically under E-4', async () => {
  const { buildSite } = await import('../site/site');
  const { cityData, rectBeside, toLL } = await import('../testing/plots');
  const d = cityData();
  const st = storeySpecs(18, other(18), h32);
  for (const side of ['left', 'right'] as const) {
    const site = buildSite(toLL(rectBeside(d, 'เอกมัย 6', { side, gap: 0 })), undefined, {}, d);
    const env = allowedStoreys(site, 'high-rise', st, 18 * 3.2 + 1.2);
    expect(env[0].areaM2).toBeCloseTo(784, 0);
    expect(env[10].areaM2).toBeCloseTo(778.4, 0);
    expect(env[17].areaM2).toBeCloseTo(464.8, 0);
  }
});
