/**
 * Shaping helpers shared by the generators: cutting a plate back from the governing-road side,
 * the coverage search (spec 7.4) and the top-storey trim.
 */
import type { MultiPolygon } from '../types';
import type { Site } from '../site/site';
import { farEdge } from '../envelope/allowed';
import { area, distToPolyline } from '../geometry/measure';
import { halfPlaneBand, intersection, offset } from '../geometry/clip';

function plotExtent(site: Site): number {
  const r = site.plot[0];
  return r.reduce((m, p) => Math.max(m, Math.abs(p[0] - r[0][0]), Math.abs(p[1] - r[0][1])), 0) + 200;
}

/** Depth of `base` measured away from the governing road (or its inradius-ish extent with no road). */
export function frontDepth(site: Site, base: MultiPolygon): number {
  const fe = farEdge(site);
  let lo = Infinity, hi = -Infinity;
  for (const poly of base) for (const p of poly[0]) {
    const d = fe ? distToPolyline(p, fe.centreline) : 0;
    lo = Math.min(lo, d); hi = Math.max(hi, d);
  }
  if (!fe) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const poly of base) for (const p of poly[0]) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    return Math.max(0, Math.min(maxX - minX, maxY - minY) / 2);
  }
  return Math.max(0, hi - lo);
}

/**
 * `base` with s metres cut off its governing-road side (a band parallel to the road). With no
 * governing road the plate is inset uniformly by s instead.
 */
export function cutFront(site: Site, base: MultiPolygon, s: number): MultiPolygon {
  if (s <= 0 || base.length === 0) return base;
  const fe = farEdge(site);
  if (!fe) return offset(base, -s);
  let dmin = Infinity;
  for (const poly of base) for (const p of poly[0]) dmin = Math.min(dmin, distToPolyline(p, fe.centreline));
  return intersection(base, halfPlaneBand(fe.centreline, dmin + s, fe.side, plotExtent(site)));
}

/** Smallest front cut s (to 0.01 m) for which ok(cutFront(base, s)) holds; null footprint if none does. */
export function coverageSearch(site: Site, base: MultiPolygon, ok: (fp: MultiPolygon) => boolean): { footprint: MultiPolygon; s: number } {
  if (base.length === 0 || ok(base)) return { footprint: base, s: 0 };
  let lo = 0;
  let hi = frontDepth(site, base) + 0.01;
  const top = cutFront(site, base, hi);
  if (!ok(top)) return { footprint: [], s: hi };
  let best = top;
  while (hi - lo > 0.01) {
    const mid = (lo + hi) / 2;
    const fp = cutFront(site, base, mid);
    if (ok(fp)) { hi = mid; best = fp; } else lo = mid;
  }
  return { footprint: best, s: hi };
}

/** Cut `plate` back from the governing-road side until its area is `target` m² (binary search). */
export function trimPlateTo(site: Site, plate: MultiPolygon, target: number): MultiPolygon {
  const full = area(plate);
  if (target >= full - 1e-6) return plate;
  if (target <= 0) return [];
  let lo = 0;
  let hi = frontDepth(site, plate) + 0.01;
  let best: MultiPolygon = cutFront(site, plate, hi);
  for (let i = 0; i < 40 && hi - lo > 1e-4; i++) {
    const mid = (lo + hi) / 2;
    const p = cutFront(site, plate, mid);
    if (area(p) >= target) { lo = mid; best = p; } else hi = mid;
  }
  return best;
}
