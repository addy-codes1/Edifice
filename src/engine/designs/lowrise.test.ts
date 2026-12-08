import { test, expect } from 'vitest';
import { lowRiseDesign } from './lowrise';
import { solveParking } from './parking';
import { straightRoadSite, square } from '../testing/plots';
import { requiredParking, ruleBuildingControlOpenSpace, rulePlanOSR, rulePermeable } from '../rules/rubric';
import type { TypeInputs } from './types';

const condo: TypeInputs = {
  use: 'condo', unitSizeM2: 45, sellableShare: 0.75, lobbyM2: 0, shopsM2: 0, supermarketM2: 0, m2PerSpace: 30,
  parkingPlacement: 'podium', heights: { groundM: 3.5, typicalM: 2.85, parkingM: 2.85, parapetM: 1.2 },
  fireLanePermeable: false, bonuses: { rainwaterM3: 0, greenLevel: 0, affordableM2: 0, publicOpenSpaceM2: 0 },
};
// TV-1 used 2.85 m for every storey, ground included (8 storeys, roof deck 22.8 m)
const tv1: TypeInputs = { ...condo, heights: { ...condo.heights, groundM: 2.85 } };
const hotel: TypeInputs = { ...condo, use: 'hotel', unitSizeM2: 35, sellableShare: 0.65, lobbyM2: 400, shopsM2: 200, heights: { groundM: 2.85, typicalM: 2.85, parkingM: 2.85, parapetM: 1.2 } };

test('TV-1 low-rise podium parking (condo defaults, lobby 0): 8 storeys of 1,120 (front edge ≈ 4.06 m from road), gross 8,960, 2 whole parking storeys = 74 spaces ≥ 56 required (⌈6,720/120⌉), residential 6,720, 108 units', () => {
  const d = lowRiseDesign(straightRoadSite(square(40), 8), tv1, 'best');
  expect(d.regime).toBe('low-rise');
  expect(d.storeys).toHaveLength(8);
  for (const s of d.storeys) expect(s.grossM2).toBeCloseTo(1120, 0);
  const ys = d.storeys[0].plate[0][0].map((p) => p[1]);
  expect(Math.min(...ys)).toBeCloseTo(4.06, 1); // front edge 4.06 m from the road boundary
  expect(d.totals.grossM2).toBeCloseTo(8960, 0);
  expect(d.storeys.filter((s) => s.parkingM2 > 0).map((s) => s.storey.index)).toEqual([1, 2]);
  expect(d.totals.parkingSpaces).toBe(74);
  expect(d.totals.parkingRequired).toBe(56);
  expect(d.storeys.filter((s) => s.use === 'residential').reduce((a, s) => a + s.grossM2, 0)).toBeCloseTo(6720, 0);
  expect(d.totals.units).toBe(108); // 6 storeys × ⌊840 / 45⌋
  expect(d.totals.roofDeckM).toBeCloseTo(22.8, 9);
  expect(d.capRule).toBeNull();
});

test('TV-1 front cut beats uniform inset: no storey plate < 1,120', () => {
  const d = lowRiseDesign(straightRoadSite(square(40), 8), tv1, 'best');
  expect(Math.min(...d.storeys.map((s) => s.grossM2))).toBeGreaterThan(1120 - 0.5);
  expect(d.totals.grossM2).toBeGreaterThan(8909); // the uniform inset reached only 8,909
});

test('basement variant on ROW 8 caps total gross below 10,000: basement sized to spaces (not whole levels), top storey trimmed, residential ≈ 7,990 (±1), 67 spaces, total < 10,000', () => {
  const d = lowRiseDesign(straightRoadSite(square(40), 8), { ...tv1, parkingPlacement: 'basement' }, 'best');
  const residential = d.storeys.reduce((a, s) => a + s.grossM2, 0);
  expect(Math.abs(residential - 7990)).toBeLessThanOrEqual(1);
  expect(d.totals.parkingSpaces).toBe(67);
  expect(d.totals.parkingRequired).toBe(67);
  expect(d.basement.reduce((a, s) => a + s.grossM2, 0)).toBe(67 * 30);
  expect(d.basement.map((s) => s.storey.index)).toEqual([-1, -2]);
  expect(d.totals.grossM2).toBeLessThan(10_000);
  expect(d.storeys[d.storeys.length - 1].grossM2).toBeLessThan(1120);
  expect(d.capRule).toBe('G-3'); // ROW 8: going past 10,000 would need the 10 m road
});

test('hotel podium parking uses max(BKK rooms rule, MR7 lobby rule)', () => {
  const site = straightRoadSite(square(40), 8);
  const d = lowRiseDesign(site, hotel, 'best');
  const rooms = d.totals.units;
  expect(rooms).toBeGreaterThan(0);
  const nonParking = d.storeys.reduce((a, s) => a + s.grossM2 - s.parkingM2, 0);
  const expected = requiredParking({ unitAreas_m2: [], nonParkingFloorArea_m2: nonParking, isLarge: true, hotelRooms: rooms, hotelLobby_m2: 400, hotelCommercial_m2: 200 });
  expect(d.totals.parkingRequired).toBe(expected);
  // MR7: 400/10 + 200/20 = 50 beats the rooms rule for this many rooms
  expect(expected).toBeGreaterThanOrEqual(50);
  expect(d.totals.parkingSpaces).toBeGreaterThanOrEqual(expected);
  // the solver itself: storeys with lobby on the ground, parking above it
  const sol = solveParking(d.storeys.map((s) => ({ ...s })), hotel, true);
  expect(sol.spaces).toBeGreaterThanOrEqual(sol.required);
});

test('coverage search satisfies A-5a, A-5b, A-3 and A-4 simultaneously (fire lane permeable off)', () => {
  for (const [site, t] of [
    [straightRoadSite(square(40), 8), tv1],
    [straightRoadSite(square(40), 8), hotel],
    [straightRoadSite(square(22, 30), 6), condo],
    [straightRoadSite(square(60, 45), 9), { ...condo, use: 'office' as const, unitSizeM2: 0, sellableShare: 0.8, heights: { ...condo.heights, typicalM: 3.8 } }],
  ] as const) {
    const d = lowRiseDesign(site, t, 'best');
    const open = d.totals.openSpaceM2;
    const largest = Math.max(...d.storeys.map((s) => s.grossM2));
    for (const r of ruleBuildingControlOpenSpace(site.areaM2, open, largest, t.use === 'condo')) expect(r.status, `${t.use} ${r.id}`).toBe('PASS');
    expect(rulePlanOSR('Y10', open, d.totals.grossM2).status, `${t.use} A-3`).toBe('PASS');
    expect(rulePermeable(open, open - d.totals.fireLaneM2, d.totals.fireLaneM2, false).status).toBe('PASS');
  }
});

test('user floors above best are not trimmed; storeys from 23 m up go red on a narrow soi (MR33 ข้อ 2)', () => {
  const d = lowRiseDesign(straightRoadSite(square(40), 8), tv1, 10);
  expect(d.storeys).toHaveLength(10);
  const red = d.storeys.filter((s) => s.status === 'over');
  expect(red.map((s) => s.storey.index)).toEqual([9, 10]);
  expect(red.every((s) => s.overRule === 'G-3')).toBe(true);
});
