import { test, expect } from 'vitest';
import { evaluate } from './evaluate';
import { ruleText } from './rules/ruleText';
import { defaultState, defaultInputs } from '../state/defaults';
import type { AppState } from '../state/schema';
import { cityData, rectBeside, toLL, roadByName } from './testing/plots';
import { buildSite } from './site/site';
import { difference } from './geometry/clip';
import { area } from './geometry/measure';
import { toLonLat } from './geometry/frames';
import type { LonLat, XY } from './types';

const d = cityData();
const stateFor = (lonlat: LonLat[], patch: Partial<AppState> = {}): AppState => ({ ...defaultState, plot: { lonlat }, ...patch });
const ek6 = stateFor(toLL(rectBeside(d, 'เอกมัย 6', { side: 'left' })));
const ek10 = stateFor(toLL(rectBeside(d, 'เอกมัย 10', { side: 'left' })));
const thonglo = stateFor(toLL(rectBeside(d, 'สุขุมวิท 55', { side: 'right', along: 50, depth: 60 })));
const charoenchai = stateFor(toLL(rectBeside(d, 'เอกมัย 12', { side: 'left', depth: 50 })));

test('tiny strip plot yields nothing-buildable banner and empty designs', () => {
  const e = evaluate(stateFor(toLL(rectBeside(d, 'เอกมัย 6', { side: 'left', along: 6, depth: 30 }))), d);
  expect(e.site.issues).toEqual([]);
  expect(e.banners.map((b) => b.kind)).toContain('nothing-buildable');
  expect(e.designs).toHaveLength(2);
  for (const x of e.designs) expect(x.totals.grossM2).toBe(0);
  expect(e.headline).toBeNull();
});

test('switching type clamps controls into the new legal range', () => {
  const condo = evaluate({ ...thonglo, controls: { A: { floors: 25 }, B: {} } }, d);
  expect(condo.designs[0].controls.floors).toBe(25);
  const hotelState: AppState = { ...thonglo, type: 'hotel', inputs: defaultInputs('hotel'), controls: { A: { floors: 25 }, B: {} } };
  const hotel = evaluate(hotelState, d);
  const a = hotel.designs[0];
  expect(a.controls.floors).toBeLessThanOrEqual(a.legalRange.floors[1] + 5);
  const within = evaluate({ ...hotelState, controls: { A: { floors: a.legalRange.floors[1] }, B: {} } }, d);
  expect(within.designs[0].storeys.some((s) => s.status === 'over')).toBe(false);
  // huge values clamp to legal max + 5
  const big = evaluate({ ...hotelState, controls: { A: { floors: 400, towerPos: 7, towerDepthM: 99 }, B: {} } }, d).designs[0];
  expect(big.controls.floors).toBe(big.legalRange.floors[1] + 5);
  expect(big.controls.towerPos).toBe(1);
  expect(big.controls.towerDepthM).toBe(30);
});

test('red floors: cumulative cap from the bottom; 23 m red on narrow soi names MR33 ข้อ 2', () => {
  const e = evaluate({ ...ek10, controls: { A: { floors: 10 }, B: {} } }, d);
  const a = e.designs[0];
  expect(a.strategy).toBe('lowrise-podium');
  const red = a.storeys.filter((s) => s.status === 'over');
  expect(red.length).toBeGreaterThan(0);
  expect(red[0].storey.topM).toBeGreaterThanOrEqual(23);
  expect(red.every((s) => s.overRule === 'G-3')).toBe(true);
  expect(ruleText['G-3'].clause).toContain('MR33 ข้อ 2');
  // cumulative cap on a tower: floors above best go red from the first that crosses the cap
  const t = evaluate(thonglo, d).designs[0];
  const over = evaluate({ ...thonglo, controls: { A: { floors: t.controls.floors + 2 }, B: {} } }, d).designs[0];
  const firstRed = over.storeys.findIndex((s) => s.status === 'over');
  let cum = 0;
  for (let i = 0; i < firstRed; i++) cum += over.storeys[i].grossM2;
  expect(cum).toBeLessThanOrEqual(over.capM2 + 0.5);
  expect(cum + over.storeys[firstRed].grossM2).toBeGreaterThan(over.capM2);
  expect(over.storeys.slice(firstRed).every((s) => s.status === 'over' && s.overRule === 'A-1')).toBe(true);
});

test('regime-change banner when a low-rise on ROW 12 is pushed past 23 m, and storeys thin (6 m ring)', () => {
  const base = evaluate(ek6, d).designs[1];
  expect(base.strategy).toBe('lowrise-podium');
  const pushed = evaluate({ ...ek6, controls: { A: {}, B: { floors: base.controls.floors + 2 } } }, d);
  const b = pushed.designs[1];
  expect(b.regime).toBe('high-rise');
  expect(pushed.banners.map((x) => x.kind)).toContain('regime-change');
  expect(b.storeys[2].grossM2).toBeLessThan(base.storeys[2].grossM2 - 100);
});

test('totals row equals headline exactly for every sample plot', () => {
  for (const st of [ek6, ek10, thonglo, charoenchai]) {
    const e = evaluate(st, d);
    expect(e.headline).not.toBeNull();
    const h = e.headline!;
    const des = e.designs.find((x) => x.id === h.designId)!;
    const rowSum = des.storeys.reduce((a, s) => a + s.grossM2, 0) + des.basement.reduce((a, s) => a + s.grossM2, 0);
    expect(rowSum).toBe(des.totals.grossM2);
    expect(h.maxGrossM2).toBe(des.totals.grossM2);
    expect(h.count).toBe(des.totals.units);
  }
});

test('unsure answer produces alt evaluation and survey-required banner; checklist uses the restrictive run', () => {
  const id = roadByName(d, 'เอกมัย 6').id;
  const e = evaluate({ ...ek6, roads: { [id]: { kind: 'unsure' } } }, d);
  expect(e.alt).toBeDefined();
  expect(e.site.roads[0].width.rowForGates_m).toBe(12);
  expect(e.alt!.site.roads[0].width.rowForGates_m).toBe(10);
  expect(e.banners.map((b) => b.kind)).toContain('survey-required');
  expect(e.checks).toBe(e.alt!.checks);
  // at 12 m vs 10 m the pair is the same here (both allow a tower), but the narrower run is no more generous
  expect(e.alt!.designs[0].totals.grossM2).toBeLessThanOrEqual(e.designs[0].totals.grossM2 + 0.5);
  expect(evaluate(ek6, d).alt).toBeUndefined();
});

test('evaluate is deterministic: identical JSON on repeat; 1 cm vertex nudge changes no storey by > 1%', () => {
  const a = JSON.stringify(evaluate(charoenchai, d));
  const b = JSON.stringify(evaluate(structuredClone(charoenchai), d));
  expect(b).toBe(a);
  const ring = rectBeside(d, 'เอกมัย 12', { side: 'left', depth: 50 });
  const nudged: XY[] = ring.map((p, i) => (i === 2 ? [p[0] + 0.01, p[1] + 0.01] : p));
  const e0 = evaluate(charoenchai, d);
  const e1 = evaluate(stateFor(nudged.map((p) => toLonLat(p))), d);
  for (let k = 0; k < 2; k++) {
    const s0 = e0.designs[k].storeys, s1 = e1.designs[k].storeys;
    expect(s1.length).toBe(s0.length);
    // a storey trimmed onto a whole-building cap absorbs the cap's own change (8 × Δplot area), so it
    // is held to 1% of the total; every other storey to 1% of itself
    s0.forEach((s, i) => {
      const trimmed = s.limitedBy === e0.designs[k].capRule;
      const tol = 0.01 * (trimmed ? e0.designs[k].totals.grossM2 : Math.max(s.grossM2, 1));
      expect(Math.abs(s1[i].grossM2 - s.grossM2), `design ${k} storey ${i + 1}`).toBeLessThanOrEqual(tol);
    });
  }
});

test('evaluate under 30 ms for a 40-storey tower (median of 20 runs)', async () => {
  const { towerCore } = await import('./designs/tower');
  const deep = stateFor(toLL(rectBeside(d, 'เอกมัย 6', { side: 'left', along: 40, depth: 50 })));
  const first = evaluate(deep, d); // warms the best-controls cache, as the app does once per plot
  const tallest = first.designs[0].legalRange.floors[1] + 5; // the floors control stops at legal max + 5
  expect(tallest).toBeGreaterThanOrEqual(35);
  const times: number[] = [];
  for (let i = 0; i < 20; i++) {
    const st = { ...deep, controls: { A: { floors: tallest - (i % 3), towerPos: (i % 5) * 0.05 }, B: { floors: 1 + (i % 5) } } };
    const t0 = performance.now();
    const e = evaluate(st, d);
    times.push(performance.now() - t0);
    expect(e.designs[0].storeys.length).toBe(tallest - (i % 3));
  }
  times.sort((x, y) => x - y);
  expect(times[10]).toBeLessThan(30);
  // the engine itself at 40 storeys
  const site = first.site;
  const t40: number[] = [];
  for (let i = 0; i < 20; i++) {
    const t0 = performance.now();
    const r = towerCore(site, { ...deep.inputs }, { floors: 40, towerPos: (i % 5) * 0.05, towerDepthM: 20 + (i % 3), podiumFloors: 4 });
    t40.push(performance.now() - t0);
    expect(r.storeys.length).toBe(40);
  }
  t40.sort((x, y) => x - y);
  expect(t40[10]).toBeLessThan(30);
});

test('playthrough steps follow spec 6.10 order and removedM2 sums to plot·storeys − allowed', () => {
  for (const st of [ek6, thonglo, ek10]) {
    const e = evaluate(st, d);
    const order = ['E-1', 'E-2', 'E-3', 'CHAMFER', 'E-4', 'SLIVER', 'A-3/A-5', 'TOTALS'];
    const cuts = e.playthrough.map((p) => p.cut as string);
    expect(cuts).toEqual(order.filter((c) => cuts.includes(c)));
    expect(cuts.slice(-2)).toEqual(['A-3/A-5', 'TOTALS']);
    const des = e.designs.find((x) => x.id === (e.headline?.designId ?? 'A'))!;
    const env = des.envelope;
    const envSteps = e.playthrough.filter((p) => !['A-3/A-5', 'TOTALS'].includes(p.cut as string)).reduce((a, p) => a + p.removedM2, 0);
    const expected = e.site.areaM2 * env.length - env.reduce((a, x) => a + x.areaM2, 0);
    expect(envSteps).toBeCloseTo(expected, 0);
  }
});

test('property: 200 seeded random valid plots inside ย.10-8 — storeys inside plot, best designs pass all gates, no over storeys at best', () => {
  let seed = 42;
  const rnd = (): number => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const z = d.zone[0];
  const xs = z.map((p) => p[0]), ys = z.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let valid = 0, attempts = 0;
  while (valid < 200 && attempts < 20_000) {
    attempts++;
    const c: XY = [x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0)];
    const target = 400 + rnd() * 3600;
    let ring: XY[];
    if (rnd() < 0.5) {
      // convex: 4–7 corners on an ellipse
      const n = 4 + Math.floor(rnd() * 4), rot = rnd() * Math.PI, asp = 0.6 + rnd() * 0.8;
      const r = Math.sqrt(target / Math.PI);
      ring = Array.from({ length: n }, (_, i) => { const a = rot + (2 * Math.PI * i) / n; return [c[0] + r * asp * Math.cos(a), c[1] + (r / asp) * Math.sin(a)] as XY; });
    } else {
      // concave L
      const w = Math.sqrt(target / 0.75), rot = rnd() * Math.PI, cs = Math.cos(rot), sn = Math.sin(rot);
      const L: XY[] = [[0, 0], [w, 0], [w, w / 2], [w / 2, w / 2], [w / 2, w], [0, w]];
      ring = L.map(([x, y]) => [c[0] + x * cs - y * sn, c[1] + x * sn + y * cs] as XY);
    }
    const lonlat = ring.map((p) => toLonLat(p));
    if (buildSite(lonlat, undefined, {}, d).issues.length > 0) continue;
    valid++;
    const e = evaluate(stateFor(lonlat), d);
    for (const des of e.designs) {
      for (const s of des.storeys) {
        expect(area(difference(s.plate, e.site.plot.length ? [e.site.plot] : [])), 'storey inside plot').toBeLessThan(0.05);
        expect(s.status, `seed plot ${valid} ${des.strategy} storey ${s.storey.index}`).toBe('ok');
      }
    }
    for (const c2 of e.checks) for (const g of c2.gates) expect(g.status, `${g.id} ${g.note ?? ''}`).not.toBe('FAIL');
  }
  expect(valid).toBe(200);
}, 600_000);

test('every rule id emitted by checkDesign has a ruleText entry', () => {
  const ids = new Set<string>();
  for (const st of [ek6, ek10, thonglo, charoenchai, { ...ek6, type: 'hotel' as const, inputs: { ...defaultInputs('hotel'), shopsM2: 400, supermarketM2: 400 } }]) {
    const e = evaluate(st, d);
    for (const c of e.checks) for (const g of [...c.gates, ...c.shape, ...c.totals, ...c.headsUp]) ids.add(g.id);
    for (const des of e.designs) for (const s of des.storeys) { ids.add(s.limitedBy); if (s.overRule) ids.add(s.overRule); }
  }
  ids.delete('none');
  for (const id of ids) expect(ruleText[id], id).toBeDefined();
});

test('a hotel on a soi under 12 m stays within 80 rooms (PLAN ข้อ 17 (8)) and an office within 10,000 m²', () => {
  for (const st of [ek10, charoenchai]) {
    const hotel = evaluate({ ...st, type: 'hotel', inputs: defaultInputs('hotel') }, d);
    expect(hotel.headline, 'a legal hotel exists').not.toBeNull();
    for (const des of hotel.designs) expect(des.totals.units).toBeLessThanOrEqual(80);
    for (const c of hotel.checks) expect(c.gates.find((g) => g.id === 'A-9c')?.status ?? 'PASS').toBe('PASS');
    const office = evaluate({ ...st, type: 'office', inputs: defaultInputs('office') }, d);
    for (const des of office.designs) expect(des.totals.grossM2).toBeLessThanOrEqual(10_000 + 0.01);
  }
  // pushing a hotel's floors past the limit turns the extra rooms red
  const pushed = evaluate({ ...ek10, type: 'hotel', inputs: defaultInputs('hotel'), controls: { A: { floors: 7 }, B: {} } }, d).designs[0];
  if (pushed.storeys.reduce((a, s) => a + s.units, 0) > 80) expect(pushed.storeys.some((s) => s.overRule === 'A-9c')).toBe(true);
});
