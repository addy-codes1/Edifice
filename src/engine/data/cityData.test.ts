import { test, expect } from 'vitest';
import { loadCityData } from './cityData';
import { area, signedArea } from '../geometry/measure';
import { fixture } from './__fixtures__/fixture';

test('loads fixture: zone area ≈ 2,237,131 m² ± 1%, joins plan annex ROW onto ซอยเอกมัย 12', () => {
  const d = loadCityData(fixture);
  expect(area(d.zone)).toBeGreaterThan(2_214_000);
  expect(area(d.zone)).toBeLessThan(2_260_000);
  expect(d.zoneName).toBe('ย.๑๐-๘');
  expect(d.roads.find((r) => r.name.includes('เอกมัย 12'))?.planAnnexRowM).toBe(16);
  expect(d.roads.find((r) => r.name.includes('เอกมัย 6'))?.planAnnexRowM).toBeUndefined();
});

test('normalises geometry: open rings, outer CCW, metres in UTM 47N', () => {
  const d = loadCityData(fixture);
  const outer = d.zone[0];
  expect(outer[0]).not.toEqual(outer[outer.length - 1]);
  expect(signedArea(outer)).toBeGreaterThan(0);
  expect(outer[0][0]).toBeGreaterThan(660_000);
  expect(outer[0][0]).toBeLessThan(680_000);
  expect(d.neighbourZones.length).toBeGreaterThan(4);
  expect(d.neighbourZones.every((z) => z.name !== 'ย.๑๐-๘')).toBe(true);
  expect(d.buildings.length).toBeGreaterThan(100);
  expect(d.buildings.every((b) => b.heightM > 0)).toBe(true);
  expect(d.overlays).toHaveLength(2);
  expect(d.water.length).toBeGreaterThan(0);
});

test('roads keep register ROW, surface width and layer; missing ROW stays null', () => {
  const d = loadCityData(fixture);
  const ek6 = d.roads.find((r) => r.name.includes('เอกมัย 6'))!;
  expect(ek6.registerRowM).toBe(12);
  expect(ek6.surfaceM).toBe(12);
  expect(ek6.layer).toBe(1);
  expect(ek6.centreline[0].length).toBeGreaterThan(1);
  expect(d.roads.some((r) => r.registerRowM === null)).toBe(true);
});
