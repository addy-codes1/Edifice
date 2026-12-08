import type { MultiPolygon, Polygon, Ring, XY } from '../types';
import type { CityData, RoadRecord } from '../data/cityData';
import { area, isSelfIntersecting } from '../geometry/measure';
import { bufferPolyline, difference, intersection, unionAll } from '../geometry/clip';

export type PlotIssueCode = 'too-few-points' | 'self-intersecting' | 'too-small' | 'outside-zone' | 'crosses-road' | 'crosses-water';
export interface PlotIssue { code: PlotIssueCode; message: string; at?: XY; name?: string }

export const MIN_PLOT_M2 = 50;
/** Overlaps smaller than this are drawing noise, not a real crossing. */
const NOISE_M2 = 1;
/** A plot edge may sit this far inside a road's ROW band and still be frontage (matches detection). */
const ROAD_EDGE_TOL_M = 1.5;

function centroid(mp: MultiPolygon): XY {
  let ax = 0, ay = 0, a = 0;
  for (const poly of mp) {
    const r = poly[0];
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length];
      const c = p[0] * q[1] - q[0] * p[1];
      a += c; ax += (p[0] + q[0]) * c; ay += (p[1] + q[1]) * c;
    }
  }
  return a === 0 ? (mp[0]?.[0]?.[0] ?? [0, 0]) : [ax / (3 * a), ay / (3 * a)];
}

export function bbox(r: Ring): [number, number, number, number] {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  return [a, b, c, d];
}

/** True when the bounding box of `pts`, grown by `margin`, overlaps box `b`. */
export function bboxNear(b: [number, number, number, number], pts: XY[], margin: number): boolean {
  if (pts.length === 0) return false;
  const p = bbox(pts);
  return p[0] - margin <= b[2] && p[2] + margin >= b[0] && p[1] - margin <= b[3] && p[3] + margin >= b[1];
}

/** Half-width of the band a plot may not intrude into. */
export function roadCoreHalfWidth(r: RoadRecord): number {
  const row = r.registerRowM ?? r.surfaceM ?? 6;
  return Math.max(1, row / 2 - ROAD_EDGE_TOL_M);
}

// city data is static: each road's no-go band is built once
const bandCache = new WeakMap<RoadRecord, MultiPolygon>();
function roadBand(road: RoadRecord): MultiPolygon {
  let b = bandCache.get(road);
  if (!b) { b = unionAll(road.centreline.map((l) => bufferPolyline(l, roadCoreHalfWidth(road)))); bandCache.set(road, b); }
  return b;
}

export function validatePlot(ring: Ring, data: CityData): PlotIssue[] {
  if (ring.length < 3) return [{ code: 'too-few-points', message: 'A plot needs at least 3 corners.' }];
  if (isSelfIntersecting(ring)) return [{ code: 'self-intersecting', message: 'The plot outline crosses itself. Move a corner so the edges do not cross.' }];
  const plot: Polygon = [ring];
  const a = area(plot);
  if (a < MIN_PLOT_M2) return [{ code: 'too-small', message: `The plot is ${a.toFixed(0)} m²; the smallest plot the tool accepts is ${MIN_PLOT_M2} m².` }];

  const issues: PlotIssue[] = [];
  const outside = difference([plot], [data.zone]);
  if (area(outside) > NOISE_M2) {
    let best: { name: string; a: number } | null = null;
    for (const z of data.neighbourZones) {
      const ov = area(intersection(outside, [z.poly]));
      if (ov > NOISE_M2 && (best === null || ov > best.a)) best = { name: z.name, a: ov };
    }
    const name = best?.name;
    const all = area(outside) > a - NOISE_M2;
    const where = all ? 'This plot lies' : 'Part of this plot lies';
    issues.push({
      code: 'outside-zone',
      message: `${where} ${name ? `in ${name}, ` : ''}outside ย.10-8. The tool covers ย.10-8 only.`,
      at: centroid(outside),
      ...(name ? { name } : {}),
    });
  }

  const bb = bbox(ring);
  for (const road of data.roads) {
    const core = roadCoreHalfWidth(road);
    if (!road.centreline.some((l) => bboxNear(bb, l, core + 1))) continue;
    const band = roadBand(road);
    const hit = intersection([plot], band);
    if (area(hit) > NOISE_M2) {
      issues.push({ code: 'crosses-road', message: `The plot crosses ${road.name}. Draw the plot up to the road edge, not over it.`, at: centroid(hit), name: road.name });
    }
  }

  for (const w of data.water) {
    if (!bboxNear(bb, w.poly[0], 0)) continue;
    const hit = intersection([plot], [w.poly]);
    if (area(hit) > NOISE_M2) {
      issues.push({ code: 'crosses-water', message: `The plot crosses a canal or water body${w.name ? ` (${w.name})` : ''}.`, at: centroid(hit), ...(w.name ? { name: w.name } : {}) });
    }
  }
  return issues;
}
