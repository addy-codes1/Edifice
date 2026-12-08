import { test, expect } from 'vitest';
import { buildSite } from './site';
import { edgeKey } from './roads';
import { cityData, rectBeside, toLL, longestSegment } from '../testing/plots';
import type { XY } from '../types';

const d = cityData();
const ek6 = () => toLL(rectBeside(d, 'เอกมัย 6', { side: 'left' }));
const ek6Id = () => d.roads.find((r) => r.name.includes('เอกมัย 6'))!.id;

test('rejects plot crossing zone boundary with neighbour name', () => {
  // 30 m square on a vertex of the ย.10-8 east boundary (the 200 m line parallel to Pridi Banomyong)
  const [x, y] = [672289.6, 1516924.5];
  const sq: XY[] = [[x - 15, y - 15], [x + 15, y - 15], [x + 15, y + 15], [x - 15, y + 15]];
  const s = buildSite(toLL(sq), undefined, {}, d);
  const issue = s.issues.find((i) => i.code === 'outside-zone')!;
  expect(issue).toBeDefined();
  expect(issue.name).toBe('พ.๓-๓๑');
  expect(issue.message).toContain('พ.๓-๓๑');
  expect(issue.at).toBeDefined();
  expect(s.roads).toHaveLength(0);
  expect(s.governing).toBeNull();
});

test('rejects plot crossing a road band', () => {
  const [a, b] = longestSegment(d, 'เอกมัย 6');
  const c: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const sq: XY[] = [[c[0] - 15, c[1] - 15], [c[0] + 15, c[1] - 15], [c[0] + 15, c[1] + 15], [c[0] - 15, c[1] + 15]];
  const s = buildSite(toLL(sq), undefined, {}, d);
  const issue = s.issues.find((i) => i.code === 'crosses-road')!;
  expect(issue).toBeDefined();
  expect(issue.name).toContain('เอกมัย 6');
});

test('rejects too few corners, bow-ties and tiny plots', () => {
  const r = rectBeside(d, 'เอกมัย 6', { side: 'left' });
  expect(buildSite(toLL(r.slice(0, 2)), undefined, {}, d).issues[0].code).toBe('too-few-points');
  expect(buildSite(toLL([r[0], r[2], r[1], r[3]]), undefined, {}, d).issues[0].code).toBe('self-intersecting');
  expect(buildSite(toLL(rectBeside(d, 'เอกมัย 6', { side: 'left', along: 7, depth: 7 })), undefined, {}, d).issues[0].code).toBe('too-small');
});

test('40×40 plot fronting Soi Ekkamai 6 resolves register 12.0 m with paved-width warning', () => {
  const s = buildSite(ek6(), undefined, {}, d);
  expect(s.issues).toEqual([]);
  expect(s.areaM2).toBeCloseTo(1600, 3);
  expect(s.roads).toHaveLength(1);
  const r = s.roads[0];
  expect(r.road.name).toContain('เอกมัย 6');
  expect(r.run.lengthM).toBeCloseTo(40, 3);
  expect(r.width.source).toBe('bma-register');
  expect(r.width.rowForGates_m).toBe(12);
  expect(r.width.warnings.some((w) => w.includes('paved width'))).toBe(true);
  expect(s.governing?.road.id).toBe(r.road.id);
  expect(s.configuration).toBe('single');
});

test('unsure answer with rowOffsetM −2 gives gate width 10.0', () => {
  const s = buildSite(ek6(), undefined, { [ek6Id()]: { kind: 'unsure' } }, d, -2);
  expect(s.roads[0].width.rowForGates_m).toBe(10);
  // the offset only applies to roads answered "not sure"
  expect(buildSite(ek6(), undefined, {}, d, -2).roads[0].width.rowForGates_m).toBe(12);
  // a survey overrides the register
  expect(buildSite(ek6(), undefined, { [ek6Id()]: { kind: 'survey', rowM: 9.4 } }, d).roads[0].width.rowForGates_m).toBe(9.4);
});

test('Soi Charoen Chai plot: gates 10 m, setbacks 16 m, shift 3 m', () => {
  const s = buildSite(toLL(rectBeside(d, 'เอกมัย 12', { side: 'left' })), undefined, {}, d);
  expect(s.issues).toEqual([]);
  const w = s.roads[0].width;
  expect(w.rowForGates_m).toBe(10);
  expect(w.rowForSetbacks_m).toBe(16);
  expect(w.wideningShiftIntoPlot_m).toBeCloseTo(3, 9);
});

test('deed area overrides FAR area (I-25)', () => {
  const s = buildSite(ek6(), 1_650, {}, d);
  expect(s.areaM2).toBeCloseTo(1600, 3);
  expect(s.areaForFarM2).toBe(1_650);
  expect(buildSite(ek6(), undefined, {}, d).areaForFarM2).toBeCloseTo(1600, 3);
});

test('edge near an unregistered lane is listed in unregisteredEdges and is not frontage unless answered public', () => {
  const s = buildSite(ek6(), undefined, {}, d);
  expect(s.unregisteredEdges).toEqual([1, 2, 3]);
  expect(s.edgeRoad[1]).toBeNull();
  const no = buildSite(ek6(), undefined, { [edgeKey(1)]: { kind: 'notPublic' } }, d);
  expect(no.roads).toHaveLength(1);
  const yes = buildSite(ek6(), undefined, { [edgeKey(1)]: { kind: 'public', rowM: 6 } }, d);
  expect(yes.roads).toHaveLength(2);
  const lane = yes.roads.find((r) => r.road.id === edgeKey(1))!;
  expect(lane.width.rowForGates_m).toBe(6);
  expect(yes.edgeRoad[1]).toBe(edgeKey(1));
  expect(yes.configuration).toBe('corner');
  // corner of a 12 m and a 6 m road, 40 m along the narrower: the wider road governs (MR55 ข้อ 46)
  expect(yes.governing?.road.name).toContain('เอกมัย 6');
});

test('frontage is found on a long straight road segment whose vertices are far from a small plot', () => {
  const s = buildSite(toLL(rectBeside(d, 'เอกมัย 6', { side: 'left', along: 12, depth: 20 })), undefined, {}, d);
  expect(s.issues).toEqual([]);
  expect(s.roads.map((r) => r.road.name).join()).toContain('เอกมัย 6');
});
