/**
 * "Best" control values per strategy (spec 7.4): maximise legal gross area; ties go to fewer floors,
 * then the tower position nearer the back. The tower search runs coordinate-wise over the control
 * grid (position at the deepest tower, then depth at the best position) without the coverage search,
 * and is cached per site and inputs.
 */
import type { Site } from '../site/site';
import { lowRiseDesign } from './lowrise';
import { towerCore, towerCaps, TOWER_DEPTH_DEFAULT_M } from './tower';
import type { TypeInputs } from './types';

export type Strategy = 'tower-podium' | 'lowrise-podium' | 'lowrise-basement';
export interface DesignControls { floors?: number; towerPos?: number; towerDepthM?: number; podiumFloors?: number }

export const POS_STEP = 0.05;
export const DEPTH_MIN_M = 12;
export const DEPTH_MAX_M = 30;

const cache = new Map<string, Required<DesignControls>>();

function key(site: Site, strategy: Strategy, t: TypeInputs): string {
  return JSON.stringify([strategy, site.plot[0], site.areaForFarM2, site.edgeRoad, site.roads.map((r) => [r.road.id, r.width.rowForGates_m, r.width.rowForSetbacks_m, r.isPublic]), t]);
}

export function lowRiseInputs(strategy: Strategy, t: TypeInputs): TypeInputs {
  return { ...t, parkingPlacement: strategy === 'lowrise-basement' ? 'basement' : 'podium' };
}

export function bestControls(site: Site, strategy: Strategy, t: TypeInputs): Required<DesignControls> {
  const k = key(site, strategy, t);
  const hit = cache.get(k);
  if (hit) return hit;
  let out: Required<DesignControls>;
  if (strategy !== 'tower-podium') {
    const d = lowRiseDesign(site, lowRiseInputs(strategy, t), 'best');
    out = { floors: d.storeys.length, towerPos: 0, towerDepthM: TOWER_DEPTH_DEFAULT_M, podiumFloors: 0 };
  } else {
    // podium = ground storey plus the parking storeys the solver needs
    const probe = towerCore(site, t, { towerPos: 0, towerDepthM: DEPTH_MAX_M, podiumFloors: 0 }, false);
    const parkingStoreys = probe.storeys.filter((s, i) => i > 0 && s.use === 'parking').length;
    const P = Math.min(1 + parkingStoreys, Math.max(1, probe.storeys.length));
    const cap = towerCaps(site, t).m2;
    const score = (pos: number, depth: number): { gross: number; floors: number; pos: number } => {
      const d = towerCore(site, t, { towerPos: pos, towerDepthM: depth, podiumFloors: P }, false);
      return { gross: Math.min(cap, d.totals.grossM2), floors: d.bestFloors, pos };
    };
    const better = (a: { gross: number; floors: number; pos: number }, b: { gross: number; floors: number; pos: number }): boolean =>
      a.gross > b.gross + 0.5 || (Math.abs(a.gross - b.gross) <= 0.5 && (a.floors < b.floors || (a.floors === b.floors && a.pos < b.pos - 1e-9)));
    let bestPos = 0;
    let bestS = score(0, DEPTH_MAX_M);
    for (let i = 1; i <= Math.round(1 / POS_STEP); i++) {
      const pos = Math.round(i * POS_STEP * 100) / 100;
      const s = score(pos, DEPTH_MAX_M);
      if (better(s, bestS)) { bestS = s; bestPos = pos; }
    }
    let bestDepth = DEPTH_MAX_M;
    for (let dpt = DEPTH_MAX_M - 1; dpt >= DEPTH_MIN_M; dpt--) {
      const s = score(bestPos, dpt);
      if (better(s, bestS)) { bestS = s; bestDepth = dpt; }
    }
    const final = towerCore(site, t, { towerPos: bestPos, towerDepthM: bestDepth, podiumFloors: P }, true);
    out = { floors: final.bestFloors, towerPos: bestPos, towerDepthM: bestDepth, podiumFloors: Math.min(P, final.bestFloors) };
  }
  if (cache.size > 32) cache.delete(cache.keys().next().value as string);
  cache.set(k, out);
  return out;
}
