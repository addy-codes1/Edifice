/**
 * Polygon operations on clipper2-ts (BSL-1.0).
 *
 * clipper2-ts API notes (v3.0.0, kept here so nothing else imports the library):
 * - Points are `{ x, y }` integers (Point64); Path64 = Point64[]; Paths64 = Path64[].
 * - `booleanOpWithPolyTree(ClipType, subject, clip, tree, FillRule)` fills a PolyTree64 whose
 *   nodes expose `.poly`, `.isHole`, `.count` and `.child(i)`.
 * - `inflatePaths(paths, delta, JoinType, EndType, miterLimit, arcTolerance)` offsets closed
 *   (EndType.Polygon) or open (EndType.Round/Butt/...) paths.
 * - Coordinates must stay within 2^53. UTM metres × 1000 would overflow cross products, so every
 *   operation subtracts a whole-kilometre local origin first (same 1 mm grid, deterministic).
 *
 * Scale: 1000 units per metre (1 mm). Results: outer rings CCW, holes CW, empty → [].
 */
import {
  booleanOpWithPolyTree, inflatePaths, ClipType, FillRule, JoinType, EndType, PolyTree64,
} from 'clipper2-ts';
import type { Path64, Paths64, PolyPath64 } from 'clipper2-ts';
import type { MultiPolygon, Ring, XY } from '../types';
import { signedArea } from './measure';

const SCALE = 1000;
const MITER_LIMIT = 2;
/** Max deviation of round arcs from the true circle, in clipper units (1 cm). */
const ARC_TOL = 10;

type Origin = XY;

function originOf(...sets: MultiPolygon[]): Origin {
  for (const mp of sets) {
    for (const p of mp) {
      for (const r of p) {
        if (r.length > 0) return [Math.round(r[0][0] / 1000) * 1000, Math.round(r[0][1] / 1000) * 1000];
      }
    }
  }
  return [0, 0];
}

function originOfPoints(pts: XY[]): Origin {
  return pts.length > 0 ? [Math.round(pts[0][0] / 1000) * 1000, Math.round(pts[0][1] / 1000) * 1000] : [0, 0];
}

function toPath(r: Ring | XY[], o: Origin): Path64 {
  return r.map(([x, y]) => ({ x: Math.round((x - o[0]) * SCALE), y: Math.round((y - o[1]) * SCALE) }));
}

function toPaths(mp: MultiPolygon, o: Origin): Paths64 {
  const out: Paths64 = [];
  for (const p of mp) for (const r of p) if (r.length >= 3) out.push(toPath(r, o));
  return out;
}

function fromPath(p: Path64, o: Origin): Ring {
  return p.map((pt) => [pt.x / SCALE + o[0], pt.y / SCALE + o[1]] as XY);
}

function orient(r: Ring, ccw: boolean): Ring {
  const a = signedArea(r);
  return (a > 0) === ccw ? r : [...r].reverse();
}

function treeToMulti(tree: PolyTree64, o: Origin): MultiPolygon {
  const out: MultiPolygon = [];
  const visitOuter = (node: PolyPath64): void => {
    if (!node.poly || node.poly.length < 3) return;
    const poly: Ring[] = [orient(fromPath(node.poly, o), true)];
    for (let i = 0; i < node.count; i++) {
      const hole = node.child(i);
      if (hole.poly && hole.poly.length >= 3) poly.push(orient(fromPath(hole.poly, o), false));
      for (let j = 0; j < hole.count; j++) visitOuter(hole.child(j));
    }
    out.push(poly);
  };
  for (let i = 0; i < tree.count; i++) visitOuter(tree.child(i));
  return out;
}

function boolOp(ct: ClipType, subj: Paths64, clip: Paths64 | null, o: Origin): MultiPolygon {
  const tree = new PolyTree64();
  booleanOpWithPolyTree(ct, subj, clip, tree, FillRule.NonZero);
  return treeToMulti(tree, o);
}

/** Re-normalise raw paths (e.g. offset output) through a union. */
function normalise(paths: Paths64, o: Origin): MultiPolygon {
  if (paths.length === 0) return [];
  return boolOp(ClipType.Union, paths, null, o);
}

export function union(a: MultiPolygon, b: MultiPolygon): MultiPolygon {
  const o = originOf(a, b);
  return boolOp(ClipType.Union, [...toPaths(a, o), ...toPaths(b, o)], null, o);
}

export function unionAll(parts: MultiPolygon[]): MultiPolygon {
  const o = originOf(...parts);
  const paths: Paths64 = [];
  for (const p of parts) paths.push(...toPaths(p, o));
  return paths.length === 0 ? [] : boolOp(ClipType.Union, paths, null, o);
}

export function difference(a: MultiPolygon, b: MultiPolygon): MultiPolygon {
  const o = originOf(a, b);
  const subj = toPaths(a, o);
  if (subj.length === 0) return [];
  return boolOp(ClipType.Difference, subj, toPaths(b, o), o);
}

export function intersection(a: MultiPolygon, b: MultiPolygon): MultiPolygon {
  const o = originOf(a, b);
  const subj = toPaths(a, o);
  const clip = toPaths(b, o);
  if (subj.length === 0 || clip.length === 0) return [];
  return boolOp(ClipType.Intersection, subj, clip, o);
}

/** Offset closed polygons by d metres (d < 0 insets). Miter joins, limit 2. */
export function offset(poly: MultiPolygon, d: number): MultiPolygon {
  const o = originOf(poly);
  const paths = toPaths(poly, o);
  if (paths.length === 0) return [];
  if (d === 0) return normalise(paths, o);
  return normalise(inflatePaths(paths, d * SCALE, JoinType.Miter, EndType.Polygon, MITER_LIMIT, ARC_TOL), o);
}

/** Region within d of the open polyline, round ends and joins. */
export function bufferPolyline(line: XY[], d: number): MultiPolygon {
  if (line.length === 0 || d <= 0) return [];
  const o = originOfPoints(line);
  const path = toPath(line, o);
  const pts = path.length === 1 ? [path[0], { x: path[0].x + 1, y: path[0].y }] : path;
  return normalise(inflatePaths([pts], d * SCALE, JoinType.Round, EndType.Round, MITER_LIMIT, ARC_TOL), o);
}

export function bufferSegment(a: XY, b: XY, d: number): MultiPolygon {
  return bufferPolyline([a, b], d);
}

/** Morphological opening: inset r then outset r. Removes parts narrower than 2r. */
export function openMorph(poly: MultiPolygon, r: number): MultiPolygon {
  if (r <= 0) return offset(poly, 0);
  return offset(offset(poly, -r), r);
}

function unit(a: XY, b: XY): XY {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}

/**
 * The region on `side` of the (extended) polyline at distance >= minDist from it, clipped to the
 * line's bounding box grown by `extent` metres. "left" is left of the direction of travel.
 *
 * Built as box − buffer(extended line), keeping the pieces whose farthest point from the line lies on
 * `side` of its nearest segment. This stays correct for bent and curved roads, where a single
 * "left of the line" polygon would self-intersect.
 */
export function halfPlaneBand(line: XY[], minDist: number, side: 'left' | 'right', extent: number): MultiPolygon {
  if (line.length < 2) return [];
  const n = line.length;
  const big = extent * 4;
  const u0 = unit(line[0], line[1]);
  const u1 = unit(line[n - 2], line[n - 1]);
  const start: XY = [line[0][0] - u0[0] * big, line[0][1] - u0[1] * big];
  const end: XY = [line[n - 1][0] + u1[0] * big, line[n - 1][1] + u1[1] * big];
  const extended: XY[] = [start, ...line, end];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of line) {
    minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  const box: Ring = [[minX - extent, minY - extent], [maxX + extent, minY - extent], [maxX + extent, maxY + extent], [minX - extent, maxY + extent]];
  const pieces = difference([[box]], bufferPolyline(extended, Math.max(minDist, 0.001)));
  const want = side === 'left' ? 1 : -1;
  const kept: MultiPolygon = [];
  for (const poly of pieces) {
    let far: XY | null = null;
    let farD = -1;
    for (const p of poly[0]) {
      const d = distToPolylineLocal(p, extended);
      if (d > farD) { farD = d; far = p; }
    }
    if (far && sideOf(far, extended) === want) kept.push(poly);
  }
  return kept;
}

function distToSeg(p: XY, a: XY, b: XY): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

function distToPolylineLocal(p: XY, line: XY[]): number {
  let d = Infinity;
  for (let i = 0; i + 1 < line.length; i++) d = Math.min(d, distToSeg(p, line[i], line[i + 1]));
  return d;
}

/** +1 if p is left of the nearest segment of `line`, −1 if right. */
function sideOf(p: XY, line: XY[]): number {
  let best = 0, bestD = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const d = distToSeg(p, line[i], line[i + 1]);
    if (d < bestD) { bestD = d; best = i; }
  }
  const a = line[best], b = line[best + 1];
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0 ? 1 : -1;
}
