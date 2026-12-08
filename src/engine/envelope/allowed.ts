/**
 * Allowed plate per storey and regime (spec 7.3). Cuts run in the spec 6.10 order:
 * E-1 road building lines → E-2 neighbour clearances → E-3 water and corner chamfers → E-4 height vs
 * road → slivers < 4 m (I-26). `removed[cut]` is what that cut took from the plate left by the cuts
 * before it, which feeds attribution and the play-through.
 */
import type { MultiPolygon, Ring, XY } from '../types';
import type { Site, ResolvedRoad } from '../site/site';
import { area, perimeter, distToPolyline } from '../geometry/measure';
import { bufferPolyline, difference, halfPlaneBand, intersection, offset, openMorph, unionAll } from '../geometry/clip';
import { accessCorridorOK, chamferTriangle } from '../geometry/fit';
import {
  boundaryClearance_m, cornerChamfer, roadSetbackFromBoundary_m, waterSetback_m,
  type BuildingClass, type BuildingFacts,
} from '../rules/rubric';

export type Regime = 'low-rise' | 'high-rise';
/** index 1 = ground; basements −1, −2, … */
export interface StoreySpec { index: number; bottomM: number; topM: number }
export interface HeightInputs { groundM: number; typicalM: number; parkingM: number; parapetM: number }
export type Cut = 'E-1' | 'E-2' | 'E-3' | 'CHAMFER' | 'E-4' | 'SLIVER';
export const CUT_ORDER: Cut[] = ['E-1', 'E-2', 'E-3', 'CHAMFER', 'E-4', 'SLIVER'];
export interface AllowedStorey { storey: StoreySpec; plate: MultiPolygon; areaM2: number; removed: Record<Cut, MultiPolygon>; removedM2: Record<Cut, number> }

/** Morphological opening radius: parts narrower than 2 × 2 m are slivers (I-26). */
export const SLIVER_RADIUS_M = 2;
/** MR33 ข้อ 4 ring and MR33 ข้อ 3 fire lane. */
export const HIGH_RISE_RING_M = 6;

/**
 * n > 0: storeys 1..n above ground (uses[i] is storey i+1; storey 1 always uses the ground height).
 * n < 0: |n| basement storeys −1..n, each a parking storey.
 */
export function storeySpecs(n: number, uses: ('parking' | 'other')[], h: HeightInputs): StoreySpec[] {
  const out: StoreySpec[] = [];
  if (n < 0) {
    let top = 0;
    for (let i = 1; i <= -n; i++) {
      out.push({ index: -i, bottomM: top - h.parkingM, topM: top });
      top -= h.parkingM;
    }
    return out;
  }
  let z = 0;
  for (let i = 1; i <= n; i++) {
    const ht = i === 1 ? h.groundM : uses[i - 1] === 'parking' ? h.parkingM : h.typicalM;
    out.push({ index: i, bottomM: z, topM: z + ht });
    z += ht;
  }
  return out;
}

const emptyCuts = (): Record<Cut, MultiPolygon> => ({ 'E-1': [], 'E-2': [], 'E-3': [], CHAMFER: [], 'E-4': [], SLIVER: [] });

function edgesOf(ring: Ring): [XY, XY][] {
  return ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
}

function publicRoads(site: Site): ResolvedRoad[] {
  return site.roads.filter((r) => r.isPublic && r.width.rowForSetbacks_m !== null);
}

/** Road id per edge, keeping only public roads with a known width; other edges are neighbour boundaries. */
function edgeRoads(site: Site): (ResolvedRoad | null)[] {
  const byId = new Map(publicRoads(site).map((r) => [r.road.id, r]));
  return site.edgeRoad.map((id) => (id === null ? null : byId.get(id) ?? null));
}

function regimeClass(site: Site, regime: Regime, storeysAbove: number): BuildingClass {
  if (regime === 'high-rise') return { isHighRise: true, isExtraLarge: false, isLarge: true };
  return { isHighRise: false, isExtraLarge: false, isLarge: site.areaM2 * Math.max(1, storeysAbove) > 2_000 };
}

// ---------------------------------------------------------------------------
// High-rise availability (G-3 geometry)
// ---------------------------------------------------------------------------

export function highRiseAvailability(site: Site): { ok: boolean; reason: string } {
  if (site.issues.length > 0) return { ok: false, reason: 'The plot is not valid.' };
  const ring = site.plot[0];
  const candidates = publicRoads(site).filter((r) => (r.width.rowForGates_m ?? 0) >= 10 - 1e-6 && r.run.lengthM >= 12 - 1e-6);
  if (candidates.length === 0) {
    const widest = publicRoads(site).reduce<number | null>((m, r) => Math.max(m ?? 0, r.width.rowForGates_m ?? 0), null);
    return {
      ok: false,
      reason: `A tower needs a side of at least 12 m on a public road at least 10 m wide (MR33 ข้อ 2).${widest !== null ? ` The widest road here is ${widest.toFixed(1)} m.` : ''}`,
    };
  }
  const towerZone = offset(site.plot.length ? [site.plot] : [], -HIGH_RISE_RING_M);
  for (const r of candidates) {
    const edges = r.allRuns.flatMap((run) => run.edgeIdx.map((e) => [ring[e], ring[(e + 1) % ring.length]] as [XY, XY]));
    if (accessCorridorOK(site.plot, edges, towerZone, 12)) return { ok: true, reason: `Frontage on ${r.road.name} qualifies.` };
  }
  return { ok: false, reason: 'A tower needs a 12 m-wide way from the road to the building (MR33 ข้อ 2); this plot narrows below that.' };
}

// ---------------------------------------------------------------------------
// Height vs road (E-4) geometry
// ---------------------------------------------------------------------------

function cross(a: XY, b: XY, p: XY): number {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

/**
 * Height vs road (BKK ข้อ 49 / MR55 ข้อ 44): 2 · dist(x, far ROW edge) ≥ H. On the plot's side of a
 * road, dist(x, far edge) = dist(x, centreline) + ROW/2, so the rule is evaluated as
 * dist(x, centreline) ≥ H/2 − ROW/2 against the raw centreline. That is exact for straight roads,
 * close for gently curved ones, and avoids the loops an offset far-edge polyline grows on bends.
 * ROW is the planned width where wider (I-10/I-23). `line` is the far edge for display only.
 */
export function farEdge(site: Site): { centreline: XY[]; side: 'left' | 'right'; halfRowM: number; line: XY[] } | null {
  const g = site.governing;
  if (!g || g.width.rowForSetbacks_m === null) return null;
  const ring = site.plot[0];
  const e0 = g.run.edgeIdx[0];
  const mid: XY = [(ring[e0][0] + ring[(e0 + 1) % ring.length][0]) / 2, (ring[e0][1] + ring[(e0 + 1) % ring.length][1]) / 2];
  // the centreline part and segment nearest to the frontage
  let best: { part: XY[]; i: number; d: number } | null = null;
  for (const part of g.road.centreline) {
    for (let i = 0; i + 1 < part.length; i++) {
      const d = distToPolyline(mid, [part[i], part[i + 1]]);
      if (best === null || d < best.d) best = { part, i, d };
    }
  }
  if (!best) return null;
  // keep segments within 250 m of the frontage, contiguous around the nearest one
  const near = (i: number): boolean => i >= 0 && i + 1 < best!.part.length && distToPolyline(mid, [best!.part[i], best!.part[i + 1]]) < 250;
  let s = best.i, e = best.i;
  while (near(s - 1)) s--;
  while (near(e + 1)) e++;
  const centreline = best.part.slice(s, e + 2);
  const plotLeft = cross(best.part[best.i], best.part[best.i + 1], mid) > 0;
  const halfRowM = g.width.rowForSetbacks_m / 2;
  // display line: centreline shifted to the far side (per-segment normals; may kink on tight bends)
  const sgn = plotLeft ? -1 : 1;
  const line: XY[] = centreline.map((p, i) => {
    const a = centreline[Math.max(0, i - 1)], b = centreline[Math.min(centreline.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [p[0] + (-dy / l) * sgn * halfRowM, p[1] + (dx / l) * sgn * halfRowM];
  });
  return { centreline, side: plotLeft ? 'left' : 'right', halfRowM, line };
}

// ---------------------------------------------------------------------------
// Allowed storeys
// ---------------------------------------------------------------------------

function sub(plate: MultiPolygon, cut: MultiPolygon): { plate: MultiPolygon; removed: MultiPolygon } {
  if (cut.length === 0 || plate.length === 0) return { plate, removed: [] };
  const removed = intersection(plate, cut);
  if (area(removed) < 1e-6) return { plate, removed: [] };
  return { plate: difference(plate, cut), removed };
}

function minDistTo(plate: MultiPolygon, line: XY[]): number {
  let d = Infinity;
  for (const poly of plate) for (const r of poly) for (const p of r) d = Math.min(d, distToPolyline(p, line));
  return d;
}

export function allowedStoreys(site: Site, regime: Regime, storeys: StoreySpec[], buildingTopM: number): AllowedStorey[] {
  if (site.issues.length > 0 || site.plot.length === 0 || site.plot[0].length < 3) return [];
  if (regime === 'high-rise' && !highRiseAvailability(site).ok) return [];
  const ring = site.plot[0];
  const plot: MultiPolygon = [site.plot];
  const edges = edgesOf(ring);
  const eRoad = edgeRoads(site);
  const above = storeys.filter((s) => s.index >= 1);
  const maxTop = above.reduce((m, s) => Math.max(m, s.topM), 0);
  const parapet = Math.max(0, buildingTopM - maxTop);
  const cls = regimeClass(site, regime, above.length);
  const facts: BuildingFacts = {
    roofDeckHeightAboveGround_m: maxTop, topHeightAboveRoad_m: buildingTopM, storeysAboveGround: above.length,
    totalFloorArea_m2: site.areaM2 * Math.max(1, above.length), maxSingleFloorArea_m2: site.areaM2,
  };

  // E-1: one buffer per road edge, measured from the planned edge when widened
  const e1Parts: MultiPolygon[] = [];
  edges.forEach(([a, b], i) => {
    const r = eRoad[i];
    if (!r) return;
    const d = roadSetbackFromBoundary_m(r.width.rowForSetbacks_m as number, facts, cls) + r.width.wideningShiftIntoPlot_m;
    if (d > 0) e1Parts.push(bufferPolyline([a, b], d));
  });
  const e1 = unionAll(e1Parts);

  // E-3: water bodies near the plot (width estimated as 2·area/perimeter)
  const e3 = unionAll(site.water.map((w) => offset([w.poly], waterSetback_m('canal', (2 * area([w.poly])) / perimeter(w.poly[0])))));

  // CHAMFER: corners between two different public roads
  const chamfers: MultiPolygon[] = [];
  const n = ring.length;
  for (let v = 0; v < n; v++) {
    const rPrev = eRoad[(v - 1 + n) % n];
    const rNext = eRoad[v];
    if (!rPrev || !rNext || rPrev.road.id === rNext.road.id) continue;
    const p = ring[(v - 1 + n) % n], c = ring[v], q = ring[(v + 1) % n];
    const a1 = Math.atan2(p[1] - c[1], p[0] - c[0]);
    const a2 = Math.atan2(q[1] - c[1], q[0] - c[0]);
    let ang = Math.abs(a1 - a2) * (180 / Math.PI);
    if (ang > 180) ang = 360 - ang;
    const ch = cornerChamfer(ang, rPrev.width.rowForGates_m ?? rPrev.width.rowForSetbacks_m ?? 0, rNext.width.rowForGates_m ?? rNext.width.rowForSetbacks_m ?? 0);
    if (ch.required && ch.buildingExcluded) chamfers.push([[chamferTriangle(ring, v, ch.leg_m)]]);
  }
  const chamfer = unionAll(chamfers);

  const fe = farEdge(site);
  const bb = ring.reduce((m, p) => Math.max(m, Math.abs(p[0] - ring[0][0]), Math.abs(p[1] - ring[0][1])), 0);
  const extent = bb + 200;

  // cache the plate after E-1..CHAMFER per clearance value, and the final result when E-4 does not bite
  const preCache = new Map<string, { plate: MultiPolygon; removed: Record<Cut, MultiPolygon> }>();
  const noE4Cache = new Map<string, { plate: MultiPolygon; sliver: MultiPolygon }>();

  return storeys.map((storey) => {
    const below = storey.index < 1;
    const clearance = boundaryClearance_m({
      cls, buildingTopHeight_m: buildingTopM, floorTop_m: storey.topM, storeyIndex: storey.index,
      wallHasOpenings: true, isBelowGround: below,
    });
    const key = `${below ? 'B' : 'A'}:${clearance}`;
    let pre = preCache.get(key);
    if (!pre) {
      const removed = emptyCuts();
      let plate = plot;
      if (!below) {
        const s1 = sub(plate, e1); plate = s1.plate; removed['E-1'] = s1.removed;
      }
      if (clearance > 0) {
        // MR33 ข้อ 4: below ground the high-rise ring follows the whole outline, road edges included
        const e2 = unionAll(edges.filter((_, i) => !eRoad[i] || below).map(([a, b]) => bufferPolyline([a, b], clearance)));
        const s2 = sub(plate, e2); plate = s2.plate; removed['E-2'] = s2.removed;
      }
      const s3 = sub(plate, e3); plate = s3.plate; removed['E-3'] = s3.removed;
      if (!below) {
        const s4 = sub(plate, chamfer); plate = s4.plate; removed.CHAMFER = s4.removed;
      }
      pre = { plate, removed };
      preCache.set(key, pre);
    }
    const removed: Record<Cut, MultiPolygon> = { ...pre.removed };
    let plate = pre.plate;
    const H = storey.topM + parapet;
    const need = fe ? H / 2 - fe.halfRowM : 0; // minimum distance from the centreline
    const bites = !below && fe !== null && need > 0 && plate.length > 0 && minDistTo(plate, fe.centreline) < need - 1e-6;
    if (bites && fe) {
      const band = halfPlaneBand(fe.centreline, need, fe.side, extent);
      const kept = intersection(plate, band);
      removed['E-4'] = difference(plate, band);
      plate = kept;
      const opened = intersection(openMorph(plate, SLIVER_RADIUS_M), plate);
      removed.SLIVER = difference(plate, opened);
      plate = opened;
    } else {
      let cached = noE4Cache.get(key);
      if (!cached) {
        const opened = intersection(openMorph(plate, SLIVER_RADIUS_M), plate);
        cached = { plate: opened, sliver: difference(plate, opened) };
        noE4Cache.set(key, cached);
      }
      removed.SLIVER = cached.sliver;
      plate = cached.plate;
    }
    const removedM2 = {} as Record<Cut, number>;
    for (const c of CUT_ORDER) removedM2[c] = area(removed[c]);
    return { storey, plate, areaM2: area(plate), removed, removedM2 };
  });
}
