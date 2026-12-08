import type { MultiPolygon, Polygon, Ring, XY } from '../types';

/** Shoelace signed area; positive for CCW rings. */
export function signedArea(ring: Ring): number {
  let s = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

export function isMultiPolygon(p: Polygon | MultiPolygon): p is MultiPolygon {
  return p.length > 0 && Array.isArray((p as MultiPolygon)[0][0]?.[0]);
}

function polygonArea(p: Polygon): number {
  if (p.length === 0) return 0;
  let a = Math.abs(signedArea(p[0]));
  for (let i = 1; i < p.length; i++) a -= Math.abs(signedArea(p[i]));
  return a;
}

/** Area in m² of a polygon or multipolygon; holes subtracted, orientation ignored. */
export function area(poly: Polygon | MultiPolygon): number {
  if (poly.length === 0) return 0;
  if (isMultiPolygon(poly)) {
    let s = 0;
    for (const p of poly) s += polygonArea(p);
    return s;
  }
  return polygonArea(poly as Polygon);
}

export function perimeter(ring: Ring): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    s += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return s;
}

export function distToSegment(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Shortest distance from p to an open polyline. */
export function distToPolyline(p: XY, line: XY[]): number {
  if (line.length === 1) return Math.hypot(p[0] - line[0][0], p[1] - line[0][1]);
  let d = Infinity;
  for (let i = 0; i + 1 < line.length; i++) d = Math.min(d, distToSegment(p, line[i], line[i + 1]));
  return d;
}

/** Angle between two segments in degrees, 0–90, ignoring direction. */
export function angleBetween(a: [XY, XY], b: [XY, XY]): number {
  const ax = a[1][0] - a[0][0];
  const ay = a[1][1] - a[0][1];
  const bx = b[1][0] - b[0][0];
  const by = b[1][1] - b[0][1];
  const la = Math.hypot(ax, ay);
  const lb = Math.hypot(bx, by);
  if (la === 0 || lb === 0) return 0;
  const c = Math.min(1, Math.abs(ax * bx + ay * by) / (la * lb));
  return (Math.acos(c) * 180) / Math.PI;
}

const EPS = 1e-9;

function orient(a: XY, b: XY, c: XY): number {
  const v = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return Math.abs(v) < EPS ? 0 : v > 0 ? 1 : -1;
}

function onSegment(a: XY, b: XY, p: XY): boolean {
  return (
    Math.min(a[0], b[0]) - EPS <= p[0] && p[0] <= Math.max(a[0], b[0]) + EPS &&
    Math.min(a[1], b[1]) - EPS <= p[1] && p[1] <= Math.max(a[1], b[1]) + EPS
  );
}

/** True if segments ab and cd share any point. */
export function segmentsIntersect(a: XY, b: XY, c: XY, d: XY): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(a, b, c)) return true;
  if (o2 === 0 && onSegment(a, b, d)) return true;
  if (o3 === 0 && onSegment(c, d, a)) return true;
  if (o4 === 0 && onSegment(c, d, b)) return true;
  return false;
}

/** True if any two non-adjacent edges of the closed ring touch or cross. */
export function isSelfIntersecting(ring: Ring): boolean {
  const n = ring.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      // skip edges that share a vertex
      if (j === i || (j + 1) % n === i || (i + 1) % n === j) continue;
      if (segmentsIntersect(a, b, ring[j], ring[(j + 1) % n])) return true;
    }
  }
  return false;
}
