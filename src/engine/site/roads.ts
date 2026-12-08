import type { XY } from '../types';
import type { RoadRecord } from '../data/cityData';
import { resolveRoadWidth, type ResolvedRoadWidth } from '../rules/rubric';

export type RoadAnswer =
  | { kind: 'register' }
  | { kind: 'survey'; rowM: number }
  | { kind: 'unsure' }
  | { kind: 'notPublic' }
  | { kind: 'public'; rowM: number };

/** Answer key for a plot edge that is not on a register road. */
export const edgeKey = (i: number): string => `edge:${i}`;

/**
 * Width for one road under the user's answer. Estimates never gate: only the register, a survey or a
 * user-entered public width reaches `rowForGates_m`. `rowOffsetM` (−2 for the "not sure" run)
 * applies only to roads answered `unsure`.
 */
export function resolveAnswer(road: RoadRecord, answer: RoadAnswer, rowOffsetM = 0): ResolvedRoadWidth {
  const planAnnex_m = road.planAnnexRowM;
  switch (answer.kind) {
    case 'survey':
    case 'public':
      return resolveRoadWidth({ surveyed_m: answer.rowM, planAnnex_m });
    case 'unsure': {
      if (road.registerRowM === null) return resolveRoadWidth({ planAnnex_m });
      const w = Math.max(0.5, road.registerRowM + rowOffsetM);
      const surf = road.surfaceM !== null && Math.abs(road.surfaceM - road.registerRowM) < 1e-6 ? w : road.surfaceM ?? undefined;
      return resolveRoadWidth({ bmaRegister_m: w, bmaSurface_m: surf, planAnnex_m });
    }
    default:
      return resolveRoadWidth({ bmaRegister_m: road.registerRowM ?? undefined, bmaSurface_m: road.surfaceM ?? undefined, planAnnex_m });
  }
}

/** A user-declared public road along plot edge i: its centreline runs rowM/2 outside the edge. */
export function syntheticEdgeRoad(a: XY, b: XY, i: number, rowM: number): RoadRecord {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  // outer rings are CCW, so the outside of an edge is to its right
  const o: XY = [(dy / l) * (rowM / 2), (-dx / l) * (rowM / 2)];
  const ext = 20;
  const ux = dx / l, uy = dy / l;
  return {
    id: edgeKey(i),
    name: `Unregistered road (edge ${i + 1})`,
    centreline: [[[a[0] + o[0] - ux * ext, a[1] + o[1] - uy * ext], [b[0] + o[0] + ux * ext, b[1] + o[1] + uy * ext]]],
    registerRowM: null,
    surfaceM: null,
    layer: 1,
  };
}
