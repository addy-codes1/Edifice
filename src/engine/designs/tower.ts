/**
 * Tower on podium (high-rise regime, spec 7.4).
 * - Podium storeys 1..P: allowed(k) (already inside the 6 m ring, MR33 ข้อ 3/4) cut back by the
 *   coverage search.
 * - Tower: the largest road-aligned rectangle of depth ≤ D at position t inside the plate of the
 *   lowest tower storey; each tower storey = rectangle ∩ allowed(k), so storeys step back where the
 *   height-vs-road plane bites.
 * - Best floors: the fewest that reach the binding cap, top storey trimmed onto it.
 */
import type { MultiPolygon, XY } from '../types';
import type { Site } from '../site/site';
import { allowedStoreys, highRiseAvailability, storeySpecs, HIGH_RISE_RING_M, type AllowedStorey } from '../envelope/allowed';
import { area } from '../geometry/measure';
import { difference, intersection, offset } from '../geometry/clip';
import { fitAlignedRect } from '../geometry/fit';
import { ZONES, T } from '../rules/rubric';
import { coverageSearch } from './shape';
import { solveParking } from './parking';
import { emptyDesign, farCapM2, limitedByFor, markOver, markUnitsOver, openSpaceShare, trimToTotal, trimToUnits, useLimit, ZONE } from './lowrise';
import type { DesignStorey, DesignTotals, GeneratedDesign, TypeInputs } from './types';

export const TOWER_GROUND_M = 4.5;
export const TOWER_DEPTH_DEFAULT_M = 20;
export const MAX_STOREYS = 120;
/** A tower position "fits" when its rectangle spans at least half the plate's width along the road. */
export const TOWER_MIN_WIDTH_SHARE = 0.5;

export interface TowerControls { floors?: number; towerPos: number; towerDepthM: number; podiumFloors: number }

/** Unit vector along the governing frontage, in ring order (road on its right). Falls back to the longest edge. */
export function towerAxis(site: Site): XY {
  const ring = site.plot[0];
  const n = ring.length;
  const run = site.governing?.run;
  let a: XY, b: XY;
  if (run) {
    a = ring[run.edgeIdx[0]];
    b = ring[(run.edgeIdx[run.edgeIdx.length - 1] + 1) % n];
  } else {
    let best = 0, bl = -1;
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(ring[(i + 1) % n][0] - ring[i][0], ring[(i + 1) % n][1] - ring[i][1]);
      if (l > bl + 1e-9) { bl = l; best = i; }
    }
    a = ring[best];
    b = ring[(best + 1) % n];
  }
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

export function towerCaps(site: Site, t: TypeInputs): { id: string; m2: number } {
  const caps: { id: string; m2: number }[] = [{ id: 'A-1', m2: farCapM2(site, t) }, { id: 'A-2', m2: 10 * site.areaForFarM2 }];
  const lim = useLimit(site, t);
  if (lim && 'maxM2' in lim) caps.push({ id: lim.id, m2: lim.maxM2 });
  const gov = Math.max(0, ...site.roads.filter((r) => r.isPublic).map((r) => r.width.rowForGates_m ?? 0));
  if (gov < 18 - 1e-6) caps.push({ id: 'G-3', m2: T.HR_ROAD_SPLIT_M2 });
  return caps.reduce((a, b) => (b.m2 < a.m2 - 1e-9 ? b : a));
}

// small cache of high-rise envelopes: the best search and the final design share them
const envCache = new Map<string, AllowedStorey[]>();
function siteKey(site: Site): string {
  return JSON.stringify([site.plot[0], site.edgeRoad, site.roads.map((r) => [r.road.id, r.width.rowForSetbacks_m, r.width.wideningShiftIntoPlot_m, r.isPublic]), site.governing?.road.id, site.water.length]);
}
export function towerEnvelope(site: Site, t: TypeInputs, n: number): AllowedStorey[] {
  const h = { ...t.heights, groundM: t.towerGroundM ?? TOWER_GROUND_M };
  const key = siteKey(site) + JSON.stringify(h) + ':' + n;
  const hit = envCache.get(key);
  if (hit) return hit;
  const specs = storeySpecs(n, Array(n).fill('other'), h);
  const env = allowedStoreys(site, 'high-rise', specs, (specs[n - 1]?.topM ?? 0) + h.parapetM);
  if (envCache.size > 16) envCache.delete(envCache.keys().next().value as string);
  envCache.set(key, env);
  return env;
}

function blank(e: AllowedStorey, plate: MultiPolygon): DesignStorey {
  return { storey: e.storey, use: 'residential', plate, grossM2: area(plate), sellableM2: 0, units: 0, parkingM2: 0, spaces: 0, limitedBy: 'none', status: 'ok' };
}

export interface TowerResult extends GeneratedDesign {
  /** Floors the best rule picked (fewest reaching the cap, else the last non-empty storey). */
  bestFloors: number;
  clamped: boolean;
}

/**
 * Builds the tower design for fixed position, depth and podium floors. `floors` undefined = best
 * floors with the top storey trimmed onto the cap. `coverage` false skips the open-space search
 * (used by the coarse best search).
 */
export function towerCore(site: Site, t: TypeInputs, c: TowerControls, coverage = true): TowerResult {
  const empty = (note: string): TowerResult => ({ ...emptyDesign('high-rise', [note]), bestFloors: 0, clamped: false });
  if (site.issues.length > 0) return empty('invalid-plot');
  if (!highRiseAvailability(site).ok) return empty('no-tower-road');
  const cap = towerCaps(site, t);
  const smallestUseful = 40;
  const nEnv = Math.min(MAX_STOREYS, c.floors ?? Math.max(c.podiumFloors + 1, Math.ceil(cap.m2 / smallestUseful)));
  let env = towerEnvelope(site, t, Math.min(nEnv, 60));
  if (nEnv > 60 && env.length && env[env.length - 1].areaM2 > 1) env = towerEnvelope(site, t, nEnv);
  if (env.length === 0 || env[0].areaM2 < 1) return empty('nothing-buildable');
  const P = Math.max(0, Math.min(c.podiumFloors, env.length));
  const towerBase = env[Math.min(P, env.length - 1)].plate;
  const axis = towerAxis(site);
  const rect = fitAlignedRect(towerBase, axis, c.towerDepthM, c.towerPos, 0.5, TOWER_MIN_WIDTH_SHARE);
  const notes: string[] = [];
  let clamped = false;
  if (rect && c.towerDepthM >= 4) {
    const target = fitAlignedRect(towerBase, axis, c.towerDepthM, c.towerPos, 1e9, TOWER_MIN_WIDTH_SHARE); // exact position only
    if (!target || Math.abs(area([target]) - area([rect])) > 1e-3 || target.some((p, i) => Math.hypot(p[0] - rect[i][0], p[1] - rect[i][1]) > 0.01)) {
      clamped = true;
      notes.push('tower-clamped');
    }
  }
  const rectMP: MultiPolygon = rect ? [[rect]] : [];
  if (!rect && P < env.length) notes.push('no-tower-fit');

  const groundBase = P >= 1 ? env[0].plate : intersection(rectMP, env[0].plate);
  const r = openSpaceShare(t);
  const osr = ZONES[ZONE].osr as number;
  const best = c.floors === undefined;
  // storeys the height plane does not touch share one plate object, so intersections are cached by plate
  const rectCut = new Map<MultiPolygon, MultiPolygon>();
  const towerPlate = (e: AllowedStorey): MultiPolygon => {
    let v = rectCut.get(e.plate);
    if (!v) { v = intersection(rectMP, e.plate); rectCut.set(e.plate, v); }
    return v;
  };
  const rectA0 = rect ? area([rect]) : 0;
  const stack = (fp: MultiPolygon): DesignStorey[] => {
    const out: DesignStorey[] = [];
    const fpCut = new Map<MultiPolygon, MultiPolygon>();
    const onFp = (m: MultiPolygon): MultiPolygon => {
      let v = fpCut.get(m);
      if (!v) { v = intersection(fp, m); fpCut.set(m, v); }
      return v;
    };
    // when the footprint holds the whole tower rectangle, tower storeys need no footprint cut
    const towerInFp = rect !== null && Math.abs(area(onFp(rectMP)) - rectA0) < 1e-3;
    let cum = 0;
    for (let k = 0; k < env.length; k++) {
      const e = env[k];
      const plate = k < P ? onFp(e.plate) : towerInFp ? towerPlate(e) : onFp(towerPlate(e));
      const s = blank(e, plate);
      out.push(s);
      cum += s.grossM2;
      if (best ? cum >= cap.m2 - 1e-6 : out.length >= (c.floors as number)) break;
      if (best && k >= P && s.grossM2 < 1) { out.pop(); break; }
    }
    return out;
  };
  let fireLane = 0;
  const laneOf = (fp: MultiPolygon): number => Math.max(0, area(intersection(offset(fp, HIGH_RISE_RING_M), site.plot.length ? [site.plot] : [])) - area(fp));
  let slack = { a5: 0, a3: 0, a4: 0 };
  const ok = (fp: MultiPolygon): boolean => {
    const st = stack(fp);
    const total = st.reduce((a, s) => a + s.grossM2, 0);
    const largest = st.reduce((m, s) => Math.max(m, s.grossM2), 0);
    const fpA = area(fp);
    const open = site.areaM2 - fpA;
    const gfa = best ? Math.min(total, cap.m2) : total;
    const lane = t.fireLanePermeable ? 0 : laneOf(fp);
    slack = { a5: open - Math.max(r * site.areaM2, r * largest), a3: open - osr * gfa, a4: open - lane - 0.5 * open };
    return slack.a5 >= -1e-6 && slack.a3 >= -1e-6 && slack.a4 >= -1e-6;
  };
  const fp = coverage ? coverageSearch(site, groundBase, ok).footprint : groundBase;
  ok(fp);
  const coverageRule = slack.a4 <= Math.min(slack.a3, slack.a5) ? 'A-4' : slack.a3 < slack.a5 ? 'A-3' : 'A-5';
  fireLane = t.fireLanePermeable ? laneOf(fp) : laneOf(fp);
  let storeys = stack(fp);
  const bestFloors = storeys.length;

  const sol = solveParking(storeys, t, true);
  storeys = sol.storeys;
  let required = sol.required;
  let capRule: string | null = null;
  const total = storeys.reduce((a, s) => a + s.grossM2, 0);
  if (best && total > cap.m2 + 1e-6) {
    storeys = trimToTotal(site, storeys, cap.m2, cap.id, t, 'podium');
    capRule = cap.id;
    required = solveParking(storeys, t, true).required;
  }
  const lim = useLimit(site, t);
  if (best && lim && 'maxUnits' in lim) {
    const trimmed = trimToUnits(site, storeys, lim.maxUnits, lim.id, t, 'podium');
    if (trimmed) { storeys = trimmed; capRule = lim.id; required = solveParking(storeys, t, true).required; }
  }
  const rectA = rect ? area([rect]) : 0;
  storeys = storeys.map((s, k) => {
    if (s.limitedBy !== 'none') return s;
    const e = env[k];
    if (k < P || !rect) return { ...s, limitedBy: limitedByFor(e, [{ id: coverageRule, m2: Math.max(0, e.areaM2 - s.grossM2) }]) };
    const ruleLoss = Math.max(0, rectA - s.grossM2);
    return { ...s, limitedBy: ruleLoss > 0.5 ? limitedByFor(e, [{ id: coverageRule, m2: Math.max(0, area(intersection(rectMP, e.plate)) - s.grossM2) }]) : 'TOWER' };
  });
  if (!best) {
    storeys = markOver(storeys, 0, cap.m2, cap.id, null);
    if (lim && 'maxUnits' in lim) storeys = markUnitsOver(storeys, lim.maxUnits, lim.id);
  }

  const top = storeys.length ? storeys[storeys.length - 1].storey.topM : 0;
  const fpA = storeys.length ? storeys[0].grossM2 : 0;
  const open = site.areaM2 - fpA;
  const totals: DesignTotals = {
    grossM2: storeys.reduce((a, s) => a + s.grossM2, 0),
    sellableM2: storeys.reduce((a, s) => a + s.sellableM2, 0),
    units: storeys.reduce((a, s) => a + s.units, 0),
    parkingSpaces: storeys.reduce((a, s) => a + s.spaces, 0),
    parkingRequired: required,
    roofDeckM: top, topM: top + (storeys.length ? t.heights.parapetM : 0),
    footprintM2: fpA, openSpaceM2: open, permeableNeededM2: 0.5 * open, fireLaneM2: t.fireLanePermeable ? 0 : fireLane,
  };
  return { regime: 'high-rise', storeys, basement: [], totals, envelope: env.slice(0, storeys.length), capRule, capM2: cap.m2, notes, bestFloors: best ? storeys.length : bestFloors, clamped };
}

/** Podium storeys must stay out of the 6 m ring: for tests and the rule overlay. */
export function outsideRing(site: Site, plate: MultiPolygon): number {
  return area(difference(plate, offset([site.plot], -HIGH_RISE_RING_M)));
}
