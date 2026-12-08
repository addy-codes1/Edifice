/**
 * Runs every rubric rule over one design, grouped as in spec 6.7:
 * gates (can you build here) · shape (envelope) · totals (aggregates) · heads-up (flags).
 */
import type { XY } from '../types';
import type { Site } from '../site/site';
import type { Design } from '../designs/strategy';
import type { TypeInputs } from '../designs/types';
import { accessCorridorOK } from '../geometry/fit';
import { farEdge } from '../envelope/allowed';
import {
  classifyBuilding, farBonusFraction, rulesFor, ruleZonePermitsCondo, ruleHighRiseSiteFrontage, ruleBkkRetail2548Area3,
  ruleY10OtherUses, rulePlanFAR, ruleHighRiseFAR10, rulePlanOSR, rulePermeable, ruleBuildingControlOpenSpace, ruleMinUnitSize,
  ruleEIAByUse, ruleFireLane, ruleFrontSpace, isResidentialUse, type RuleResult, type BuildingFacts,
} from '../rules/rubric';
import { ruleText } from '../rules/ruleText';

export interface CheckGroups { gates: RuleResult[]; shape: RuleResult[]; totals: RuleResult[]; headsUp: RuleResult[] }

const r = (id: string, status: RuleResult['status'], extra: Partial<RuleResult> = {}): RuleResult => ({
  id, title: ruleText[id]?.plainEn ?? id, source: ruleText[id]?.clause ?? '', status, ...extra,
});

export function designFacts(d: Design): BuildingFacts {
  const all = [...d.storeys, ...d.basement];
  return {
    roofDeckHeightAboveGround_m: d.totals.roofDeckM, topHeightAboveRoad_m: d.totals.topM,
    storeysAboveGround: d.storeys.length, totalFloorArea_m2: d.totals.grossM2,
    maxSingleFloorArea_m2: all.reduce((m, s) => Math.max(m, s.grossM2), 0),
  };
}

function frontageEdges(site: Site): [XY, XY][] {
  const ring = site.plot[0];
  const out: [XY, XY][] = [];
  for (const rr of site.roads) if (rr.isPublic) for (const run of rr.allRuns) for (const e of run.edgeIdx) out.push([ring[e], ring[(e + 1) % ring.length]]);
  return out;
}

export function checkDesign(d: Design, site: Site, t: TypeInputs, attest: Record<string, boolean>): CheckGroups {
  const gates: RuleResult[] = [];
  const shape: RuleResult[] = [];
  const totals: RuleResult[] = [];
  const headsUp: RuleResult[] = [];
  if (site.issues.length > 0) return { gates, shape, totals, headsUp };
  const facts = designFacts(d);
  const cls = classifyBuilding(facts);
  const pub = site.roads.filter((x) => x.isPublic && x.width.rowForGates_m !== null);
  const frontRow = pub.reduce((m, x) => Math.max(m, x.width.rowForGates_m as number), 0);
  const res = isResidentialUse(t.use);
  const tr = rulesFor(t.use);

  // ---- gates
  if (res) gates.push(ruleZonePermitsCondo({ zone: 'Y10', condoFloorArea_m2: d.totals.grossM2, frontRoadROW_m: frontRow, within500mOfStation: false }));
  const footprint = d.storeys.length ? d.storeys[0].plate : [];
  const strip = footprint.length && accessCorridorOK(site.plot, frontageEdges(site), footprint, 12) ? 12 : 0;
  const g3 = ruleHighRiseSiteFrontage(
    cls, d.totals.grossM2,
    pub.map((x) => ({ roadROW_m: x.width.rowForGates_m as number, roadIsPublic: true, length_m: x.run.lengthM, ...(attest.roadContinues ? { roadContinuesToPublicROW_m: x.width.rowForGates_m as number } : {}) })),
    strip,
  );
  if (g3.status === 'NEEDS_INPUT') {
    gates.push({ ...g3, status: 'PASS', note: 'Frontage and width pass; confirm the road continues to another public road at least as wide.' });
    headsUp.push(r('G-3-ROAD', 'NEEDS_INPUT', { note: g3.note }));
  } else gates.push(g3);
  if (t.supermarketM2 > 0) {
    gates.push(ruleBkkRetail2548Area3({
      dailyGoodsRetailUsable_m2: t.supermarketM2, frontRoadROW_m: frontRow,
      connectsToEqualOrWiderPublicRoad: attest.retail1, drivewayDistanceToMajorJunction_m: attest.retail2 ? 200 : undefined,
      frontSetback_m: attest.retail3 ? 50 : undefined, sideRearSetback_m: attest.retail4 ? 6 : undefined,
      openSpaceFractionOfPlot: attest.retail5 ? 0.3 : undefined, plantedFractionOfOpenSpace: attest.retail5 ? 0.5 : undefined,
      distanceToTempleSchoolHospitalMonument_m: attest.retail6 ? 500 : undefined,
    }));
  }
  const y10 = ruleY10OtherUses({
    commerce_m2: t.shopsM2 + t.supermarketM2,
    office_m2: t.use === 'office' ? d.totals.grossM2 : 0,
    hotelRooms: t.use === 'hotel' ? d.totals.units : 0, frontRoadROW_m: frontRow, within500mOfStation: false,
  });
  for (const x of y10) if (x.value !== undefined && x.value > 0) gates.push(x);

  // ---- shape
  const env = d.envelope;
  const sum = (c: 'E-1' | 'E-2' | 'E-3' | 'CHAMFER' | 'E-4' | 'SLIVER'): number => env.reduce((a, e) => a + e.removedM2[c], 0);
  const over = d.storeys.filter((s) => s.status === 'over');
  shape.push(r('E-1', 'PASS', { value: sum('E-1'), unit: 'm² removed' }));
  shape.push(r('E-2', 'PASS', { value: sum('E-2'), unit: 'm² removed' }));
  if (sum('E-3') > 0) shape.push(r('E-3', 'PASS', { value: sum('E-3'), unit: 'm² removed' }));
  if (sum('CHAMFER') > 0) shape.push(r('CHAMFER', 'PASS', { value: sum('CHAMFER'), unit: 'm² removed' }));
  const fe = farEdge(site);
  shape.push(fe ? r('E-4', 'PASS', { value: sum('E-4'), unit: 'm² removed' }) : r('E-4', 'NEEDS_INPUT', { note: site.governingNote }));
  if (cls.isHighRise || cls.isExtraLarge) {
    const ringOk = d.regime === 'high-rise';
    shape.push({ ...ruleFireLane(cls, ringOk ? 6 : 0, ringOk), id: 'E-5' });
    headsUp.push(r('E-7', 'NEEDS_INPUT', { note: 'Confirm the fire-truck pad and ambulance bay in the detailed design.' }));
  }
  if (d.storeys.length > 0) {
    const ring = d.storeys[0].plate[0]?.[0] ?? [];
    let perim = 0;
    for (let i = 0; i < ring.length; i++) perim += Math.hypot(ring[(i + 1) % ring.length][0] - ring[i][0], ring[(i + 1) % ring.length][1] - ring[i][1]);
    // road-facing length within 20 m: footprint edges whose midpoint lies within 20 m of a frontage edge
    const fronts = frontageEdges(site);
    let facing = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const m: XY = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const near = fronts.some(([p, q]) => {
        const dx = q[0] - p[0], dy = q[1] - p[1], l2 = dx * dx + dy * dy || 1;
        const tt = Math.max(0, Math.min(1, ((m[0] - p[0]) * dx + (m[1] - p[1]) * dy) / l2));
        return Math.hypot(m[0] - p[0] - tt * dx, m[1] - p[1] - tt * dy) <= 20;
      });
      if (near) facing += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    shape.push({ ...ruleFrontSpace({ storeysAboveGround: d.storeys.length, topHeight_m: d.totals.topM, buildingPerimeter_m: perim, roadFacingLengthWithin20m_m: facing }), id: 'E-6' });
  }

  // ---- totals
  const bonus = farBonusFraction({
    zone: 'Y10', plotArea_m2: site.areaForFarM2, rainwaterStorage_m3: t.bonuses.rainwaterM3, greenLevel: t.bonuses.greenLevel,
    affordableHousingArea_m2: t.bonuses.affordableM2, isPublicBuilding: tr.publicBuilding, publicOpenSpace_m2: t.bonuses.publicOpenSpaceM2,
  }).fraction;
  const a1 = rulePlanFAR('Y10', site.areaForFarM2, d.totals.grossM2, bonus);
  totals.push(a1);
  totals.push(ruleHighRiseFAR10(cls, site.areaForFarM2, d.totals.grossM2));
  const open = d.totals.openSpaceM2;
  totals.push(rulePlanOSR('Y10', open, d.totals.grossM2));
  totals.push(rulePermeable(open, Math.max(0, open - d.totals.fireLaneM2), d.totals.fireLaneM2, t.fireLanePermeable));
  totals.push(...ruleBuildingControlOpenSpace(site.areaM2, open, facts.maxSingleFloorArea_m2, tr.openSpaceResidential));
  if (t.use === 'condo') totals.push(ruleMinUnitSize(d.totals.units > 0 ? [t.unitSizeM2] : []));
  // A-7: the generator computed the requirement with requiredParking (rubric); compare here
  totals.push({
    id: 'A-7', title: 'Parking spaces provided >= required', source: 'BKK ข้อ 83-85; MR7 ข้อ 2-3', unit: 'spaces',
    status: d.totals.parkingSpaces >= d.totals.parkingRequired ? 'PASS' : 'FAIL', value: d.totals.parkingSpaces, limit: d.totals.parkingRequired,
  });
  if (over.length > 0) {
    const rule = over[0].overRule ?? 'A-1';
    const target = totals.find((x) => x.id === rule) ?? gates.find((x) => x.id === rule);
    if (target) { target.status = 'FAIL'; target.note = `Floors ${over[0].storey.index}–${over[over.length - 1].storey.index} are over this limit.`; }
    else if (rule === 'G-3') gates.push(r('G-3', 'FAIL', { note: `Floors ${over[0].storey.index}–${over[over.length - 1].storey.index} reach 23 m; a high-rise needs a 10 m road.` }));
  }

  // ---- heads-up
  headsUp.push(ruleEIAByUse({
    use: t.use, units: d.totals.units, hotelRooms: t.use === 'hotel' ? d.totals.units : undefined,
    usableFloorArea_m2: d.totals.grossM2 - d.totals.parkingSpaces * t.m2PerSpace, cls, dailyGoodsRetail_m2: t.supermarketM2,
  }));
  for (const rr of site.roads) {
    for (const w of rr.width.warnings) {
      const id = w.includes('paved') ? 'PAVED' : w.includes('Planned widening') ? 'WIDENING' : 'SURVEY';
      headsUp.push(r(id, id === 'WIDENING' ? 'FLAG' : 'FLAG', { note: `${rr.road.name}: ${w}` }));
    }
    if (rr.answer.kind === 'unsure') headsUp.push(r('SURVEY', 'FLAG', { note: `${rr.road.name}: results shown at the recorded width and 2 m narrower.` }));
  }
  return { gates, shape, totals, headsUp };
}

