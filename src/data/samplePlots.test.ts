import { test, expect } from 'vitest';
import { samplePlots } from './samplePlots';
import { buildSite } from '../engine/site/site';
import { highRiseAvailability } from '../engine/envelope/allowed';
import { accessCorridorOK } from '../engine/geometry/fit';
import { offset } from '../engine/geometry/clip';
import { cityData } from '../engine/testing/plots';
import type { XY } from '../engine/types';

const d = cityData();
const site = (id: string) => buildSite(samplePlots.find((p) => p.id === id)!.lonlat, undefined, {}, d);

test('every sample plot passes buildSite validation', () => {
  for (const p of samplePlots) expect(buildSite(p.lonlat, undefined, {}, d).issues, p.id).toEqual([]);
});

test('narrow soi has ROW < 10 and is about 1 rai', () => {
  const s = site('narrow-soi');
  expect(s.governing!.width.rowForGates_m!).toBeLessThan(10);
  expect(Math.abs(s.areaM2 - 1600)).toBeLessThan(160);
  expect(highRiseAvailability(s).ok).toBe(false);
});

test('Thong Lo corner has ROW ≥ 18, is a corner and about 2 rai', () => {
  const s = site('thonglor-corner');
  expect(s.configuration).toBe('corner');
  expect(Math.max(...s.roads.map((r) => r.width.rowForGates_m ?? 0))).toBeGreaterThanOrEqual(18);
  expect(Math.abs(s.areaM2 - 3200)).toBeLessThan(400);
});

test('flag lot fails accessCorridorOK at 12 m', () => {
  const s = site('flag-lot');
  const ring = s.plot[0];
  const edges = s.roads[0].allRuns.flatMap((r) => r.edgeIdx.map((e) => [ring[e], ring[(e + 1) % ring.length]] as [XY, XY]));
  expect(s.roads[0].run.lengthM).toBeGreaterThanOrEqual(12);
  expect(accessCorridorOK(s.plot, edges, offset([s.plot], -6), 12)).toBe(false);
  expect(highRiseAvailability(s).reason).toContain('12 m-wide way');
});
