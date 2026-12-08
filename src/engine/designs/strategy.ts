/**
 * The adaptive design pair (spec D12) and the per-design entry point.
 * Governing ROW ≥ 10 m and G-3 passes: A = tower on podium, B = low-rise block (podium parking).
 * Otherwise: A = low-rise block with podium parking, B = low-rise block with basement parking.
 */
import type { Site } from '../site/site';
import { highRiseAvailability, type Regime } from '../envelope/allowed';
import { lowRiseDesign } from './lowrise';
import { towerCore } from './tower';
import { bestControls, lowRiseInputs, DEPTH_MAX_M, DEPTH_MIN_M, POS_STEP, type DesignControls, type Strategy } from './best';
import type { DesignStorey, DesignTotals, GeneratedDesign, TypeInputs } from './types';
import type { AllowedStorey } from '../envelope/allowed';

export type { Strategy, DesignControls };
export { bestControls };

export interface Design {
  id: 'A' | 'B';
  strategy: Strategy;
  regime: Regime;
  storeys: DesignStorey[];
  basement: DesignStorey[];
  totals: DesignTotals;
  controls: Required<DesignControls>;
  best: Required<DesignControls>;
  legalRange: { floors: [number, number]; podiumFloors?: [number, number] };
  notes: string[];
  envelope: AllowedStorey[];
  capRule: string | null;
  capM2: number;
}

export function pickStrategies(site: Site): [Strategy, Strategy] {
  const g = site.governing;
  if (g && (g.width.rowForGates_m ?? 0) >= 10 - 1e-6 && highRiseAvailability(site).ok) return ['tower-podium', 'lowrise-podium'];
  return ['lowrise-podium', 'lowrise-basement'];
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Clamp user controls into the grid and legal ranges (floors up to legal max + 5). */
export function clampControls(c: DesignControls, best: Required<DesignControls>): Required<DesignControls> {
  const floors = c.floors === undefined ? best.floors : clamp(Math.round(c.floors), 1, Math.max(1, best.floors) + 5);
  return {
    floors,
    towerPos: c.towerPos === undefined ? best.towerPos : clamp(Math.round(c.towerPos / POS_STEP) * POS_STEP, 0, 1),
    towerDepthM: c.towerDepthM === undefined ? best.towerDepthM : clamp(Math.round(c.towerDepthM), DEPTH_MIN_M, DEPTH_MAX_M),
    podiumFloors: c.podiumFloors === undefined ? best.podiumFloors : clamp(Math.round(c.podiumFloors), 0, floors),
  };
}

// designs are memoised so moving one design's control does not recompute the other
const memo = new Map<string, Design>();
function memoKey(site: Site, strategy: Strategy, t: TypeInputs, c: DesignControls, id: string): string {
  return JSON.stringify([id, strategy, site.plot[0], site.areaForFarM2, site.edgeRoad, site.roads.map((r) => [r.road.id, r.width.rowForGates_m, r.width.rowForSetbacks_m, r.width.wideningShiftIntoPlot_m, r.isPublic]), t, c]);
}

export function designFor(site: Site, strategy: Strategy, t: TypeInputs, c: DesignControls, id: 'A' | 'B'): Design {
  const k = memoKey(site, strategy, t, c, id);
  const hit = memo.get(k);
  if (hit) return hit;
  const d = computeDesign(site, strategy, t, c, id);
  if (memo.size > 16) memo.delete(memo.keys().next().value as string);
  memo.set(k, d);
  return d;
}

function computeDesign(site: Site, strategy: Strategy, t: TypeInputs, c: DesignControls, id: 'A' | 'B'): Design {
  const best = bestControls(site, strategy, t);
  const controls = clampControls(c, best);
  const atBest = c.floors === undefined || controls.floors === best.floors;
  let g: GeneratedDesign;
  if (strategy === 'tower-podium') {
    const same = controls.towerPos === best.towerPos && controls.towerDepthM === best.towerDepthM && controls.podiumFloors === best.podiumFloors;
    g = towerCore(site, t, { towerPos: controls.towerPos, towerDepthM: controls.towerDepthM, podiumFloors: controls.podiumFloors, floors: atBest && same ? undefined : controls.floors });
  } else {
    g = lowRiseDesign(site, lowRiseInputs(strategy, t), atBest ? 'best' : controls.floors);
  }
  return {
    id, strategy, regime: g.regime, storeys: g.storeys, basement: g.basement, totals: g.totals, controls: { ...controls, floors: atBest ? g.storeys.length || controls.floors : controls.floors },
    best, legalRange: { floors: [1, Math.max(1, best.floors)], ...(strategy === 'tower-podium' ? { podiumFloors: [0, Math.max(0, best.floors)] as [number, number] } : {}) },
    notes: g.notes, envelope: g.envelope, capRule: g.capRule, capM2: g.capM2,
  };
}
