/**
 * Shaping helpers shared by the generators: cutting a plate back from the governing-road side,
 * the coverage search (spec 7.4) and the top-storey trim.
 */
import type { MultiPolygon, Ring, XY } from '../types';
import type { Site } from '../site/site';
import { farEdge } from '../envelope/allowed';
import { area, signedArea } from '../geometry/measure';
import { intersection, offset } from '../geometry/clip';


/** Unit vector pointing from the plot toward the governing road (right of the frontage axis). */
function frontNormal(site: Site): XY | null {
  const g = site.governing;
  if (!g || !farEdge(site)) return null;
  const ring = site.plot[0];
  const n = ring.length;
  const a = ring[g.run.edgeIdx[0]];
  const b = ring[(g.run.edgeIdx[g.run.edgeIdx.length - 1] + 1) % n];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  // outer rings are CCW: the road is to the right of the frontage direction
  return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
}

function vRange(base: MultiPolygon, nrm: XY): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (const poly of base) for (const p of poly[0]) {
    const v = p[0] * nrm[0] + p[1] * nrm[1];
    lo = Math.min(lo, v); hi = Math.max(hi, v);
  }
  return [lo, hi];
}

/** Depth of `base` measured away from the governing road (or half its smaller side with no road). */
export function frontDepth(site: Site, base: MultiPolygon): number {
  const nrm = frontNormal(site);
  if (nrm) {
    const [lo, hi] = vRange(base, nrm);
    return Math.max(0, hi - lo);
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const poly of base) for (const p of poly[0]) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  return Math.max(0, Math.min(maxX - minX, maxY - minY) / 2);
}

/**
 * `base` with s metres cut off its governing-road side: a straight cut parallel to the frontage
 * (a design choice, so one clip is enough). With no governing road the plate is inset uniformly.
 */
export function cutFront(site: Site, base: MultiPolygon, s: number): MultiPolygon {
  if (s <= 0 || base.length === 0) return base;
  const nrm = frontNormal(site);
  if (!nrm) return offset(base, -s);
  const [, hi] = vRange(base, nrm);
  const keepMax = hi - s; // keep points with v <= keepMax
  const u: XY = [-nrm[1], nrm[0]];
  let c: XY = [0, 0];
  for (const poly of base) { c = poly[0][0]; break; }
  const big = 2000;
  const along = c[0] * u[0] + c[1] * u[1];
  const P = (sAlong: number, v: number): XY => [u[0] * sAlong + nrm[0] * v, u[1] * sAlong + nrm[1] * v];
  const half: Ring = [P(along - big, keepMax - big), P(along + big, keepMax - big), P(along + big, keepMax), P(along - big, keepMax)];
  return intersection(base, [[signedArea(half) > 0 ? half : [...half].reverse()]]);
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
