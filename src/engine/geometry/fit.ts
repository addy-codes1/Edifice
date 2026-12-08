/**
 * Plot-shape analysis: frontage runs, the road-aligned tower rectangle, the 12 m access corridor
 * and corner chamfers. Deterministic: fixed grids and fixed tie-breaks only.
 */
import type { MultiPolygon, Polygon, Ring, XY } from '../types';
import { angleBetween, area, distToSegment, signedArea } from './measure';
import { bufferPolyline, difference, intersection, offset, unionAll } from './clip';

/** Edge midpoint must lie within ROW/2 + this of the centreline (Global Constraints). */
export const FRONTAGE_TOL_M = 1.5;
/** Edge must be within this many degrees of parallel to the road. */
export const FRONTAGE_MAX_ANGLE_DEG = 20;
/** Narrowest tower rectangle (either side) the generator will place. */
export const MIN_RECT_SIDE_M = 4;

export interface FrontageRun {
  edgeIdx: number[];
  lengthM: number;
}

function edgeLen(a: XY, b: XY): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/** The centreline segment nearest to p, across all parts. */
function nearestSegment(p: XY, centreline: XY[][]): { d: number; seg: [XY, XY] | null } {
  let best = { d: Infinity, seg: null as [XY, XY] | null };
  for (const part of centreline) {
    for (let i = 0; i + 1 < part.length; i++) {
      const d = distToSegment(p, part[i], part[i + 1]);
      if (d < best.d) best = { d, seg: [part[i], part[i + 1]] };
    }
  }
  return best;
}

/** Does edge i of the ring front this road? */
export function edgeFrontsRoad(a: XY, b: XY, centreline: XY[][], rowM: number): boolean {
  const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const { d, seg } = nearestSegment(mid, centreline);
  if (seg === null || d > rowM / 2 + FRONTAGE_TOL_M + 1e-9) return false;
  return angleBetween([a, b], seg) <= FRONTAGE_MAX_ANGLE_DEG + 1e-9;
}

/**
 * Continuous runs of plot edges fronting one road. Consecutive qualifying edges merge (also across
 * the ring's start). Sorted longest first; equal lengths by first edge index.
 */
export function frontageRuns(ring: Ring, centreline: XY[][], rowM: number): FrontageRun[] {
  const n = ring.length;
  const q = ring.map((p, i) => edgeFrontsRoad(p, ring[(i + 1) % n], centreline, rowM));
  if (!q.some(Boolean)) return [];
  const runs: FrontageRun[] = [];
  if (q.every(Boolean)) {
    runs.push({ edgeIdx: ring.map((_, i) => i), lengthM: ring.reduce((s, p, i) => s + edgeLen(p, ring[(i + 1) % n]), 0) });
    return runs;
  }
  // start just after a non-qualifying edge so wrap-around runs stay whole
  let start = 0;
  while (q[start]) start++;
  let cur: number[] = [];
  for (let k = 1; k <= n; k++) {
    const i = (start + k) % n;
    if (q[i]) cur.push(i);
    if ((!q[i] || k === n) && cur.length > 0) {
      runs.push({ edgeIdx: cur, lengthM: cur.reduce((s, e) => s + edgeLen(ring[e], ring[(e + 1) % n]), 0) });
      cur = [];
    }
  }
  return runs.sort((a, b) => b.lengthM - a.lengthM || a.edgeIdx[0] - b.edgeIdx[0]);
}

// ---------------------------------------------------------------------------
// Road-aligned rectangle
// ---------------------------------------------------------------------------

/**
 * Frame: s along `axis`, w along the left normal. `axis` follows the frontage edge in ring order
 * (outer rings are CCW), so the plot interior is to its left and the road to its right:
 * front = smallest w, back = largest w.
 */
function frame(axis: XY): { to: (p: XY) => XY; from: (p: XY) => XY } {
  const l = Math.hypot(axis[0], axis[1]) || 1;
  const u: XY = [axis[0] / l, axis[1] / l];
  const wn: XY = [-u[1], u[0]];
  return {
    to: (p) => [p[0] * u[0] + p[1] * u[1], p[0] * wn[0] + p[1] * wn[1]],
    from: (p) => [p[0] * u[0] + p[1] * wn[0], p[0] * u[1] + p[1] * wn[1]],
  };
}

function mapMulti(mp: MultiPolygon, f: (p: XY) => XY): MultiPolygon {
  return mp.map((poly) => poly.map((ring) => ring.map(f)));
}

function bounds(mp: MultiPolygon): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const poly of mp) for (const p of poly[0] ?? []) {
    a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]);
  }
  return [a, b, c, d];
}

/** Widest s-interval [s0, s1] such that [s0, s1] × [w0, w1] lies inside the (framed) area. */
function widestSpan(areaF: MultiPolygon, w0: number, w1: number, sMin: number, sMax: number): [number, number] | null {
  // 5 cm tolerance: a 1 cm tilt of an edge must not block a whole band (storeys are clipped to the
  // legal plate afterwards, so this only steadies the rectangle's placement)
  const tol = 0.05;
  const lo = sMin - 1;
  const hi = sMax + 1;
  const band: Ring = [[lo, w0 + tol], [hi, w0 + tol], [hi, w1 - tol], [lo, w1 - tol]];
  const obstacles = difference([[band]], areaF);
  const blocks: [number, number][] = [];
  for (const poly of obstacles) {
    if (area([poly]) < 1e-4) continue;
    let a = Infinity, b = -Infinity;
    for (const p of poly[0]) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
    blocks.push([a, b]);
  }
  blocks.sort((x, y) => x[0] - y[0]);
  let best: [number, number] | null = null;
  let cursor = lo;
  for (const [a, b] of [...blocks, [hi, hi] as [number, number]]) {
    if (a > cursor && (best === null || a - cursor > best[1] - best[0] + 1e-9)) best = [cursor, a];
    cursor = Math.max(cursor, b);
  }
  return best;
}

/**
 * The largest `axis`-aligned rectangle of depth ≤ depthMax inside `area`, placed so its back edge
 * sits at fraction posT of the travel from the back (0) to the front (1). If it does not fit there
 * (narrower than 4 m, or than `minWidthShare` of the area's width), the nearest position on a `step`
 * grid that fits is used. Ties: larger area,
 * then nearer posT, then nearer the back. Returns a CCW ring or null.
 */
export function fitAlignedRect(areaMP: MultiPolygon, axis: XY, depthMax: number, posT: number, step = 0.5, minWidthShare = 0): Ring | null {
  if (areaMP.length === 0) return null;
  const f = frame(axis);
  const areaF = mapMulti(areaMP, f.to);
  const [sMin, wMin, sMax, wMax] = bounds(areaF);
  const ext = wMax - wMin;
  const D = Math.min(depthMax, ext);
  if (D < MIN_RECT_SIDE_M - 1e-9) return null;
  const t = Math.min(1, Math.max(0, posT));
  const travel = ext - D;
  const targetTop = wMax - t * travel;
  const tops = new Set<number>([targetTop, wMin + D]);
  for (let i = 0; wMax - i * step - D >= wMin - 1e-9; i++) tops.add(wMax - i * step);
  const cands = [...tops].sort((a, b) => {
    const da = Math.round(Math.abs(a - targetTop) * 1e6);
    const db = Math.round(Math.abs(b - targetTop) * 1e6);
    return da - db || b - a; // nearer target, then nearer the back
  });
  const minW = Math.max(MIN_RECT_SIDE_M, minWidthShare * (sMax - sMin));
  for (const top of cands) {
    const span = widestSpan(areaF, top - D, top, sMin, sMax);
    if (span && span[1] - span[0] >= minW - 1e-9) {
      const r: Ring = [[span[0], top - D], [span[1], top - D], [span[1], top], [span[0], top]].map((p) => f.from(p as XY));
      return signedArea(r) > 0 ? r : [...r].reverse();
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Access corridor and chamfer
// ---------------------------------------------------------------------------

/**
 * MR33 ข้อ 2: a clear strip ≥ widthM wide from the frontage to the building. True when the plot
 * eroded by widthM/2 has a component touching both the frontage band and the footprint band.
 */
export function accessCorridorOK(plot: Polygon, frontageEdges: [XY, XY][], footprint: MultiPolygon, widthM = 12): boolean {
  if (footprint.length === 0 || frontageEdges.length === 0) return false;
  const half = widthM / 2;
  const eroded = offset([plot], -half);
  if (eroded.length === 0) return false;
  const front = unionAll(frontageEdges.map(([a, b]) => bufferPolyline([a, b], half + 0.01)));
  const near = offset(footprint, half + 0.01);
  for (const comp of eroded) {
    if (area(intersection([comp], front)) > 1e-6 && area(intersection([comp], near)) > 1e-6) return true;
  }
  return false;
}

/** The corner triangle cut off at vertex i, with legs of legM along both adjacent edges. CCW. */
export function chamferTriangle(ring: Ring, vertexIdx: number, legM: number): Ring {
  const n = ring.length;
  const v = ring[vertexIdx];
  const prev = ring[(vertexIdx - 1 + n) % n];
  const next = ring[(vertexIdx + 1) % n];
  const along = (to: XY): XY => {
    const l = edgeLen(v, to) || 1;
    return [v[0] + ((to[0] - v[0]) * legM) / l, v[1] + ((to[1] - v[1]) * legM) / l];
  };
  const tri: Ring = [along(prev), v, along(next)];
  return signedArea(tri) > 0 ? tri : [...tri].reverse();
}

