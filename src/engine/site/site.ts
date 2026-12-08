import type { LonLat, Polygon, Ring, XY } from '../types';
import type { CityData, RoadRecord } from '../data/cityData';
import { toUTM } from '../geometry/frames';
import { area, signedArea } from '../geometry/measure';
import type { FrontageRun } from '../geometry/fit';
import { governingRoadForHeight, type ResolvedRoadWidth } from '../rules/rubric';
import { validatePlot, bbox, bboxNear, type PlotIssue } from './validate';
import { assignFrontage } from './frontage';
import { edgeKey, resolveAnswer, syntheticEdgeRoad, type RoadAnswer } from './roads';

export type { RoadAnswer, PlotIssue };

export interface ResolvedRoad {
  road: RoadRecord;
  /** Longest continuous frontage run on this road. */
  run: FrontageRun;
  allRuns: FrontageRun[];
  answer: RoadAnswer;
  width: ResolvedRoadWidth;
  /** False when the user says this road is not public. */
  isPublic: boolean;
}

export type Configuration = 'single' | 'corner' | 'between-two';

export interface Site {
  plot: Polygon;
  areaM2: number;
  /** Deed area when given (I-25), else the drawn area. */
  areaForFarM2: number;
  /** Frontage roads, longest frontage first. */
  roads: ResolvedRoad[];
  governing: ResolvedRoad | null;
  governingNote: string;
  configuration: Configuration;
  issues: PlotIssue[];
  /** Edges not on a register road; each can be declared a public road (answer key `edge:<i>`). */
  unregisteredEdges: number[];
  /** Road id fronted by each edge, or null for a neighbour boundary. */
  edgeRoad: (string | null)[];
  /** Water bodies within 30 m of the plot (E-3). */
  water: { poly: Polygon; name?: string }[];
}

function runDir(ring: Ring, run: FrontageRun): [XY, XY] {
  const n = ring.length;
  const first = run.edgeIdx[0];
  const last = run.edgeIdx[run.edgeIdx.length - 1];
  return [ring[first], ring[(last + 1) % n]];
}

function angleDeg(a: [XY, XY], b: [XY, XY]): number {
  const ax = a[1][0] - a[0][0], ay = a[1][1] - a[0][1];
  const bx = b[1][0] - b[0][0], by = b[1][1] - b[0][1];
  const c = Math.abs(ax * bx + ay * by) / ((Math.hypot(ax, ay) || 1) * (Math.hypot(bx, by) || 1));
  return (Math.acos(Math.min(1, c)) * 180) / Math.PI;
}

export function plotRing(plotLonLat: LonLat[]): Ring {
  const pts = plotLonLat.map((p) => toUTM(p));
  if (pts.length > 1) {
    const f = pts[0], l = pts[pts.length - 1];
    if (Math.abs(f[0] - l[0]) < 1e-6 && Math.abs(f[1] - l[1]) < 1e-6) pts.pop();
  }
  return pts.length >= 3 && signedArea(pts) < 0 ? pts.reverse() : pts;
}

export function buildSite(plotLonLat: LonLat[], deedAreaM2: number | undefined, answers: Record<string, RoadAnswer>, data: CityData, rowOffsetM = 0): Site {
  const ring = plotRing(plotLonLat);
  const plot: Polygon = [ring];
  const areaM2 = ring.length >= 3 ? area(plot) : 0;
  const empty: Site = {
    plot, areaM2, areaForFarM2: deedAreaM2 && deedAreaM2 > 0 ? deedAreaM2 : areaM2, roads: [], governing: null,
    governingNote: '', configuration: 'single', issues: [], unregisteredEdges: [], edgeRoad: ring.map(() => null), water: [],
  };
  const issues = validatePlot(ring, data);
  if (issues.length > 0) return { ...empty, issues };

  const { runs, edgeRoad } = assignFrontage(ring, data.roads);
  const byId = new Map(data.roads.map((r) => [r.id, r]));
  const roads: ResolvedRoad[] = [];
  for (const [id, list] of runs) {
    const road = byId.get(id)!;
    const answer = answers[id] ?? { kind: 'register' };
    roads.push({ road, run: list[0], allRuns: list, answer, width: resolveAnswer(road, answer, rowOffsetM), isPublic: answer.kind !== 'notPublic' });
  }
  const unregisteredEdges = edgeRoad.map((r, i) => (r === null ? i : -1)).filter((i) => i >= 0);
  const finalEdgeRoad = [...edgeRoad];
  for (const i of unregisteredEdges) {
    const ans = answers[edgeKey(i)];
    if (ans?.kind !== 'public' || !(ans.rowM > 0)) continue;
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const road = syntheticEdgeRoad(a, b, i, ans.rowM);
    const run: FrontageRun = { edgeIdx: [i], lengthM: Math.hypot(b[0] - a[0], b[1] - a[1]) };
    roads.push({ road, run, allRuns: [run], answer: ans, width: resolveAnswer(road, ans), isPublic: true });
    finalEdgeRoad[i] = road.id;
  }
  roads.sort((x, y) => y.run.lengthM - x.run.lengthM || (x.road.id < y.road.id ? -1 : 1));

  // configuration from the two longest public frontages with a known width
  const usable = roads.filter((r) => r.isPublic && r.width.rowForSetbacks_m !== null);
  let configuration: Configuration = 'single';
  let distanceBetweenRoads_m: number | undefined;
  if (usable.length >= 2) {
    const d0 = runDir(ring, usable[0].run);
    const d1 = runDir(ring, usable[1].run);
    const ang = angleDeg(d0, d1);
    if (ang > 45) configuration = 'corner';
    else if (ang < 20) {
      configuration = 'between-two';
      const ux = d0[1][0] - d0[0][0], uy = d0[1][1] - d0[0][1];
      const l = Math.hypot(ux, uy) || 1;
      const m0: XY = [(d0[0][0] + d0[1][0]) / 2, (d0[0][1] + d0[1][1]) / 2];
      const m1: XY = [(d1[0][0] + d1[1][0]) / 2, (d1[0][1] + d1[1][1]) / 2];
      distanceBetweenRoads_m = Math.abs(((m1[0] - m0[0]) * -uy + (m1[1] - m0[1]) * ux) / l);
    }
  }

  let governing: ResolvedRoad | null = null;
  let governingNote = 'No public road with a known width: the height-vs-road rule cannot be applied.';
  if (usable.length > 0) {
    const narrower = usable.length >= 2 ? usable.slice(0, 2).reduce((a, b) => ((a.width.rowForSetbacks_m ?? 0) <= (b.width.rowForSetbacks_m ?? 0) ? a : b)) : null;
    const wider = usable.length >= 2 && narrower ? usable.slice(0, 2).find((r) => r !== narrower)! : null;
    const g = governingRoadForHeight({
      roads: usable.map((r) => ({ id: r.road.id, rowWidth_m: r.width.rowForSetbacks_m as number, distanceToBuilding_m: 0, isPublic: true })),
      configuration,
      // the building can be no longer than the plot's frontage along that road
      buildingLengthAlongNarrower_m: narrower?.run.lengthM,
      distanceBetweenRoads_m,
      buildingWidthAlongWider_m: wider?.run.lengthM,
    });
    governing = usable.find((r) => r.road.id === g.road?.id) ?? null;
    governingNote = `${g.note} (${g.source})`;
  }

  return {
    plot, areaM2, areaForFarM2: deedAreaM2 && deedAreaM2 > 0 ? deedAreaM2 : areaM2, roads, governing, governingNote,
    configuration, issues: [], unregisteredEdges, edgeRoad: finalEdgeRoad,
    water: data.water.filter((w) => bboxNear(bbox(ring), w.poly[0], 30)),
  };
}
