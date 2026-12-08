// Test helpers: real BMA data and plots placed beside named roads. Used by engine tests only.
import type { LonLat, XY } from '../types';
import { loadCityData, type CityData } from '../data/cityData';
import { fixture } from '../data/__fixtures__/fixture';
import { toLonLat } from '../geometry/frames';

let cached: CityData | null = null;
export function cityData(): CityData {
  if (cached === null) cached = loadCityData(fixture);
  return cached;
}

export function roadByName(d: CityData, part: string) {
  const r = d.roads.find((x) => x.name.includes(part));
  if (!r) throw new Error(`no road ${part}`);
  return r;
}

/** Longest straight segment of a road's centreline. */
export function longestSegment(d: CityData, part: string): [XY, XY] {
  let best: [XY, XY] | null = null;
  for (const l of roadByName(d, part).centreline) {
    for (let i = 0; i + 1 < l.length; i++) {
      if (!best || Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) > Math.hypot(best[1][0] - best[0][0], best[1][1] - best[0][1])) best = [l[i], l[i + 1]];
    }
  }
  return best!;
}

export interface BesideOpts { side: 'left' | 'right'; along?: number; depth?: number; gap?: number; at?: number }

/** A rectangle beside the road's longest segment: `along` × `depth`, its front edge `gap` m outside the ROW. */
export function rectBeside(d: CityData, part: string, o: BesideOpts): XY[] {
  const road = roadByName(d, part);
  const [a, b] = longestSegment(d, part);
  const along = o.along ?? 40, depth = o.depth ?? 40, gap = o.gap ?? 0.2, at = o.at ?? 0.5;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const s = o.side === 'left' ? 1 : -1;
  const nrm: XY = [-u[1] * s, u[0] * s];
  const c: XY = [a[0] + (b[0] - a[0]) * at, a[1] + (b[1] - a[1]) * at];
  const off = (road.registerRowM ?? 6) / 2 + gap;
  const p0: XY = [c[0] - (u[0] * along) / 2 + nrm[0] * off, c[1] - (u[1] * along) / 2 + nrm[1] * off];
  const p1: XY = [p0[0] + u[0] * along, p0[1] + u[1] * along];
  const p2: XY = [p1[0] + nrm[0] * depth, p1[1] + nrm[1] * depth];
  const p3: XY = [p0[0] + nrm[0] * depth, p0[1] + nrm[1] * depth];
  return [p0, p1, p2, p3];
}

export const toLL = (r: XY[]): LonLat[] => r.map((p) => toLonLat(p));

// ---------------------------------------------------------------------------
// Synthetic sites: plots whose edge 0 (y = 0) fronts a straight east-west road to the south.
// ---------------------------------------------------------------------------
import type { Ring } from '../types';
import type { RoadRecord } from '../data/cityData';
import type { Site, ResolvedRoad } from '../site/site';
import { resolveAnswer } from '../site/roads';
import { area as _area } from '../geometry/measure';

export const square = (w: number, h: number = w): Ring => [[0, 0], [w, 0], [w, h], [0, h]];

/** Site with edge 0 on a straight road of register ROW `rowM` (centreline at y = −rowM/2). */
export function straightRoadSite(ring: Ring, rowM: number, opts: { planAnnexRowM?: number; surveyed?: boolean } = {}): Site {
  const road: RoadRecord = {
    id: 'road', name: 'Test Soi', centreline: [[[-200, -rowM / 2], [ring.reduce((m, p) => Math.max(m, p[0]), 0) + 200, -rowM / 2]]],
    registerRowM: rowM, surfaceM: rowM - 2, layer: 1, ...(opts.planAnnexRowM ? { planAnnexRowM: opts.planAnnexRowM } : {}),
  };
  const answer = opts.surveyed ? { kind: 'survey' as const, rowM } : { kind: 'register' as const };
  const len = Math.hypot(ring[1][0] - ring[0][0], ring[1][1] - ring[0][1]);
  const rr: ResolvedRoad = { road, run: { edgeIdx: [0], lengthM: len }, allRuns: [{ edgeIdx: [0], lengthM: len }], answer, width: resolveAnswer(road, answer), isPublic: true };
  const a = _area([ring]);
  return {
    plot: [ring], areaM2: a, areaForFarM2: a, roads: [rr], governing: rr, governingNote: 'test', configuration: 'single',
    issues: [], unregisteredEdges: ring.map((_, i) => i).filter((i) => i > 0), edgeRoad: ring.map((_, i) => (i === 0 ? 'road' : null)), water: [],
  };
}
