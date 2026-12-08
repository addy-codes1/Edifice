/**
 * Bangkok condo rules: deterministic rubric (as researched 2026-12-08).
 *
 * Every function here is pure. The same inputs always give the same output.
 * No geometry happens here: the geometry engine measures distances, areas and
 * heights and passes the numbers in. Each result cites the clause it encodes.
 *
 * Source abbreviations (files in research/sources):
 *   PLAN  กฎกระทรวงให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2556, as amended by
 *         ข้อบัญญัติกรุงเทพมหานคร พ.ศ. 2569 (factory items only)           [01, 02]
 *   CPA   พ.ร.บ.การผังเมือง พ.ศ. 2562                                         [03]
 *   BCA   พ.ร.บ.ควบคุมอาคาร พ.ศ. 2522 (consolidated)                          [04]
 *   MR33  กฎกระทรวงฉบับที่ 33 (2535), amended to No. 69 (2564)                 [05, 06]
 *   MR55  กฎกระทรวงฉบับที่ 55 (2543), amended to No. 68 (2563)                 [07-09]
 *   MR7   กฎกระทรวงฉบับที่ 7 (2517), amended to No. 64 (2555)                  [10]
 *   BKK   ข้อบัญญัติกรุงเทพมหานคร เรื่อง ควบคุมอาคาร พ.ศ. 2544                 [11]
 *
 * Interpretation IDs (I-n) refer to the interpretations register in
 * research/bangkok-condo-rules.md.
 */

export type Status = 'PASS' | 'FAIL' | 'N/A' | 'NEEDS_INPUT' | 'FLAG';

export interface RuleResult {
  id: string;
  title: string;
  status: Status;
  value?: number;
  limit?: number;
  unit?: string;
  source: string;
  note?: string;
}

const EPS = 1e-6;
const leq = (a: number, b: number): boolean => a <= b + EPS;
const geq = (a: number, b: number): boolean => a >= b - EPS;

// ---------------------------------------------------------------------------
// 1. Zone table: PLAN ข้อ 8-33 (FAR and OSR verified from the gazette text)
// ---------------------------------------------------------------------------

export type ZoneCode =
  | 'Y1' | 'Y2' | 'Y3' | 'Y4' | 'Y5' | 'Y6' | 'Y7' | 'Y8' | 'Y9' | 'Y10'
  | 'P1' | 'P2' | 'P3' | 'P4' | 'P5'
  | 'O1' | 'O2' | 'O3'
  | 'K1' | 'K2' | 'K3' | 'K4' | 'K5'
  | 'S1' | 'S2' | 'GOV';

export interface ZoneSpec {
  thai: string;
  far: number | null; // max FAR, e.g. 8 means 8:1
  osr: number | null; // min OSR as a fraction of total floor area
  clause: string;
}

// Y = ย. (residential), P = พ. (commercial), O = อ. (industrial),
// K = ก. (rural/agricultural), S = ศ. (conservation), GOV = ส. (institutional)
export const ZONES: Record<ZoneCode, ZoneSpec> = {
  Y1: { thai: 'ย.1', far: 1, osr: 0.40, clause: 'PLAN ข้อ 8' },
  Y2: { thai: 'ย.2', far: 1.5, osr: 0.20, clause: 'PLAN ข้อ 9' },
  Y3: { thai: 'ย.3', far: 2.5, osr: 0.125, clause: 'PLAN ข้อ 10' },
  Y4: { thai: 'ย.4', far: 3, osr: 0.10, clause: 'PLAN ข้อ 11' },
  Y5: { thai: 'ย.5', far: 4, osr: 0.075, clause: 'PLAN ข้อ 12' },
  Y6: { thai: 'ย.6', far: 4.5, osr: 0.065, clause: 'PLAN ข้อ 13' },
  Y7: { thai: 'ย.7', far: 5, osr: 0.06, clause: 'PLAN ข้อ 14' },
  Y8: { thai: 'ย.8', far: 6, osr: 0.05, clause: 'PLAN ข้อ 15' },
  Y9: { thai: 'ย.9', far: 7, osr: 0.045, clause: 'PLAN ข้อ 16' },
  Y10: { thai: 'ย.10', far: 8, osr: 0.04, clause: 'PLAN ข้อ 17' },
  P1: { thai: 'พ.1', far: 5, osr: 0.06, clause: 'PLAN ข้อ 18' },
  P2: { thai: 'พ.2', far: 6, osr: 0.05, clause: 'PLAN ข้อ 19' },
  P3: { thai: 'พ.3', far: 7, osr: 0.045, clause: 'PLAN ข้อ 20' },
  P4: { thai: 'พ.4', far: 8, osr: 0.04, clause: 'PLAN ข้อ 21' },
  P5: { thai: 'พ.5', far: 10, osr: 0.03, clause: 'PLAN ข้อ 22' },
  O1: { thai: 'อ.1', far: 2, osr: 0.15, clause: 'PLAN ข้อ 23' },
  O2: { thai: 'อ.2', far: 1.5, osr: 0.20, clause: 'PLAN ข้อ 24' },
  O3: { thai: 'อ.3', far: 1, osr: 0.40, clause: 'PLAN ข้อ 25' },
  K1: { thai: 'ก.1', far: 0.5, osr: 1.00, clause: 'PLAN ข้อ 26' },
  K2: { thai: 'ก.2', far: 1, osr: 0.40, clause: 'PLAN ข้อ 27' },
  K3: { thai: 'ก.3', far: 0.5, osr: 1.00, clause: 'PLAN ข้อ 28' },
  K4: { thai: 'ก.4', far: 1, osr: 0.40, clause: 'PLAN ข้อ 29' },
  K5: { thai: 'ก.5', far: 1, osr: 0.40, clause: 'PLAN ข้อ 30' },
  S1: { thai: 'ศ.1', far: 3, osr: 0.10, clause: 'PLAN ข้อ 31' },
  S2: { thai: 'ศ.2', far: 4, osr: 0.075, clause: 'PLAN ข้อ 32' },
  GOV: { thai: 'ส.', far: null, osr: null, clause: 'PLAN ข้อ 33' },
};

// ---------------------------------------------------------------------------
// 2. Building classification: BCA ม.4, MR33 ข้อ 1, MR55 ข้อ 1, BKK ข้อ 4
// ---------------------------------------------------------------------------

export const T = {
  HIGH_RISE_M: 23.0, // อาคารสูง: >= 23 m, ground to roof deck (BCA ม.4, MR33 ข้อ1)
  XL_AREA_M2: 10_000, // อาคารขนาดใหญ่พิเศษ: >= 10,000 m² (BCA ม.4, MR33 ข้อ1)
  LARGE_AREA_M2: 2_000, // อาคารขนาดใหญ่: > 2,000 m² (MR55 ข้อ1, BKK ข้อ4(101))
  LARGE_ALT_AREA_M2: 1_000, // ... or height >= 15 m and > 1,000 m²
  LARGE_ALT_HEIGHT_M: 15.0,
  HR_ROAD_SPLIT_M2: 30_000, // MR33 ข้อ2: <= 30,000 needs ROW >= 10 m, above needs >= 18 m
} as const;

export interface BuildingFacts {
  /** Ground level to roof deck (ดาดฟ้า). Used to classify the building (I-2). */
  roofDeckHeightAboveGround_m: number;
  /** Road level to the highest part incl. parapet. Used for the road-height rule (I-2, I-3). */
  topHeightAboveRoad_m: number;
  storeysAboveGround: number;
  /** All floors incl. basements and parking, measured per MR33 "พื้นที่อาคาร" (I-4). */
  totalFloorArea_m2: number;
  maxSingleFloorArea_m2: number;
}

export interface BuildingClass {
  isHighRise: boolean;
  isExtraLarge: boolean;
  isLarge: boolean;
}

export function classifyBuilding(b: BuildingFacts): BuildingClass {
  const isHighRise = geq(b.roofDeckHeightAboveGround_m, T.HIGH_RISE_M);
  // MR33 counts all floors OR any single floor; BCA counts all floors. Union = stricter.
  const isExtraLarge =
    geq(b.totalFloorArea_m2, T.XL_AREA_M2) || geq(b.maxSingleFloorArea_m2, T.XL_AREA_M2);
  let isLarge = false;
  if (b.totalFloorArea_m2 > T.LARGE_AREA_M2 || b.maxSingleFloorArea_m2 > T.LARGE_AREA_M2) {
    isLarge = true;
  } else if (
    geq(b.roofDeckHeightAboveGround_m, T.LARGE_ALT_HEIGHT_M) &&
    b.totalFloorArea_m2 > T.LARGE_ALT_AREA_M2
  ) {
    isLarge = true;
  }
  return { isHighRise, isExtraLarge, isLarge };
}

// ---------------------------------------------------------------------------
// 3. Gates: can this building exist on this site at all?
// ---------------------------------------------------------------------------

export interface ZoneUseInput {
  zone: ZoneCode;
  /** I-7: whole-building floor area when the building is mainly a condo. */
  condoFloorArea_m2: number;
  /** ROW width of the widest public road the plot fronts. */
  frontRoadROW_m: number;
  /** PLAN ข้อ 37: 500 m measured from the station platform boundary. */
  within500mOfStation: boolean;
  /** ย.5 and ย.6 only: BMA / NHA / CODI low-income housing. */
  isStateLowIncomeProject?: boolean;
}

/** G-1. Does the zone allow a condo (อาคารอยู่อาศัยรวม) of this size? */
export function ruleZonePermitsCondo(i: ZoneUseInput): RuleResult {
  const base = {
    id: 'G-1',
    title: 'Zone permits a condominium of this size',
    source: ZONES[i.zone].clause,
    value: i.condoFloorArea_m2,
    unit: 'm²',
  };
  const z = i.zone;
  const a = i.condoFloorArea_m2;

  if (z === 'Y8' || z === 'Y9' || z === 'Y10' || z === 'P4' || z === 'P5') {
    return { ...base, status: 'PASS', note: 'Zone clause has no restriction on อาคารอยู่อาศัยรวม.' };
  }
  if (z === 'Y5' || z === 'Y6' || z === 'Y7') {
    if (leq(a, 10_000)) return { ...base, status: 'PASS', limit: 10_000 };
    if (geq(i.frontRoadROW_m, 30)) {
      return { ...base, status: 'PASS', note: 'Allowed via ROW >= 30 m; PLAN ข้อ 36(4) access conditions apply (G-2).' };
    }
    if (i.within500mOfStation) return { ...base, status: 'PASS', note: 'Allowed within 500 m of a station.' };
    if ((z === 'Y5' || z === 'Y6') && i.isStateLowIncomeProject === true) {
      return { ...base, status: 'PASS', note: 'State low-income housing exception (ข้อ 12/13 (11)(ข)).' };
    }
    return { ...base, status: 'FAIL', limit: 10_000, note: 'Condo > 10,000 m² needs ROW >= 30 m or a station within 500 m.' };
  }
  if (z === 'P1') {
    if (leq(a, 5_000)) return { ...base, status: 'PASS', limit: 5_000 };
    return { ...base, status: 'FAIL', limit: 5_000, note: 'พ.1 prohibits condos > 5,000 m² with no exception.' };
  }
  if (z === 'P2' || z === 'P3') {
    if (leq(a, 5_000)) return { ...base, status: 'PASS', limit: 5_000 };
    if (leq(a, 10_000)) {
      if (geq(i.frontRoadROW_m, 16)) {
        return { ...base, status: 'PASS', note: 'Allowed via ROW >= 16 m; PLAN ข้อ 36(3) access conditions apply (G-2).' };
      }
      if (i.within500mOfStation) return { ...base, status: 'PASS', note: 'Allowed within 500 m of a station.' };
      return { ...base, status: 'FAIL', limit: 5_000, note: '5,000-10,000 m² needs ROW >= 16 m or a station within 500 m.' };
    }
    if (geq(i.frontRoadROW_m, 30)) {
      return { ...base, status: 'PASS', note: 'Allowed via ROW >= 30 m; PLAN ข้อ 36(4) access conditions apply (G-2).' };
    }
    if (i.within500mOfStation) return { ...base, status: 'PASS', note: 'Allowed within 500 m of a station.' };
    return { ...base, status: 'FAIL', limit: 10_000, note: '> 10,000 m² needs ROW >= 30 m or a station within 500 m.' };
  }
  return { ...base, status: 'NEEDS_INPUT', note: 'Condo use rules for this zone were not researched (out of scope).' };
}

export interface RoadExceptionAccessInput {
  /** The ROW width named in the zone exception being relied on. */
  requiredROW_m: 10 | 12 | 16 | 30;
  thatRoadROW_m: number;
  frontageOnThatRoad_m: number;
  /** I-8: the access road must run continuously to other public roads; we read
   *  "ด้านหนึ่ง / อีกด้านหนึ่ง" as its two ends. User-attested. */
  connectingROW_endA_m?: number;
  connectingROW_endB_m?: number;
  /** I-9: the whole plot must lie within the depth limit of the ROW edge. */
  farthestPlotPointFromROWEdge_m: number;
}

const ACCESS_TABLE: Record<10 | 12 | 16 | 30, { frontage: number; endHi: number; endLo: number; depth: number }> = {
  10: { frontage: 12, endHi: 10, endLo: 8, depth: 200 }, // PLAN ข้อ 36(1)
  12: { frontage: 12, endHi: 12, endLo: 8, depth: 200 }, // PLAN ข้อ 36(2)
  16: { frontage: 16, endHi: 16, endLo: 12, depth: 300 }, // PLAN ข้อ 36(3)
  30: { frontage: 30, endHi: 30, endLo: 16, depth: 500 }, // PLAN ข้อ 36(4)
};

/** G-2. Access conditions when a use is allowed only "ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า X" (not via a station). */
export function ruleRoadExceptionAccess(i: RoadExceptionAccessInput): RuleResult {
  const t = ACCESS_TABLE[i.requiredROW_m];
  const base = { id: 'G-2', title: `Road-exception access (ROW >= ${i.requiredROW_m} m)`, source: 'PLAN ข้อ 36 (as corrected 9 Oct 2556)' };
  if (i.thatRoadROW_m < i.requiredROW_m - EPS) {
    return { ...base, status: 'FAIL', value: i.thatRoadROW_m, limit: i.requiredROW_m, unit: 'm', note: 'Road narrower than the exception requires.' };
  }
  if (i.frontageOnThatRoad_m < t.frontage - EPS) {
    return { ...base, status: 'FAIL', value: i.frontageOnThatRoad_m, limit: t.frontage, unit: 'm', note: 'Frontage on that road too short.' };
  }
  if (i.farthestPlotPointFromROWEdge_m > t.depth + EPS) {
    return { ...base, status: 'FAIL', value: i.farthestPlotPointFromROWEdge_m, limit: t.depth, unit: 'm', note: 'Plot extends beyond the depth limit.' };
  }
  if (i.connectingROW_endA_m === undefined || i.connectingROW_endB_m === undefined) {
    return { ...base, status: 'NEEDS_INPUT', note: `Confirm the road connects to public roads with ROW >= ${t.endHi} m and >= ${t.endLo} m.` };
  }
  const hi = Math.max(i.connectingROW_endA_m, i.connectingROW_endB_m);
  const lo = Math.min(i.connectingROW_endA_m, i.connectingROW_endB_m);
  if (geq(hi, t.endHi) && geq(lo, t.endLo)) return { ...base, status: 'PASS' };
  return { ...base, status: 'FAIL', note: `Connections must be >= ${t.endHi} m and >= ${t.endLo} m.` };
}

export interface Frontage {
  roadROW_m: number;
  roadIsPublic: boolean;
  /** Length of the plot side touching this road. */
  length_m: number;
  /** User-attested: ROW of the public road this road continues to (MR33 ข้อ2). */
  roadContinuesToPublicROW_m?: number;
}

/** G-3. Site frontage for a high-rise or extra-large building (MR33 ข้อ 2). */
export function ruleHighRiseSiteFrontage(
  cls: BuildingClass,
  totalFloorArea_m2: number,
  frontages: Frontage[],
  accessStripMinWidth_m?: number,
): RuleResult {
  const base = { id: 'G-3', title: 'High-rise / extra-large site frontage', source: 'MR33 ข้อ 2' };
  if (!cls.isHighRise && !cls.isExtraLarge) return { ...base, status: 'N/A' };
  const minROW = totalFloorArea_m2 > T.HR_ROAD_SPLIT_M2 ? 18 : 10;
  let best: Frontage | null = null;
  for (const f of frontages) {
    if (f.roadIsPublic && geq(f.length_m, 12) && geq(f.roadROW_m, minROW)) {
      if (best === null || f.roadROW_m > best.roadROW_m) best = f;
    }
  }
  if (best === null) {
    return { ...base, status: 'FAIL', limit: minROW, unit: 'm', note: `Needs a side >= 12 m on a public road with ROW >= ${minROW} m.` };
  }
  if (best.roadContinuesToPublicROW_m === undefined) {
    return { ...base, status: 'NEEDS_INPUT', note: `Confirm the road runs continuously to another public road with ROW >= ${minROW} m.` };
  }
  if (best.roadContinuesToPublicROW_m < minROW - EPS) {
    return { ...base, status: 'FAIL', value: best.roadContinuesToPublicROW_m, limit: minROW, unit: 'm', note: 'Connecting road too narrow.' };
  }
  if (accessStripMinWidth_m === undefined) {
    return { ...base, status: 'NEEDS_INPUT', note: 'Provide the min width of the clear strip from the frontage to the building (>= 12 m).' };
  }
  if (accessStripMinWidth_m < 12 - EPS) {
    return { ...base, status: 'FAIL', value: accessStripMinWidth_m, limit: 12, unit: 'm', note: 'Frontage strip must be >= 12 m wide up to the building and kept clear for fire trucks.' };
  }
  return { ...base, status: 'PASS', value: best.roadROW_m, limit: minROW, unit: 'm' };
}

// ---------------------------------------------------------------------------
// 4. Envelope parameters: how far the building must stay from each edge, and how tall
// ---------------------------------------------------------------------------

/**
 * E-1. Building-line setback from a public road, measured from the plot
 * boundary (assumed = road ROW edge). BKK ข้อ 50 and MR55 ข้อ 41, plus
 * MR33 ข้อ 4 for high-rise / extra-large. Under I-1 the stricter applies, so
 * the BKK small-house exemption is not used (MR55 has none).
 * If a planned widening line exists (PLAN ข้อ 36 last para), pass that ROW and
 * measure from the planned edge (I-10).
 */
export function roadSetbackFromBoundary_m(roadROW_m: number, b: BuildingFacts, cls: BuildingClass): number {
  let fromCentre = 0;
  let fromEdge = 0;
  if (roadROW_m < 6) {
    fromCentre = 3; // ว.1: any building near a road < 6 m wide
  }
  const para2 = b.storeysAboveGround > 2 || b.topHeightAboveRoad_m > 8 || cls.isLarge;
  if (para2) {
    if (roadROW_m < 10) {
      fromCentre = Math.max(fromCentre, 6);
    } else if (roadROW_m <= 20) {
      fromEdge = roadROW_m / 10;
    } else {
      fromEdge = 2;
    }
  }
  let s = Math.max(fromEdge, fromCentre - roadROW_m / 2, 0);
  if (cls.isHighRise || cls.isExtraLarge) {
    s = Math.max(s, 6); // MR33 ข้อ 4: >= 6 m from public roads
  }
  return s;
}

export interface ClearanceInput {
  cls: BuildingClass;
  /** Highest part of the whole building (used by MR55 ข้อ50 and BKK ข้อ55). */
  buildingTopHeight_m: number;
  /** Top of the storey being placed (BKK ข้อ54 works per storey). */
  floorTop_m: number;
  /** 1 = ground storey. */
  storeyIndex: number;
  wallHasOpenings: boolean;
  isBelowGround?: boolean;
}

/** E-2. Minimum distance from a non-road plot boundary (neighbouring land). */
export function boundaryClearance_m(i: ClearanceInput): number {
  if (i.cls.isHighRise || i.cls.isExtraLarge) {
    return 6; // MR33 ข้อ 4: whole outline above and below ground (foundations excepted)
  }
  if (i.isBelowGround === true) {
    return 0; // I-17: no basement clearance rule found for non-high-rise buildings
  }
  let c = i.buildingTopHeight_m <= 15 + EPS ? 1 : 2; // BKK ข้อ 55: clear space all round
  if (i.wallHasOpenings) {
    const bkk54 = i.storeyIndex >= 3 || i.floorTop_m > 9 + EPS ? 3 : 2; // BKK ข้อ 54 (per storey)
    const mr55 = i.buildingTopHeight_m <= 9 + EPS ? 2 : 3; // MR55 ข้อ 50 (whole-building height)
    c = Math.max(c, bkk54, mr55);
  } else {
    c = Math.max(c, 0.5); // MR55 ข้อ 50 ว.2 blank wall; BKK ข้อ 55 already >= 1
  }
  return c;
}

/** E-3. Water-body setback (MR55 ข้อ 42). Parking lots, fences, piers etc. are exempt. */
export function waterSetback_m(kind: 'canal' | 'large-water-body', width_m: number): number {
  if (kind === 'large-water-body') return 12;
  if (width_m < 10) return 3;
  return 6;
}

/** E-4a. Height-vs-road rule (BKK ข้อ 49, MR55 ข้อ 44): H at a point <= 2 × horizontal distance to the far ROW edge. */
export function maxHeightAtPoint_m(distanceToFarRoadEdge_m: number): number {
  return 2 * distanceToFarRoadEdge_m;
}

/** E-4b. Same rule inverted: the minimum distance from the near ROW edge for a part of height H. */
export function minDistanceFromNearRoadEdge_m(topHeight_m: number, governingROW_m: number): number {
  return Math.max(0, topHeight_m / 2 - governingROW_m);
}

export interface RoadNearBuilding {
  id: string;
  rowWidth_m: number;
  distanceToBuilding_m: number;
  isPublic: boolean;
  /** Width of the access from the building to this road (BKK ข้อ49 ว.2). */
  accessWidthToRoad_m?: number;
}

export interface GoverningRoadInput {
  roads: RoadNearBuilding[];
  configuration: 'single' | 'corner' | 'between-two';
  /** corner: building length along the narrower road (MR55 ข้อ46: <= 60 m). */
  buildingLengthAlongNarrower_m?: number;
  /** between-two: distance between the two roads and building width along the wider one (MR55 ข้อ45: both <= 60 m). */
  distanceBetweenRoads_m?: number;
  buildingWidthAlongWider_m?: number;
}

/** E-4c. Which road governs the height-vs-road rule. */
export function governingRoadForHeight(i: GoverningRoadInput): { road: RoadNearBuilding | null; source: string; note: string } {
  const pub = i.roads.filter((r) => r.isPublic);
  if (pub.length === 0) {
    return { road: null, source: 'BKK ข้อ 49', note: 'No public road: the rule cannot be evaluated (NEEDS_INPUT).' };
  }
  let wide80: RoadNearBuilding | null = null;
  for (const r of pub) {
    const access = r.accessWidthToRoad_m === undefined ? 0 : r.accessWidthToRoad_m;
    if (r.rowWidth_m >= 80 - EPS && r.distanceToBuilding_m <= 100 + EPS && access >= 12 - EPS) {
      if (wide80 === null || r.rowWidth_m > wide80.rowWidth_m) wide80 = r;
    }
  }
  if (wide80 !== null) {
    return { road: wide80, source: 'BKK ข้อ 49 ว.2', note: 'Within 100 m of a road >= 80 m wide with access >= 12 m: use the widest road.' };
  }
  let nearest = pub[0];
  let widest = pub[0];
  for (const r of pub) {
    if (r.distanceToBuilding_m < nearest.distanceToBuilding_m) nearest = r;
    if (r.rowWidth_m > widest.rowWidth_m) widest = r;
  }
  if (i.configuration === 'corner' && widest.rowWidth_m > nearest.rowWidth_m) {
    if (i.buildingLengthAlongNarrower_m !== undefined && i.buildingLengthAlongNarrower_m <= 60 + EPS) {
      return { road: widest, source: 'MR55 ข้อ 46', note: 'Corner of two unequal roads: use the wider road.' };
    }
    return { road: nearest, source: 'BKK ข้อ 49 / MR55 ข้อ 44', note: 'Corner, but length along the narrower road is > 60 m or unknown: fall back to the nearest road (I-16).' };
  }
  if (i.configuration === 'between-two' && widest.rowWidth_m > nearest.rowWidth_m) {
    if (
      i.distanceBetweenRoads_m !== undefined && i.distanceBetweenRoads_m <= 60 + EPS &&
      i.buildingWidthAlongWider_m !== undefined && i.buildingWidthAlongWider_m <= 60 + EPS
    ) {
      return { road: widest, source: 'MR55 ข้อ 45', note: 'Between two unequal roads <= 60 m apart: use the wider road.' };
    }
    return { road: nearest, source: 'BKK ข้อ 49 / MR55 ข้อ 44', note: 'Conditions of MR55 ข้อ45 not met: fall back to the nearest road (I-16).' };
  }
  return { road: nearest, source: 'BKK ข้อ 49 / MR55 ข้อ 44', note: 'General case: nearest public road.' };
}

// ---------------------------------------------------------------------------
// 5. Aggregate checks: totals over the whole design
// ---------------------------------------------------------------------------

export interface FarBonusInput {
  zone: ZoneCode;
  plotArea_m2: number;
  /** PLAN ข้อ 55: rainwater retention volume (m³). */
  rainwaterStorage_m3?: number;
  /** PLAN ข้อ 56: green-building certification level 1-4 (0 = none). */
  greenLevel?: 0 | 1 | 2 | 3 | 4;
  /** PLAN ข้อ 52: floor area of low-income / below-market / original-resident housing provided. */
  affordableHousingArea_m2?: number;
  /** PLAN ข้อ 53 / 54 apply only to อาคารสาธารณะ (I-11). A condo is not one; a hotel is (MR55 ข้อ 1). */
  isPublicBuilding?: boolean;
  publicOpenSpace_m2?: number; // ข้อ 53, zones ย.8-ย.10 and พ.2-พ.5
  extraPublicParkingSpaces?: number; // ข้อ 54
  /** ข้อ 54 lists only 8 park-and-ride stations: ศูนย์วัฒนธรรมแห่งประเทศไทย, อ่อนนุช, ลาดกระบัง,
   *  หัวหมาก, บางบำหรุ, ตลิ่งชัน, อุดมสุข, แบริ่ง. None is within 500 m of ย.10-8. */
  within500mOfListedParkAndRideStation?: boolean;
}

/** FAR bonus as a fraction of base FAR (I-12): FAR_eff = FAR × (1 + fraction), fraction <= 0.20 (ข้อ 57). */
export function farBonusFraction(i: FarBonusInput): { fraction: number; parts: Record<string, number> } {
  const spec = ZONES[i.zone];
  const parts: Record<string, number> = {};
  if (spec.far === null || i.plotArea_m2 <= 0) return { fraction: 0, parts };
  const baseGFA = spec.far * i.plotArea_m2;

  // ข้อ 55 rainwater: >= 1 m³ per 50 m² of land gives 5%, then pro rata, max 20%.
  if (i.rainwaterStorage_m3 !== undefined && i.rainwaterStorage_m3 > 0) {
    const ratio = i.rainwaterStorage_m3 / (i.plotArea_m2 / 50);
    if (ratio >= 1 - EPS) parts.rainwater = Math.min(0.2, 0.05 * ratio);
    else parts.rainwater = 0;
  }
  // ข้อ 56 green building.
  if (i.greenLevel !== undefined && i.greenLevel > 0) {
    const table: Record<0 | 1 | 2 | 3 | 4, number> = { 0: 0, 1: 0.05, 2: 0.1, 3: 0.15, 4: 0.2 };
    parts.green = table[i.greenLevel];
  }
  // ข้อ 52 affordable housing: <= 20%, and added floor area <= 4 × affordable area.
  if (i.affordableHousingArea_m2 !== undefined && i.affordableHousingArea_m2 > 0) {
    parts.affordable = Math.min(0.2, (4 * i.affordableHousingArea_m2) / baseGFA);
  }
  // ข้อ 53 public open space: public buildings only, in ย.8-ย.10 and พ.2-พ.5.
  const z53 = ['Y8', 'Y9', 'Y10', 'P2', 'P3', 'P4', 'P5'].includes(i.zone);
  if (i.isPublicBuilding === true && z53 && i.publicOpenSpace_m2 !== undefined && i.publicOpenSpace_m2 > 0) {
    parts.publicOpenSpace = Math.min(0.2, (5 * i.publicOpenSpace_m2) / baseGFA);
  }
  // ข้อ 54 public parking near a listed park-and-ride station: public buildings only; <= 30 m² per extra space.
  if (
    i.isPublicBuilding === true && i.within500mOfListedParkAndRideStation === true &&
    i.extraPublicParkingSpaces !== undefined && i.extraPublicParkingSpaces > 0
  ) {
    parts.publicParking = Math.min(0.2, (30 * i.extraPublicParkingSpaces) / baseGFA);
  }
  let sum = 0;
  for (const k of Object.keys(parts)) sum += parts[k];
  return { fraction: Math.min(0.2, sum), parts };
}

/** A-1. Plan FAR (PLAN zone clause (1) + ข้อ 51-57). */
export function rulePlanFAR(zone: ZoneCode, plotArea_m2: number, totalFloorArea_m2: number, bonusFraction: number, subdividedFromUsedPlot?: boolean): RuleResult {
  const spec = ZONES[zone];
  const base = { id: 'A-1', title: 'Floor area ratio (plan)', source: `${spec.clause} (1); ข้อ 51-57`, unit: 'm²' };
  if (spec.far === null) return { ...base, status: 'NEEDS_INPUT', note: 'Zone ส. has no FAR.' };
  if (subdividedFromUsedPlot === true) {
    return { ...base, status: 'NEEDS_INPUT', note: 'Plot split from an already-used plot: FAR must be checked across all plots split from it.' };
  }
  const b = Math.min(Math.max(bonusFraction, 0), 0.2);
  const limit = spec.far * (1 + b) * plotArea_m2;
  return {
    ...base,
    status: leq(totalFloorArea_m2, limit) ? 'PASS' : 'FAIL',
    value: totalFloorArea_m2,
    limit,
    note: `FAR ${spec.far}:1 × (1 + ${b.toFixed(3)} bonus)`,
  };
}

/** A-2. FAR cap of 10:1 for high-rise / extra-large buildings (MR33 ข้อ 5). Binds in พ.5 when bonuses apply. */
export function ruleHighRiseFAR10(cls: BuildingClass, plotArea_m2: number, totalFloorArea_m2: number): RuleResult {
  const base = { id: 'A-2', title: 'FAR <= 10:1 for high-rise / extra-large', source: 'MR33 ข้อ 5', unit: 'm²' };
  if (!cls.isHighRise && !cls.isExtraLarge) return { ...base, status: 'N/A' };
  const limit = 10 * plotArea_m2;
  return { ...base, status: leq(totalFloorArea_m2, limit) ? 'PASS' : 'FAIL', value: totalFloorArea_m2, limit };
}

/** A-3. Open space ratio (OSR): uncovered open space / total floor area >= zone minimum. */
export function rulePlanOSR(zone: ZoneCode, openSpace_m2: number, totalFloorArea_m2: number): RuleResult {
  const spec = ZONES[zone];
  const base = { id: 'A-3', title: 'Open space ratio (plan)', source: `${spec.clause} (2)` };
  if (spec.osr === null) return { ...base, status: 'NEEDS_INPUT', note: 'Zone ส. has no OSR.' };
  if (totalFloorArea_m2 <= 0) return { ...base, status: 'N/A' };
  const ratio = openSpace_m2 / totalFloorArea_m2;
  return { ...base, status: geq(ratio, spec.osr) ? 'PASS' : 'FAIL', value: ratio, limit: spec.osr, unit: 'ratio' };
}

/** A-4. At least 50% of the open space must be permeable ground for planting (zone clause (2), last sentence). */
export function rulePermeable(openSpace_m2: number, permeableSoil_m2: number, grassPaveFireLane_m2 = 0, fireLaneCountsAsPermeable = false): RuleResult {
  const counted = permeableSoil_m2 + (fireLaneCountsAsPermeable ? grassPaveFireLane_m2 : 0);
  const limit = 0.5 * openSpace_m2;
  return {
    id: 'A-4',
    title: 'Permeable planting area >= 50% of open space',
    source: 'PLAN zone clause (2) (verified for ย.8-ย.10, พ.3-พ.5)',
    status: geq(counted, limit) ? 'PASS' : 'FAIL',
    value: counted,
    limit,
    unit: 'm²',
    note: fireLaneCountsAsPermeable ? 'Grass-pave fire lane counted (I-15 toggle ON).' : 'Fire lane not counted as permeable (I-15 default).',
  };
}

/**
 * A-5. Building-control open space. Both tests apply (I-1).
 * Residential (any residential use in the building): 30%. Otherwise (office, hotel, shops): 10%.
 * BKK ข้อ 52(1)-(2) and MR33 ข้อ 6 measure against the land; MR55 ข้อ 33 against the largest floor.
 * A hotel counts as non-residential: MR55 lists โรงแรม as an อาคารสาธารณะ (I-21).
 */
export function ruleBuildingControlOpenSpace(plotArea_m2: number, openSpace_m2: number, maxSingleFloorArea_m2: number, hasResidentialUse = true): RuleResult[] {
  const r = hasResidentialUse ? 0.3 : 0.1;
  const pct = hasResidentialUse ? '30%' : '10%';
  const landLimit = r * plotArea_m2;
  const floorLimit = r * maxSingleFloorArea_m2;
  return [
    {
      id: 'A-5a', title: `Open space >= ${pct} of land`, source: hasResidentialUse ? 'BKK ข้อ 52(1); MR33 ข้อ 6(1)' : 'BKK ข้อ 52(2); MR33 ข้อ 6(2)',
      status: geq(openSpace_m2, landLimit) ? 'PASS' : 'FAIL', value: openSpace_m2, limit: landLimit, unit: 'm²',
    },
    {
      id: 'A-5b', title: `Open space >= ${pct} of the largest floor`, source: hasResidentialUse ? 'MR55 ข้อ 33(1)' : 'MR55 ข้อ 33(2)',
      status: geq(openSpace_m2, floorLimit) ? 'PASS' : 'FAIL', value: openSpace_m2, limit: floorLimit, unit: 'm²',
    },
  ];
}

/** A-6. Every condo unit >= 20 m² (MR55 ข้อ 19). */
export function ruleMinUnitSize(unitAreas_m2: number[]): RuleResult {
  let smallest = Infinity;
  for (const a of unitAreas_m2) if (a < smallest) smallest = a;
  const base = { id: 'A-6', title: 'Condo unit >= 20 m²', source: 'MR55 ข้อ 19', limit: 20, unit: 'm²' };
  if (unitAreas_m2.length === 0) return { ...base, status: 'NEEDS_INPUT' };
  return { ...base, status: geq(smallest, 20) ? 'PASS' : 'FAIL', value: smallest };
}

export interface ParkingInput {
  unitAreas_m2: number[];
  /** I-13: the large-building rate uses floor area excluding parking (avoids circularity). */
  nonParkingFloorArea_m2: number;
  isLarge: boolean;
  shop_m2?: number; // อาคารพาณิชย์ (BKK ข้อ 84(18)): 1 per 60 m², applies from 300 m²
  /** Net office area: rooms of that use, excluding toilets, lifts, vaults, unoccupied stores (BKK ข้อ 83 last para). */
  office_m2?: number; // สำนักงาน (ข้อ 84(6)): 1 per 60 m², applies from 300 m²
  restaurantSeating_m2?: number; // ภัตตาคาร (ข้อ 84(4)): 10 for the first 150 m², then 1 per 20 m²
  hotelRooms?: number; // โรงแรม (ข้อ 84(2))
  hotelLobby_m2?: number; // MR7 ข้อ 3(1)(ข) as amended by No. 64: 1 per 10 m² of ห้องโถง
  hotelCommercial_m2?: number; // MR7 ข้อ 3(1)(ข): 1 per 20 m² of commercial area inside the hotel
}

/** BKK ข้อ 84(2): hotel parking by room count, rounded up per ข้อ 85. */
export function hotelParkingByRooms(rooms: number): number {
  if (rooms <= 0) return 0;
  if (rooms <= 30) return 10;
  if (rooms <= 100) return 10 + Math.ceil((rooms - 30) / 5 - EPS);
  return 24 + Math.ceil((rooms - 100) / 10 - EPS); // 24 = 10 + 70/5 for the first 100 rooms
}

/** A-7a. Required parking spaces (BKK ข้อ 83-85; consistent with MR7 ข้อ 3(1) for inner Bangkok). */
export function requiredParking(i: ParkingInput): number {
  let perUse = 0;
  let bigUnits = 0;
  for (const a of i.unitAreas_m2) if (geq(a, 60)) bigUnits += 1; // ข้อ 83(3), 84(3)
  perUse += bigUnits;
  if (i.shop_m2 !== undefined && geq(i.shop_m2, 300)) perUse += Math.ceil(i.shop_m2 / 60 - EPS);
  if (i.office_m2 !== undefined && geq(i.office_m2, 300)) perUse += Math.ceil(i.office_m2 / 60 - EPS);
  if (i.restaurantSeating_m2 !== undefined && geq(i.restaurantSeating_m2, 150)) {
    perUse += 10 + Math.ceil(Math.max(0, i.restaurantSeating_m2 - 150) / 20 - EPS);
  }
  if (i.hotelRooms !== undefined && i.hotelRooms > 0) {
    const bkk = hotelParkingByRooms(i.hotelRooms);
    // MR7 counts lobby and in-hotel commercial area instead of rooms; apply whichever is larger (I-1).
    const lobby = i.hotelLobby_m2 === undefined ? 0 : i.hotelLobby_m2;
    const comm = i.hotelCommercial_m2 === undefined ? 0 : i.hotelCommercial_m2;
    let mr7 = 0;
    if (geq(lobby + comm, 300)) mr7 = Math.ceil(lobby / 10 - EPS) + Math.ceil(comm / 20 - EPS);
    perUse += Math.max(bkk, mr7);
  }
  if (i.isLarge) {
    const byArea = Math.ceil(i.nonParkingFloorArea_m2 / 120 - EPS); // ข้อ 84(16)
    return Math.max(perUse, byArea); // "ให้ถือที่จอดรถจำนวนที่มากกว่าเป็นเกณฑ์"
  }
  return perUse;
}

export function ruleParking(i: ParkingInput, provided: number): RuleResult {
  const req = requiredParking(i);
  return {
    id: 'A-7', title: 'Parking spaces provided >= required', source: 'BKK ข้อ 83-85; MR7 ข้อ 2-3',
    status: provided >= req ? 'PASS' : 'FAIL', value: provided, limit: req, unit: 'spaces',
  };
}

/**
 * A-7b. Design helper, not law: the largest residential floor area R such that
 * R + m2PerSpace × ceil(R / 120) <= totalGFA (parking counts toward GFA, I-4).
 */
export function maxResidentialWithParking(totalGFA_m2: number, m2PerSpace: number): { residential_m2: number; spaces: number } {
  let best = { residential_m2: 0, spaces: 0 };
  const maxN = Math.ceil(totalGFA_m2 / m2PerSpace);
  for (let n = 0; n <= maxN; n++) {
    const r = Math.min(120 * n, totalGFA_m2 - m2PerSpace * n);
    if (r > best.residential_m2 + EPS) best = { residential_m2: r, spaces: n };
  }
  return best;
}

/** A-8. EIA flag: condo >= 80 units or >= 4,000 m² usable area (MNRE notification 2566; secondary sources, I-14). */
export function ruleEIA(unitCount: number, usableFloorArea_m2: number): RuleResult {
  const needs = unitCount >= 80 || geq(usableFloorArea_m2, 4_000);
  return {
    id: 'A-8', title: 'Environmental impact assessment (EIA) required', source: 'MNRE EIA notification 2566 (+ No. 2, 2568)',
    status: needs ? 'FLAG' : 'PASS', value: unitCount, limit: 80, unit: 'units',
    note: needs ? 'EIA approval needed before a permit is issued; adds months, not a design failure.' : undefined,
  };
}

// ---------------------------------------------------------------------------
// 5b. Building types other than condo (research section 14)
// ---------------------------------------------------------------------------

export type BuildingUse = 'condo' | 'apartment' | 'hotel' | 'office';

/** Condo and rental apartment are both อาคารอยู่อาศัยรวม; the law does not distinguish ownership. */
export function isResidentialUse(u: BuildingUse): boolean {
  return u === 'condo' || u === 'apartment';
}

/** MR55 ข้อ 1 lists โรงแรม as an อาคารสาธารณะ; offices are not listed (I-20). Drives PLAN ข้อ 53/54 bonuses. */
export function isPublicBuildingUse(u: BuildingUse): boolean {
  return u === 'hotel';
}

export interface TypeRules {
  /** A-5: 30% open space (residential) vs 10% (other). */
  openSpaceResidential: boolean;
  /** PLAN ข้อ 53/54 bonuses apply only to อาคารสาธารณะ (I-11, I-20). */
  publicBuilding: boolean;
  /** What the headline counts. */
  unitLabel: 'units' | 'rooms' | 'net m²';
}

/** Which rule variants a building type triggers (I-20, I-21). */
export function rulesFor(use: BuildingUse): TypeRules {
  return {
    openSpaceResidential: isResidentialUse(use),
    publicBuilding: isPublicBuildingUse(use),
    unitLabel: isResidentialUse(use) ? 'units' : use === 'hotel' ? 'rooms' : 'net m²',
  };
}

/** A-8b. EIA flag by use. Residential and hotel thresholds are secondary-sourced (I-14); office is uncertain (G-3). */
export function ruleEIAByUse(i: { use: BuildingUse; units?: number; hotelRooms?: number; usableFloorArea_m2: number; cls: BuildingClass; dailyGoodsRetail_m2?: number }): RuleResult {
  const base = { id: 'A-8', title: 'Environmental impact assessment (EIA) required', source: 'MNRE EIA notification 2566 (+ No. 2, 2568)' };
  const retail = i.dailyGoodsRetail_m2 === undefined ? 0 : i.dailyGoodsRetail_m2;
  if ((i.cls.isHighRise || i.cls.isExtraLarge) && retail > 0 && (geq(i.usableFloorArea_m2, 10_000) || i.cls.isHighRise)) {
    return { ...base, status: 'FLAG', note: 'High-rise or >= 10,000 m² building with retail use: EIA under the 2568 amendment (ลำดับ 27).' };
  }
  if (isResidentialUse(i.use)) {
    const units = i.units === undefined ? 0 : i.units;
    const needs = units >= 80 || geq(i.usableFloorArea_m2, 4_000);
    return { ...base, status: needs ? 'FLAG' : 'PASS', value: units, limit: 80, unit: 'units' };
  }
  if (i.use === 'hotel') {
    const rooms = i.hotelRooms === undefined ? 0 : i.hotelRooms;
    const needs = rooms >= 80 || geq(i.usableFloorArea_m2, 4_000);
    return { ...base, status: needs ? 'FLAG' : 'PASS', value: rooms, limit: 80, unit: 'rooms' };
  }
  // office
  if ((i.cls.isHighRise || i.cls.isExtraLarge) && geq(i.usableFloorArea_m2, 10_000)) {
    return { ...base, status: 'FLAG', note: 'Possibly required for private offices >= 10,000 m² (ลำดับ 27.3); not verified in the gazette text (G-3).' };
  }
  return { ...base, status: 'PASS' };
}

/**
 * G-4. BMA Ordinance 2548 on retail/wholesale buildings, Area 3 (covers all of ย.10-8 per the BMA overlay layer).
 * "อาคารพาณิชยกรรมประเภทค้าปลีกค้าส่ง" = >= 300 m² usable area selling a wide range of daily consumer goods
 * (supermarket-type), excluding public-health markets and community-product shops. Restaurants, cafés and
 * specialty shops are not this type (I-22).
 */
export function ruleBkkRetail2548Area3(i: {
  dailyGoodsRetailUsable_m2: number;
  frontRoadROW_m: number;
  connectsToEqualOrWiderPublicRoad?: boolean;
  drivewayDistanceToMajorJunction_m?: number; // junction of public roads with ROW >= 12 m
  frontSetback_m?: number;
  sideRearSetback_m?: number;
  openSpaceFractionOfPlot?: number;
  plantedFractionOfOpenSpace?: number;
  distanceToTempleSchoolHospitalMonument_m?: number;
}): RuleResult {
  const base = { id: 'G-4', title: 'BMA retail ordinance 2548, Area 3', source: 'ข้อบัญญัติ กทม. พ.ศ. 2548 (ค้าปลีกค้าส่ง) ข้อ 4(ค)', value: i.dailyGoodsRetailUsable_m2, unit: 'm²' };
  const a = i.dailyGoodsRetailUsable_m2;
  if (a < 300 - EPS) return { ...base, status: 'N/A', note: 'Below 300 m²: not a retail/wholesale building under this ordinance.' };
  if (a > 1_000 + EPS) return { ...base, status: 'FAIL', limit: 1_000, note: 'Prohibited above 1,000 m² in Area 3.' };
  if (i.frontRoadROW_m < 30 - EPS) return { ...base, status: 'FAIL', note: 'Needs frontage on a public road with ROW >= 30 m (ข้อ 4(ค)(1)).' };
  const need = (msg: string): RuleResult => ({ ...base, status: 'NEEDS_INPUT', note: msg });
  const fail = (msg: string): RuleResult => ({ ...base, status: 'FAIL', note: msg });
  if (i.connectsToEqualOrWiderPublicRoad === undefined) return need('Confirm the road joins a public road at least as wide (1).');
  if (i.connectsToEqualOrWiderPublicRoad !== true) return fail('Road must join a public road at least as wide (1).');
  if (i.drivewayDistanceToMajorJunction_m === undefined) return need('Driveway distance to junctions of roads >= 12 m (2).');
  if (i.drivewayDistanceToMajorJunction_m < 200 - EPS) return fail('Driveway must be >= 200 m from a junction of roads >= 12 m (2).');
  if (i.frontSetback_m === undefined) return need('Front setback (3).');
  if (i.frontSetback_m < 50 - EPS) return fail('Front setback must be >= 50 m (3).');
  if (i.sideRearSetback_m === undefined) return need('Side and rear setbacks (4).');
  if (i.sideRearSetback_m < 6 - EPS) return fail('Side and rear setbacks must be >= 6 m (4).');
  if (i.openSpaceFractionOfPlot === undefined || i.plantedFractionOfOpenSpace === undefined) return need('Open space and planted fractions (5).');
  if (i.openSpaceFractionOfPlot < 0.3 - EPS) return fail('Open space must be >= 30% of the plot (5).');
  if (i.plantedFractionOfOpenSpace < 0.5 - EPS) return fail('Planted area must be >= 50% of the open space (5).');
  if (i.distanceToTempleSchoolHospitalMonument_m === undefined) return need('Distance to religious sites, monuments, schools and hospitals (6).');
  if (i.distanceToTempleSchoolHospitalMonument_m < 500 - EPS) return fail('Must be >= 500 m from religious sites, monuments, schools and hospitals (6).');
  return { ...base, status: 'PASS', note: 'Also needs EIA if required, a traffic plan if >= 100 parking spaces, and kerb-cut approval (7)-(10).' };
}

// ---------------------------------------------------------------------------
// 5c. Road width: which source to trust (research section 13)
// ---------------------------------------------------------------------------

export interface RoadWidthEvidence {
  /** Surveyed or district-certified right-of-way (best evidence). */
  surveyed_m?: number;
  /** BMA road register ROAD_WIDTH (ความกว้างเขตถนน). */
  bmaRegister_m?: number;
  /** BMA road register SURFACE_WIDTH (ความกว้างผิวจราจร). */
  bmaSurface_m?: number;
  /** Planned ROW from the 2013 plan's road annex (แบบ ก 12 / ข 16 / ค 20 / ง 30 / จ 40 / ฉ 50 / ช 60 m). */
  planAnnex_m?: number;
}

export interface ResolvedRoadWidth {
  /** Width used for yes/no gates (G-1, G-2, G-3, G-4): existing ROW only. */
  rowForGates_m: number | null;
  /** Width used for setbacks and the height plane: planned ROW where wider (PLAN ข้อ 36 last para, I-10). */
  rowForSetbacks_m: number | null;
  /** How far the road edge moves into the plot if the planned widening is symmetric (I-23). */
  wideningShiftIntoPlot_m: number;
  source: 'surveyed' | 'bma-register' | 'none';
  warnings: string[];
}

export const LEGAL_ROW_THRESHOLDS_M = [6, 10, 12, 16, 18, 20, 30] as const;
/** I-24 (updated 2026-12-08): register widths within 2 m of a legal threshold are "too close to call".
 *  The "not sure" answer also re-runs the evaluation at W - NEAR_THRESHOLD_M. */
export const NEAR_THRESHOLD_M = 2.0;

/** Deterministic precedence: surveyed > BMA register > nothing. Never gate on an estimate. */
export function resolveRoadWidth(e: RoadWidthEvidence): ResolvedRoadWidth {
  const warnings: string[] = [];
  let existing: number | null = null;
  let source: ResolvedRoadWidth['source'] = 'none';
  if (e.surveyed_m !== undefined && e.surveyed_m > 0) {
    existing = e.surveyed_m;
    source = 'surveyed';
  } else if (e.bmaRegister_m !== undefined && e.bmaRegister_m > 0) {
    existing = e.bmaRegister_m;
    source = 'bma-register';
    if (e.bmaSurface_m !== undefined && Math.abs(e.bmaSurface_m - e.bmaRegister_m) < EPS) {
      warnings.push('BMA register gives ROW = paved width: likely a pavement measurement, not the legal ROW. Confirm with the district office (สำนักงานเขต).');
    }
    for (const t of LEGAL_ROW_THRESHOLDS_M) {
      if (Math.abs(existing - t) <= NEAR_THRESHOLD_M + EPS) {
        warnings.push(`Within ${NEAR_THRESHOLD_M} m of the ${t} m legal threshold: a survey could flip the result.`);
      }
    }
  } else {
    warnings.push('No recorded width. Enter a surveyed ROW; estimates are not used for legal gates (MAE 3.7 m in our test).');
  }
  let forSetbacks = existing;
  let shift = 0;
  if (e.planAnnex_m !== undefined && existing !== null && e.planAnnex_m > existing + EPS) {
    forSetbacks = e.planAnnex_m;
    shift = (e.planAnnex_m - existing) / 2;
    warnings.push(`Planned widening to ${e.planAnnex_m} m: setbacks measured from the planned edge, about ${shift.toFixed(2)} m inside the current boundary.`);
  }
  return { rowForGates_m: existing, rowForSetbacks_m: forSetbacks, wideningShiftIntoPlot_m: shift, source, warnings };
}

// ---------------------------------------------------------------------------
// 5d. Irregular plots: corner chamfer (research section 15)
// ---------------------------------------------------------------------------

/**
 * MR55 ข้อ 5 / BKK ข้อ 51: at a plot corner between two public roads (MR55: roads >= 3 m; BKK: 3-8 m) with an
 * interior angle < 135°, the fence must be cut back by a 4 m chamfer at equal angles to both roads. BKK also bars
 * any part of a building from the cut-off triangle. Returns the two leg lengths along the plot edges.
 */
export function cornerChamfer(interiorAngleDeg: number, roadWidthA_m: number, roadWidthB_m: number): { required: boolean; buildingExcluded: boolean; leg_m: number; area_m2: number } {
  const bothPublicWide = roadWidthA_m >= 3 - EPS && roadWidthB_m >= 3 - EPS;
  if (!bothPublicWide || interiorAngleDeg >= 135 - EPS) return { required: false, buildingExcluded: false, leg_m: 0, area_m2: 0 };
  const theta = (interiorAngleDeg * Math.PI) / 180;
  const leg = 4 / (2 * Math.sin(theta / 2)); // isosceles triangle with 4 m base
  const area = 0.5 * leg * leg * Math.sin(theta);
  const buildingExcluded = roadWidthA_m <= 8 + EPS && roadWidthB_m <= 8 + EPS; // BKK ข้อ 51 range
  return { required: true, buildingExcluded, leg_m: leg, area_m2: area };
}

/** A-9. Commercial / office / hotel limits inside ย.10 (PLAN ข้อ 17 (8)-(10)), for a mixed-use podium. */
export function ruleY10OtherUses(i: { commerce_m2: number; office_m2: number; hotelRooms: number; frontRoadROW_m: number; within500mOfStation: boolean }): RuleResult[] {
  const st = i.within500mOfStation;
  const out: RuleResult[] = [];
  // (9) commerce
  let c: Status = 'PASS';
  let cNote = '';
  if (i.commerce_m2 > 10_000 + EPS) {
    if (!(geq(i.frontRoadROW_m, 16) || st)) { c = 'FAIL'; cNote = '> 10,000 m² needs ROW >= 16 m or a station.'; }
  } else if (i.commerce_m2 > 5_000 + EPS) {
    if (!(geq(i.frontRoadROW_m, 12) || st)) { c = 'FAIL'; cNote = '5,000-10,000 m² needs ROW >= 12 m or a station.'; }
  }
  out.push({ id: 'A-9a', title: 'Commercial floor area in ย.10', source: 'PLAN ข้อ 17 (9)', status: c, value: i.commerce_m2, unit: 'm²', note: cNote || undefined });
  // (10) office
  let o: Status = 'PASS';
  if (i.office_m2 > 10_000 + EPS && !(geq(i.frontRoadROW_m, 12) || st)) o = 'FAIL';
  out.push({ id: 'A-9b', title: 'Office floor area in ย.10', source: 'PLAN ข้อ 17 (10)', status: o, value: i.office_m2, unit: 'm²' });
  // (8) hotel
  let h: Status = 'PASS';
  if (i.hotelRooms > 80 && !(geq(i.frontRoadROW_m, 12) || st)) h = 'FAIL';
  out.push({ id: 'A-9c', title: 'Hotel rooms in ย.10', source: 'PLAN ข้อ 17 (8)', status: h, value: i.hotelRooms, unit: 'rooms' });
  return out;
}

/** A-10. 6 m clear fire lane around a high-rise / extra-large building (MR33 ข้อ 3). */
export function ruleFireLane(cls: BuildingClass, minLaneWidth_m: number, encirclesBuilding: boolean): RuleResult {
  const base = { id: 'A-10', title: 'Fire lane >= 6 m wide around the building', source: 'MR33 ข้อ 3' };
  if (!cls.isHighRise && !cls.isExtraLarge) return { ...base, status: 'N/A' };
  const ok = geq(minLaneWidth_m, 6) && encirclesBuilding;
  return { ...base, status: ok ? 'PASS' : 'FAIL', value: minLaneWidth_m, limit: 6, unit: 'm' };
}

/** A-11. Front open space or road-facing frontage (BKK ข้อ 52(6) and ข้อ 53). */
export function ruleFrontSpace(i: {
  storeysAboveGround: number;
  topHeight_m: number;
  buildingPerimeter_m: number;
  /** Length of the building line facing a public road and <= 20 m from it (ข้อ 53). */
  roadFacingLengthWithin20m_m: number;
  /** If not on a public road: width and continuous length of the front open space, and internal road width. */
  frontSpaceWidth_m?: number;
  frontSpaceContinuousLength_m?: number;
  internalRoadWidth_m?: number;
}): RuleResult {
  const base = { id: 'A-11', title: 'Road frontage or front open space', source: 'BKK ข้อ 52(6), ข้อ 53' };
  if (i.storeysAboveGround <= 2 && i.topHeight_m <= 8 + EPS) return { ...base, status: 'N/A' };
  if (i.roadFacingLengthWithin20m_m > i.buildingPerimeter_m / 8 + EPS) {
    return { ...base, status: 'PASS', value: i.roadFacingLengthWithin20m_m, limit: i.buildingPerimeter_m / 8, unit: 'm', note: 'Treated as a building on a public road (ข้อ 53).' };
  }
  const reqWidth = i.storeysAboveGround > 3 ? 12 : 6;
  if (i.frontSpaceWidth_m === undefined || i.frontSpaceContinuousLength_m === undefined || i.internalRoadWidth_m === undefined) {
    return { ...base, status: 'NEEDS_INPUT', note: `Not on a public road: needs a front open space >= ${reqWidth} m wide.` };
  }
  const ok =
    geq(i.frontSpaceWidth_m, reqWidth) &&
    geq(i.frontSpaceContinuousLength_m, i.buildingPerimeter_m / 6) &&
    geq(i.internalRoadWidth_m, 6);
  return { ...base, status: ok ? 'PASS' : 'FAIL', value: i.frontSpaceWidth_m, limit: reqWidth, unit: 'm' };
}

// ---------------------------------------------------------------------------
// 6. Capacity summary: the most floor area the site can take, and why
// ---------------------------------------------------------------------------

export interface CapacityInput {
  zone: ZoneCode;
  plotArea_m2: number;
  bonusFraction: number;
  regime: 'low-rise' | 'high-rise'; // low-rise = < 23 m and < 10,000 m²
  /** Widest qualifying frontage road (MR33 ข้อ 2), used for the 30,000 m² split. */
  frontRoadROW_m: number;
  groundCoverage_m2: number; // covered footprint at ground level
  /** Sum of the allowed floor plates of the envelope in this regime. */
  envelopeCapacity_m2: number;
}

export function capacitySummary(i: CapacityInput): { maxGFA_m2: number; binding: string; candidates: Record<string, number> } {
  const spec = ZONES[i.zone];
  const cand: Record<string, number> = {};
  if (spec.far !== null) cand['plan FAR (A-1)'] = spec.far * (1 + Math.min(Math.max(i.bonusFraction, 0), 0.2)) * i.plotArea_m2;
  if (spec.osr !== null && spec.osr > 0) cand['plan OSR (A-3)'] = (i.plotArea_m2 - i.groundCoverage_m2) / spec.osr;
  cand['envelope'] = i.envelopeCapacity_m2;
  if (i.regime === 'high-rise') {
    cand['FAR 10 (A-2)'] = 10 * i.plotArea_m2;
    if (i.frontRoadROW_m < 18 - EPS) cand['ROW < 18 m caps at 30,000 (G-3)'] = T.HR_ROAD_SPLIT_M2;
  } else {
    cand['stay below 10,000 m² (not extra-large)'] = T.XL_AREA_M2; // exclusive bound
  }
  let binding = '';
  let maxGFA = Infinity;
  for (const k of Object.keys(cand)) {
    if (cand[k] < maxGFA) { maxGFA = cand[k]; binding = k; }
  }
  return { maxGFA_m2: maxGFA, binding, candidates: cand };
}

/** Land units Thai developers use: 1 rai = 4 ngan = 400 sq wah = 1,600 m². */
export function toRaiNganWah(area_m2: number): { rai: number; ngan: number; wah: number } {
  const wahTotal = area_m2 / 4;
  const rai = Math.floor(wahTotal / 400 + EPS);
  const ngan = Math.floor((wahTotal - rai * 400) / 100 + EPS);
  const wah = Math.round((wahTotal - rai * 400 - ngan * 100) * 100) / 100;
  return { rai, ngan, wah };
}
