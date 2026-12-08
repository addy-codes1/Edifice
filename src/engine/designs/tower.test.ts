import { test, expect } from 'vitest';
import { towerCore, outsideRing } from './tower';
import { pickStrategies, designFor, bestControls } from './strategy';
import { straightRoadSite, square } from '../testing/plots';
import type { Ring } from '../types';
import type { TypeInputs } from './types';

const condo: TypeInputs = {
  use: 'condo', unitSizeM2: 45, sellableShare: 0.75, lobbyM2: 0, shopsM2: 0, supermarketM2: 0, m2PerSpace: 30,
  parkingPlacement: 'podium', heights: { groundM: 3.5, typicalM: 2.85, parkingM: 2.85, parapetM: 1.2 },
  fireLanePermeable: false, bonuses: { rainwaterM3: 0, greenLevel: 0, affordableM2: 0, publicOpenSpaceM2: 0 },
};
// TV-2: 3.2 m storeys throughout; the fire lane counted as permeable (I-15 on) so A-4 does not shrink the tower
const tv2: TypeInputs = { ...condo, heights: { groundM: 3.2, typicalM: 3.2, parkingM: 3.2, parapetM: 1.2 }, towerGroundM: 3.2, fireLanePermeable: true };

test('TV-2 stacking: 28 m deep rect, 3.2 m storeys, cap 12,800 → 18 storeys, storeys 1–17 sum 12,348, storey 18 trimmed to 452', () => {
  // ground storey forced to 3.2 m too (the tower default would raise it to 4.5 m)
  const d = towerCore(straightRoadSite(square(40), 12), { ...tv2, towerGroundM: 3.2 }, { towerPos: 0, towerDepthM: 28, podiumFloors: 0 });
  expect(d.capM2).toBeCloseTo(12_800, 6);
  expect(d.storeys).toHaveLength(18);
  expect(d.storeys.slice(0, 17).reduce((a, s) => a + s.grossM2, 0)).toBeCloseTo(12_348, 0);
  expect(d.storeys[17].grossM2).toBeCloseTo(452, 0);
  expect(d.totals.grossM2).toBeCloseTo(12_800, 6);
  expect(d.capRule).toBe('A-1');
  expect(d.storeys[17].limitedBy).toBe('A-1');
  // spec 7.5: "limited by" = the cut that removed the most area; on this plot the 6 m ring (E-2)
  // outweighs the height plane, which still cuts storey 13
  expect(d.envelope[12].removedM2['E-4']).toBeGreaterThan(50);
  expect(d.storeys[12].limitedBy).toBe('E-2');
});

test('pickStrategies: ROW 12 with frontage 40 → [tower-podium, lowrise-podium]; ROW 8 → [lowrise-podium, lowrise-basement]', () => {
  expect(pickStrategies(straightRoadSite(square(40), 12))).toEqual(['tower-podium', 'lowrise-podium']);
  expect(pickStrategies(straightRoadSite(square(40), 8))).toEqual(['lowrise-podium', 'lowrise-basement']);
});

test('podium plate stays inside the 6 m ring (fire lane, MR33 ข้อ 3)', () => {
  const site = straightRoadSite(square(50, 70), 16);
  const d = towerCore(site, condo, { towerPos: 0, towerDepthM: 20, podiumFloors: 3 });
  expect(d.storeys.length).toBeGreaterThan(3);
  for (const s of d.storeys.slice(0, 3)) {
    expect(s.grossM2).toBeGreaterThan(100);
    expect(outsideRing(site, s.plate)).toBeLessThan(0.01);
  }
  // the tower above is narrower than the podium in depth
  expect(d.storeys[5].grossM2).toBeLessThan(d.storeys[1].grossM2);
});

test('tower position 0 vs 1 changes storey heights allowed by E-4 (front position loses floors)', () => {
  const site = straightRoadSite(square(40, 90), 12);
  const back = towerCore(site, condo, { towerPos: 0, towerDepthM: 20, podiumFloors: 0, floors: 30 });
  const front = towerCore(site, condo, { towerPos: 1, towerDepthM: 20, podiumFloors: 0, floors: 30 });
  const full = (d: typeof back) => d.storeys.filter((s) => s.grossM2 > 28 * 20 - 1).length;
  expect(full(front)).toBeLessThan(full(back));
  expect(front.storeys.reduce((a, s) => a + s.grossM2, 0)).toBeLessThan(back.storeys.reduce((a, s) => a + s.grossM2, 0));
});

test('position where the rect cannot fit is clamped to the nearest fitting position with a note', () => {
  // 40 m wide for the front 40 m, then a 14 m wide tail: after the 6 m ring the tail is 2 m wide
  const plot: Ring = [[0, 0], [40, 0], [40, 40], [27, 40], [27, 80], [13, 80], [13, 40], [0, 40]];
  const site = straightRoadSite(plot, 12);
  const d = towerCore(site, condo, { towerPos: 0, towerDepthM: 12, podiumFloors: 0, floors: 5 });
  expect(d.notes).toContain('tower-clamped');
  expect(d.storeys[1].grossM2).toBeGreaterThan(12 * 20);
  const ok = towerCore(straightRoadSite(square(40, 60), 12), condo, { towerPos: 0, towerDepthM: 12, podiumFloors: 0, floors: 5 });
  expect(ok.notes).not.toContain('tower-clamped');
});

test('bestControls is deterministic and prefers fewer floors on ties', () => {
  const site = straightRoadSite(square(50, 60), 12);
  const a = bestControls(site, 'tower-podium', condo);
  const b = bestControls(straightRoadSite(square(50, 60), 12), 'tower-podium', condo);
  expect(b).toEqual(a);
  // the FAR cap binds, so every deeper/back position reaches it: the search picks the fewest floors
  const d = designFor(site, 'tower-podium', condo, {}, 'A');
  expect(d.totals.grossM2).toBeCloseTo(d.capM2, 3);
  const fewer = towerCore(site, condo, { towerPos: a.towerPos, towerDepthM: a.towerDepthM, podiumFloors: a.podiumFloors, floors: a.floors - 1 });
  expect(fewer.storeys.reduce((x, s) => x + s.grossM2, 0)).toBeLessThan(d.capM2);
  expect(a.towerDepthM).toBe(30);
  expect(a.towerPos).toBe(0);
});

test('user floors above best: no trim, over-cap storeys status over with overRule A-1', () => {
  const site = straightRoadSite(square(40), 12);
  const best = designFor(site, 'tower-podium', tv2, {}, 'A');
  const more = designFor(site, 'tower-podium', tv2, { floors: best.controls.floors + 3 }, 'A');
  expect(more.storeys).toHaveLength(best.controls.floors + 3);
  const over = more.storeys.filter((s) => s.status === 'over');
  expect(over.length).toBeGreaterThanOrEqual(3);
  expect(over.every((s) => s.overRule === 'A-1')).toBe(true);
  expect(more.storeys.every((s) => s.limitedBy !== 'A-1')).toBe(true); // nothing trimmed
  expect(best.storeys.some((s) => s.status === 'over')).toBe(false);
});
