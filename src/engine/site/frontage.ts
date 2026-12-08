import type { Ring, XY } from '../types';
import type { RoadRecord } from '../data/cityData';
import { edgeFrontsRoad, type FrontageRun } from '../geometry/fit';
import { distToPolyline } from '../geometry/measure';
import { bbox, bboxNear } from './validate';

/** ROW used to detect frontage: the register width, else the paved width, else 6 m. */
export function detectionRow(r: RoadRecord): number {
  return r.registerRowM ?? r.surfaceM ?? 6;
}

function edgeLen(a: XY, b: XY): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/**
 * Assigns every plot edge to at most one register road (the nearest qualifying centreline), then
 * merges consecutive edges on the same road into runs (also across the ring start). Runs per road
 * are sorted longest first.
 */
export function assignFrontage(ring: Ring, roads: RoadRecord[]): { runs: Map<string, FrontageRun[]>; edgeRoad: (string | null)[] } {
  const n = ring.length;
  const bb = bbox(ring);
  const near = roads.filter((r) => r.centreline.some((l) => bboxNear(bb, l, detectionRow(r) / 2 + 60)));
  const edgeRoad: (string | null)[] = ring.map((a, i) => {
    const b = ring[(i + 1) % n];
    const mid: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let best: { id: string; d: number } | null = null;
    for (const r of near) {
      if (!edgeFrontsRoad(a, b, r.centreline, detectionRow(r))) continue;
      const d = Math.min(...r.centreline.map((l) => distToPolyline(mid, l))) - detectionRow(r) / 2;
      if (best === null || d < best.d - 1e-9 || (Math.abs(d - best.d) <= 1e-9 && r.id < best.id)) best = { id: r.id, d };
    }
    return best?.id ?? null;
  });

  const runs = new Map<string, FrontageRun[]>();
  const push = (id: string, edges: number[]): void => {
    const lengthM = edges.reduce((s, e) => s + edgeLen(ring[e], ring[(e + 1) % n]), 0);
    const list = runs.get(id) ?? [];
    list.push({ edgeIdx: edges, lengthM });
    runs.set(id, list);
  };
  if (edgeRoad.every((r) => r !== null && r === edgeRoad[0])) {
    push(edgeRoad[0] as string, ring.map((_, i) => i));
  } else {
    // start right after a change of road so a run that wraps the ring start stays whole
    let start = 0;
    while (edgeRoad[start] === edgeRoad[(start - 1 + n) % n]) start++;
    let cur: number[] = [];
    let curId: string | null = null;
    for (let k = 0; k < n; k++) {
      const i = (start + k) % n;
      if (edgeRoad[i] !== curId) {
        if (curId !== null && cur.length) push(curId, cur);
        cur = [];
        curId = edgeRoad[i];
      }
      if (curId !== null) cur.push(i);
    }
    if (curId !== null && cur.length) push(curId, cur);
  }
  for (const list of runs.values()) list.sort((a, b) => b.lengthM - a.lengthM || a.edgeIdx[0] - b.edgeIdx[0]);
  return { runs, edgeRoad };
}
