// Run: node --test research/rubric/rubric.test.ts   (Node >= 23.6 strips types natively)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ZONES, classifyBuilding, ruleZonePermitsCondo, ruleRoadExceptionAccess, ruleHighRiseSiteFrontage,
  roadSetbackFromBoundary_m, boundaryClearance_m, minDistanceFromNearRoadEdge_m, maxHeightAtPoint_m,
  governingRoadForHeight, farBonusFraction, rulePlanFAR, ruleHighRiseFAR10, rulePlanOSR, rulePermeable,
  ruleBuildingControlOpenSpace, ruleMinUnitSize, requiredParking, maxResidentialWithParking, ruleEIA,
  ruleY10OtherUses, ruleFrontSpace, capacitySummary, toRaiNganWah, waterSetback_m,
  hotelParkingByRooms, ruleEIAByUse, isPublicBuildingUse, ruleBkkRetail2548Area3, resolveRoadWidth, cornerChamfer,
} from './rubric.ts';
import type { BuildingFacts } from './rubric.ts';

const close = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

// A mid-size condo used by several tests.
const lowRise: BuildingFacts = {
  roofDeckHeightAboveGround_m: 22.8, topHeightAboveRoad_m: 24.0, storeysAboveGround: 8,
  totalFloorArea_m2: 8_960, maxSingleFloorArea_m2: 1_120,
};

test('zone table matches the gazette (spot checks)', () => {
  assert.equal(ZONES.Y10.far, 8); close(ZONES.Y10.osr!, 0.04);
  assert.equal(ZONES.P3.far, 7); close(ZONES.P3.osr!, 0.045);
  assert.equal(ZONES.P5.far, 10); close(ZONES.P5.osr!, 0.03);
  assert.equal(ZONES.Y1.far, 1); close(ZONES.Y1.osr!, 0.40);
});

test('classification thresholds', () => {
  const c = classifyBuilding(lowRise);
  assert.deepEqual(c, { isHighRise: false, isExtraLarge: false, isLarge: true });
  assert.equal(classifyBuilding({ ...lowRise, roofDeckHeightAboveGround_m: 23.0 }).isHighRise, true);
  assert.equal(classifyBuilding({ ...lowRise, totalFloorArea_m2: 10_000 }).isExtraLarge, true);
  assert.equal(classifyBuilding({ ...lowRise, totalFloorArea_m2: 9_999.99 }).isExtraLarge, false);
  // 15 m and 1,500 m² is large; 14.9 m and 1,500 m² is not.
  assert.equal(classifyBuilding({ ...lowRise, roofDeckHeightAboveGround_m: 15, totalFloorArea_m2: 1_500, maxSingleFloorArea_m2: 500 }).isLarge, true);
  assert.equal(classifyBuilding({ ...lowRise, roofDeckHeightAboveGround_m: 14.9, totalFloorArea_m2: 1_500, maxSingleFloorArea_m2: 500 }).isLarge, false);
});

test('TV-6 road building-line setback table (E-1)', () => {
  const cls = classifyBuilding(lowRise);
  const s = (w: number) => roadSetbackFromBoundary_m(w, lowRise, cls);
  close(s(4), 4.0); // 6 m from centre - 2
  close(s(6), 3.0);
  close(s(8), 2.0);
  close(s(10), 1.0); // 1/10 of ROW
  close(s(15), 1.5);
  close(s(20), 2.0);
  close(s(24), 2.0);
  const hr = classifyBuilding({ ...lowRise, roofDeckHeightAboveGround_m: 50 });
  close(roadSetbackFromBoundary_m(12, lowRise, hr), 6.0); // MR33 ข้อ4 dominates
});

test('boundary clearances (E-2)', () => {
  const cls = classifyBuilding(lowRise);
  // 24 m tall low-rise, windows, ground storey: MR55 ข้อ50 (building > 9 m) gives 3 m.
  close(boundaryClearance_m({ cls, buildingTopHeight_m: 24, floorTop_m: 3, storeyIndex: 1, wallHasOpenings: true }), 3);
  // Blank wall on a 24 m building: BKK ข้อ55 gives 2 m.
  close(boundaryClearance_m({ cls, buildingTopHeight_m: 24, floorTop_m: 3, storeyIndex: 1, wallHasOpenings: false }), 2);
  // Small 8 m building with windows on storey 2: 2 m.
  close(boundaryClearance_m({ cls, buildingTopHeight_m: 8, floorTop_m: 6, storeyIndex: 2, wallHasOpenings: true }), 2);
  const hr = classifyBuilding({ ...lowRise, roofDeckHeightAboveGround_m: 40 });
  close(boundaryClearance_m({ cls: hr, buildingTopHeight_m: 41, floorTop_m: 3, storeyIndex: -1, wallHasOpenings: false, isBelowGround: true }), 6);
});

test('height-vs-road plane (E-4)', () => {
  close(maxHeightAtPoint_m(18), 36);
  close(minDistanceFromNearRoadEdge_m(24, 8), 4.0);
  close(minDistanceFromNearRoadEdge_m(36, 12), 6.0);
  close(minDistanceFromNearRoadEdge_m(10, 12), 0);
});

test('TV-8 governing road: corner plot uses the wider road only if length along the narrow road <= 60 m', () => {
  const roads = [
    { id: 'soi', rowWidth_m: 8, distanceToBuilding_m: 3, isPublic: true },
    { id: 'main', rowWidth_m: 30, distanceToBuilding_m: 6, isPublic: true },
  ];
  assert.equal(governingRoadForHeight({ roads, configuration: 'corner', buildingLengthAlongNarrower_m: 50 }).road!.id, 'main');
  assert.equal(governingRoadForHeight({ roads, configuration: 'corner', buildingLengthAlongNarrower_m: 61 }).road!.id, 'soi');
  assert.equal(governingRoadForHeight({ roads, configuration: 'single' }).road!.id, 'soi');
  const wide = [...roads, { id: 'vibhavadi', rowWidth_m: 80, distanceToBuilding_m: 90, isPublic: true, accessWidthToRoad_m: 12 }];
  assert.equal(governingRoadForHeight({ roads: wide, configuration: 'single' }).road!.id, 'vibhavadi');
});

test('TV-1 soi 8 m, 40×40 plot in ย.10: low-rise regime, coverage binds, FAR 5.6 of 8', () => {
  const A = 1_600;
  const W = 8;
  // Gate: high-rise needs ROW >= 10 m.
  const hrCls = classifyBuilding({ ...lowRise, roofDeckHeightAboveGround_m: 40, totalFloorArea_m2: 12_800 });
  assert.equal(ruleHighRiseSiteFrontage(hrCls, 12_800, [{ roadROW_m: W, roadIsPublic: true, length_m: 40, roadContinuesToPublicROW_m: 10 }], 12).status, 'FAIL');
  // Low-rise envelope.
  const cls = classifyBuilding(lowRise);
  const front = Math.max(roadSetbackFromBoundary_m(W, lowRise, cls), minDistanceFromNearRoadEdge_m(lowRise.topHeightAboveRoad_m, W));
  close(front, 4.0); // sky plane (4.0) beats the building line (2.0)
  const side = boundaryClearance_m({ cls, buildingTopHeight_m: 24, floorTop_m: 22.8, storeyIndex: 8, wallHasOpenings: true });
  close(side, 3);
  const plate = (40 - 2 * side) * (40 - front - side);
  close(plate, 34 * 33); // 1,122 m²
  const coverageCap = A - 0.3 * A; // A-5a
  close(coverageCap, 1_120);
  const footprint = Math.min(plate, coverageCap);
  close(footprint, 1_120);
  const gfa = 8 * footprint;
  close(gfa, 8_960);
  close(gfa / A, 5.6);
  assert.equal(rulePlanFAR('Y10', A, gfa, 0).status, 'PASS');
  const open = A - footprint;
  assert.equal(rulePlanOSR('Y10', open, gfa).status, 'PASS'); // 480 / 8,960 = 5.36% >= 4%
  for (const r of ruleBuildingControlOpenSpace(A, open, footprint)) assert.equal(r.status, 'PASS');
  const cap = capacitySummary({ zone: 'Y10', plotArea_m2: A, bonusFraction: 0, regime: 'low-rise', frontRoadROW_m: W, groundCoverage_m2: footprint, envelopeCapacity_m2: gfa });
  assert.equal(cap.binding, 'envelope');
  // Parking (I-4, I-13): 30 m² gross per space, all units < 60 m².
  const split = maxResidentialWithParking(gfa, 30);
  close(split.residential_m2, 7_160);
  assert.equal(split.spaces, 60);
  assert.equal(requiredParking({ unitAreas_m2: [], nonParkingFloorArea_m2: split.residential_m2, isLarge: true }), 60);
  assert.equal(ruleEIA(140, split.residential_m2).status, 'FLAG');
});

test('TV-2 same plot on a 12 m road: high-rise wedding cake reaches FAR 8 in 18 storeys', () => {
  const A = 1_600;
  const W = 12;
  const far = ZONES.Y10.far! * A; // 12,800
  const hrCls = classifyBuilding({ roofDeckHeightAboveGround_m: 57.6, topHeightAboveRoad_m: 58.8, storeysAboveGround: 18, totalFloorArea_m2: far, maxSingleFloorArea_m2: 784 });
  assert.equal(hrCls.isHighRise, true);
  assert.equal(ruleHighRiseSiteFrontage(hrCls, far, [{ roadROW_m: W, roadIsPublic: true, length_m: 40, roadContinuesToPublicROW_m: 10 }], 12).status, 'PASS');
  const ring = 6; // MR33 ข้อ4 on every side
  const width = 40 - 2 * ring; // 28
  const fh = 3.2;
  const parapet = 1.2;
  let total = 0;
  let storeys = 0;
  const plates: number[] = [];
  while (total < far - 1e-9) {
    storeys += 1;
    const top = storeys * fh + parapet;
    const front = Math.max(ring, minDistanceFromNearRoadEdge_m(top, W));
    const depth = 40 - front - ring;
    const plate = Math.min(width * depth, far - total);
    plates.push(plate);
    total += plate;
  }
  assert.equal(storeys, 18);
  close(plates[9], 784); // storey 10 still full
  close(plates[10], 778.4); // storey 11 starts stepping
  close(plates.slice(0, 17).reduce((a, b) => a + b, 0), 12_348, 1e-6);
  close(plates[17], 452, 1e-6);
  // Open space: everything outside the 28 × 28 base = 816 m², all of it the 6 m fire ring.
  const open = A - 784;
  assert.equal(rulePlanOSR('Y10', open, far).status, 'PASS');
  // With the fire lane not counted as permeable (I-15 default), A-4 fails: the tower must shrink.
  assert.equal(rulePermeable(open, 0, open, false).status, 'FAIL');
  assert.equal(rulePermeable(open, 0, open, true).status, 'PASS');
});

test('TV-3 30,000 m² split: a 16 m road caps a bonus-boosted 2-rai ย.10 project', () => {
  const A = 3_200;
  const bonus = 0.2; // FAR 8 → 9.6 → 30,720 m²
  const capOn16 = capacitySummary({ zone: 'Y10', plotArea_m2: A, bonusFraction: bonus, regime: 'high-rise', frontRoadROW_m: 16, groundCoverage_m2: 1_000, envelopeCapacity_m2: 1e9 });
  close(capOn16.maxGFA_m2, 30_000);
  const capOn20 = capacitySummary({ zone: 'Y10', plotArea_m2: A, bonusFraction: bonus, regime: 'high-rise', frontRoadROW_m: 20, groundCoverage_m2: 1_000, envelopeCapacity_m2: 1e9 });
  close(capOn20.maxGFA_m2, 30_720);
  const cls = classifyBuilding({ roofDeckHeightAboveGround_m: 80, topHeightAboveRoad_m: 81, storeysAboveGround: 25, totalFloorArea_m2: 30_720, maxSingleFloorArea_m2: 1_300 });
  assert.equal(ruleHighRiseSiteFrontage(cls, 30_720, [{ roadROW_m: 16, roadIsPublic: true, length_m: 40, roadContinuesToPublicROW_m: 30 }], 12).status, 'FAIL');
});

test('TV-4 FAR bonus arithmetic (PLAN ข้อ 52-57)', () => {
  const b = farBonusFraction({ zone: 'Y10', plotArea_m2: 1_600, rainwaterStorage_m3: 48, greenLevel: 2 });
  close(b.parts.rainwater, 0.075); // 48 / (1,600/50 = 32) = 1.5 × 5%
  close(b.parts.green, 0.10);
  close(b.fraction, 0.175);
  close(rulePlanFAR('Y10', 1_600, 15_040, b.fraction).limit!, 15_040); // FAR 9.4
  const capped = farBonusFraction({ zone: 'Y10', plotArea_m2: 1_600, rainwaterStorage_m3: 200, greenLevel: 4 });
  close(capped.fraction, 0.2);
  // Below 1 m³ per 50 m² gives nothing.
  close(farBonusFraction({ zone: 'Y10', plotArea_m2: 1_600, rainwaterStorage_m3: 31 }).fraction, 0);
  // Public-space and public-parking bonuses do not apply to a pure condo (I-11).
  close(farBonusFraction({ zone: 'Y10', plotArea_m2: 1_600, publicOpenSpace_m2: 500, isPublicBuilding: false }).fraction, 0);
  // พ.5: bonus lifts plan FAR to 12, but MR33 caps a high-rise at 10.
  const hr = classifyBuilding({ roofDeckHeightAboveGround_m: 100, topHeightAboveRoad_m: 101, storeysAboveGround: 30, totalFloorArea_m2: 19_200, maxSingleFloorArea_m2: 900 });
  assert.equal(rulePlanFAR('P5', 1_600, 19_200, 0.2).status, 'PASS');
  assert.equal(ruleHighRiseFAR10(hr, 1_600, 19_200).status, 'FAIL');
});

test('TV-5 parking: 40 units >= 60 m² vs 1 per 120 m²', () => {
  const units = [...Array(60).fill(35), ...Array(40).fill(65)];
  assert.equal(requiredParking({ unitAreas_m2: units, nonParkingFloorArea_m2: 9_000, isLarge: true }), 75);
  assert.equal(requiredParking({ unitAreas_m2: units, nonParkingFloorArea_m2: 9_000, isLarge: false }), 40);
  assert.equal(ruleMinUnitSize([19.5, 35]).status, 'FAIL');
  assert.equal(ruleMinUnitSize([20, 35]).status, 'PASS');
});

test('TV-7 zone gate for condos in พ.3, ย.7 and ย.10', () => {
  assert.equal(ruleZonePermitsCondo({ zone: 'P3', condoFloorArea_m2: 8_000, frontRoadROW_m: 12, within500mOfStation: false }).status, 'FAIL');
  assert.equal(ruleZonePermitsCondo({ zone: 'P3', condoFloorArea_m2: 8_000, frontRoadROW_m: 16, within500mOfStation: false }).status, 'PASS');
  assert.equal(ruleZonePermitsCondo({ zone: 'P3', condoFloorArea_m2: 12_000, frontRoadROW_m: 16, within500mOfStation: true }).status, 'PASS');
  assert.equal(ruleZonePermitsCondo({ zone: 'P3', condoFloorArea_m2: 12_000, frontRoadROW_m: 16, within500mOfStation: false }).status, 'FAIL');
  assert.equal(ruleZonePermitsCondo({ zone: 'Y7', condoFloorArea_m2: 10_000, frontRoadROW_m: 8, within500mOfStation: false }).status, 'PASS');
  assert.equal(ruleZonePermitsCondo({ zone: 'Y7', condoFloorArea_m2: 10_001, frontRoadROW_m: 8, within500mOfStation: false }).status, 'FAIL');
  assert.equal(ruleZonePermitsCondo({ zone: 'Y10', condoFloorArea_m2: 50_000, frontRoadROW_m: 6, within500mOfStation: false }).status, 'PASS');
  assert.equal(ruleZonePermitsCondo({ zone: 'Y3', condoFloorArea_m2: 500, frontRoadROW_m: 6, within500mOfStation: false }).status, 'NEEDS_INPUT');
  // Relying on the 16 m road needs PLAN ข้อ 36(3): frontage >= 16 m, connections >= 16 / 12 m, depth <= 300 m.
  assert.equal(ruleRoadExceptionAccess({ requiredROW_m: 16, thatRoadROW_m: 16, frontageOnThatRoad_m: 15, farthestPlotPointFromROWEdge_m: 80, connectingROW_endA_m: 30, connectingROW_endB_m: 12 }).status, 'FAIL');
  assert.equal(ruleRoadExceptionAccess({ requiredROW_m: 16, thatRoadROW_m: 16, frontageOnThatRoad_m: 16, farthestPlotPointFromROWEdge_m: 80, connectingROW_endA_m: 30, connectingROW_endB_m: 12 }).status, 'PASS');
  assert.equal(ruleRoadExceptionAccess({ requiredROW_m: 16, thatRoadROW_m: 16, frontageOnThatRoad_m: 16, farthestPlotPointFromROWEdge_m: 80 }).status, 'NEEDS_INPUT');
});

test('EIA, ย.10 podium uses, front space, water setback, land units', () => {
  assert.equal(ruleEIA(79, 3_999).status, 'PASS');
  assert.equal(ruleEIA(80, 3_000).status, 'FLAG');
  assert.equal(ruleEIA(10, 4_000).status, 'FLAG');
  const uses = ruleY10OtherUses({ commerce_m2: 6_000, office_m2: 0, hotelRooms: 0, frontRoadROW_m: 8, within500mOfStation: false });
  assert.equal(uses[0].status, 'FAIL');
  assert.equal(ruleY10OtherUses({ commerce_m2: 6_000, office_m2: 0, hotelRooms: 0, frontRoadROW_m: 12, within500mOfStation: false })[0].status, 'PASS');
  // 28 × 28 tower 6 m from the road: 28 m face > 112/8 = 14 m.
  assert.equal(ruleFrontSpace({ storeysAboveGround: 18, topHeight_m: 58.8, buildingPerimeter_m: 112, roadFacingLengthWithin20m_m: 28 }).status, 'PASS');
  assert.equal(ruleFrontSpace({ storeysAboveGround: 18, topHeight_m: 58.8, buildingPerimeter_m: 112, roadFacingLengthWithin20m_m: 0 }).status, 'NEEDS_INPUT');
  close(waterSetback_m('canal', 8), 3);
  close(waterSetback_m('canal', 12), 6);
  assert.deepEqual(toRaiNganWah(1_600), { rai: 1, ngan: 0, wah: 0 });
  assert.deepEqual(toRaiNganWah(2_000), { rai: 1, ngan: 1, wah: 0 });
  assert.deepEqual(toRaiNganWah(1_234), { rai: 0, ngan: 3, wah: 8.5 });
});

test('TV-9 other building types: parking, open space, EIA, bonuses', () => {
  // Hotel parking by rooms (BKK ข้อ 84(2)).
  assert.equal(hotelParkingByRooms(30), 10);
  assert.equal(hotelParkingByRooms(80), 20); // 10 + ceil(50/5)
  assert.equal(hotelParkingByRooms(150), 29); // 24 + ceil(50/10)
  // MR7 lobby/commercial rule is larger here: 400/10 + 200/20 = 50.
  assert.equal(requiredParking({ unitAreas_m2: [], nonParkingFloorArea_m2: 0, isLarge: false, hotelRooms: 150, hotelLobby_m2: 400, hotelCommercial_m2: 200 }), 50);
  // Office: 1 per 60 m² of net office area beats 1 per 120 m² of floor area.
  assert.equal(requiredParking({ unitAreas_m2: [], nonParkingFloorArea_m2: 15_000, isLarge: true, office_m2: 12_000 }), 200);
  // Restaurant: 10 for the first 150 m² + 1 per 20 m².
  assert.equal(requiredParking({ unitAreas_m2: [], nonParkingFloorArea_m2: 0, isLarge: false, restaurantSeating_m2: 400 }), 23);
  // Non-residential open space is 10%, residential 30%.
  assert.equal(ruleBuildingControlOpenSpace(1_600, 200, 1_000, false)[0].status, 'PASS');
  assert.equal(ruleBuildingControlOpenSpace(1_600, 200, 1_000, true)[0].status, 'FAIL');
  // EIA.
  const hr = classifyBuilding({ roofDeckHeightAboveGround_m: 60, topHeightAboveRoad_m: 61, storeysAboveGround: 15, totalFloorArea_m2: 12_000, maxSingleFloorArea_m2: 900 });
  const lr = classifyBuilding(lowRise);
  assert.equal(ruleEIAByUse({ use: 'hotel', hotelRooms: 79, usableFloorArea_m2: 3_000, cls: lr }).status, 'PASS');
  assert.equal(ruleEIAByUse({ use: 'hotel', hotelRooms: 80, usableFloorArea_m2: 3_000, cls: lr }).status, 'FLAG');
  assert.equal(ruleEIAByUse({ use: 'office', usableFloorArea_m2: 12_000, cls: hr }).status, 'FLAG');
  assert.equal(ruleEIAByUse({ use: 'office', usableFloorArea_m2: 8_000, cls: lr }).status, 'PASS');
  assert.equal(ruleEIAByUse({ use: 'condo', units: 60, usableFloorArea_m2: 3_500, cls: hr, dailyGoodsRetail_m2: 500 }).status, 'FLAG');
  // Bonuses: a hotel is a public building, so ข้อ 53 applies; ข้อ 54 needs a listed park-and-ride station.
  assert.equal(isPublicBuildingUse('hotel'), true);
  assert.equal(isPublicBuildingUse('office'), false);
  close(farBonusFraction({ zone: 'Y10', plotArea_m2: 1_600, isPublicBuilding: true, publicOpenSpace_m2: 300 }).fraction, 0.1171875);
  close(farBonusFraction({ zone: 'Y10', plotArea_m2: 1_600, isPublicBuilding: true, extraPublicParkingSpaces: 50, within500mOfListedParkAndRideStation: false }).fraction, 0);
});

test('TV-10 BMA retail ordinance 2548, Area 3', () => {
  const ok = { frontRoadROW_m: 31, connectsToEqualOrWiderPublicRoad: true, drivewayDistanceToMajorJunction_m: 250, frontSetback_m: 55, sideRearSetback_m: 6, openSpaceFractionOfPlot: 0.35, plantedFractionOfOpenSpace: 0.6, distanceToTempleSchoolHospitalMonument_m: 600 };
  assert.equal(ruleBkkRetail2548Area3({ ...ok, dailyGoodsRetailUsable_m2: 250 }).status, 'N/A');
  assert.equal(ruleBkkRetail2548Area3({ ...ok, dailyGoodsRetailUsable_m2: 1_200 }).status, 'FAIL');
  assert.equal(ruleBkkRetail2548Area3({ ...ok, dailyGoodsRetailUsable_m2: 800, frontRoadROW_m: 24 }).status, 'FAIL'); // Thong Lo is 24 m
  assert.equal(ruleBkkRetail2548Area3({ ...ok, dailyGoodsRetailUsable_m2: 800 }).status, 'PASS');
  assert.equal(ruleBkkRetail2548Area3({ dailyGoodsRetailUsable_m2: 800, frontRoadROW_m: 31 }).status, 'NEEDS_INPUT');
});

test('TV-11 road width resolution with real BMA register values in ย.10-8', () => {
  // ซอยเอกมัย 4: register ROW 10.0 = surface 10.0 → usable but flagged twice.
  const ek4 = resolveRoadWidth({ bmaRegister_m: 10, bmaSurface_m: 10 });
  assert.equal(ek4.source, 'bma-register');
  assert.equal(ek4.rowForGates_m, 10);
  assert.equal(ek4.warnings.length, 2);
  // A survey overrides the register.
  assert.equal(resolveRoadWidth({ surveyed_m: 9.4, bmaRegister_m: 10 }).rowForGates_m, 9.4);
  // ซอยเอกมัย 12 (ซอยเจริญใจ) = plan road ข 49, planned 16 m: gates use 10 m, setbacks use 16 m, edge moves 3 m.
  const cj = resolveRoadWidth({ bmaRegister_m: 10, bmaSurface_m: 10, planAnnex_m: 16 });
  assert.equal(cj.rowForGates_m, 10);
  assert.equal(cj.rowForSetbacks_m, 16);
  close(cj.wideningShiftIntoPlot_m, 3);
  // ถนนสุขุมวิท 55 (ทองหล่อ): 24 m with separate footpaths → no warnings.
  assert.equal(resolveRoadWidth({ bmaRegister_m: 24, bmaSurface_m: 18 }).warnings.length, 0);
  // Unknown private soi → nothing to gate on.
  assert.equal(resolveRoadWidth({}).rowForGates_m, null);
});

test('TV-12 corner chamfer on irregular plots (MR55 ข้อ 5, BKK ข้อ 51)', () => {
  const c = cornerChamfer(90, 6, 8);
  assert.equal(c.required, true);
  assert.equal(c.buildingExcluded, true);
  close(c.leg_m, 4 / Math.SQRT2, 1e-9); // 2.83 m along each edge
  close(c.area_m2, 4, 1e-9);
  assert.equal(cornerChamfer(90, 6, 24).buildingExcluded, false); // fence only
  assert.equal(cornerChamfer(140, 6, 6).required, false);
  assert.equal(cornerChamfer(90, 2.5, 6).required, false);
  // An acute corner loses more land: 60° gives 4 m legs.
  close(cornerChamfer(60, 6, 6).leg_m, 4, 1e-9);
});
