/**
 * Display text for every rule id the engine emits. No legal numbers live here (they come from
 * rubric.ts); `plainEn` and `glossEn` are summaries from research §4–6 and §13–15.
 * `quoteTh` holds the clause's own wording only where the research records it verbatim (§5.2,
 * §15.1); otherwise it is empty and the UI shows the gloss alone.
 */
export interface RuleText { plainEn: string; clause: string; quoteTh: string; glossEn: string }

export const ruleText: Record<string, RuleText> = {
  'G-1': {
    plainEn: 'The zone allows a condominium of this size', clause: 'PLAN ข้อ 17 (ย.10)', quoteTh: '',
    glossEn: 'ย.10 places no size limit on อาคารอยู่อาศัยรวม (condominiums and apartments).',
  },
  'G-3': {
    plainEn: 'A tower needs a 12 m side on a 10 m public road', clause: 'MR33 ข้อ 2',
    quoteTh: 'ด้านหนึ่งด้านใดของที่ดินยาวไม่น้อยกว่า … ติดถนน',
    glossEn: 'A high-rise (≥ 23 m) or extra-large (≥ 10,000 m²) building needs a plot side of at least 12 m on a public road at least 10 m wide (18 m above 30,000 m²), a road running on to another public road at least as wide, and a 12 m-wide clear way from the road to the building.',
  },
  'G-4': {
    plainEn: 'Supermarket-type retail is limited in this area', clause: 'BMA retail ordinance 2548, Area 3',
    quoteTh: 'ขายปลีกขายส่งสินค้าอุปโภคและบริโภคหลากหลายประเภทที่ใช้ในชีวิตประจำวัน',
    glossEn: 'Daily-goods retail of 300 m² or more needs a 30 m road and other conditions; above 1,000 m² it is not allowed here.',
  },
  'A-9a': { plainEn: 'Shops and commercial space in ย.10', clause: 'PLAN ข้อ 17 (9)', quoteTh: '', glossEn: '5,000–10,000 m² of commercial space needs a 12 m road or a station; above 10,000 m², a 16 m road or a station.' },
  'A-9b': { plainEn: 'Office space in ย.10', clause: 'PLAN ข้อ 17 (10)', quoteTh: '', glossEn: 'Offices over 10,000 m² need a 12 m road or a station within 500 m.' },
  'A-9c': { plainEn: 'Hotel rooms in ย.10', clause: 'PLAN ข้อ 17 (8)', quoteTh: '', glossEn: 'A hotel with more than 80 rooms needs a 12 m road or a station within 500 m.' },
  'E-1': {
    plainEn: 'Building line from the road', clause: 'BKK ข้อ 50; MR55 ข้อ 41; MR33 ข้อ 4', quoteTh: 'ห่างจากเขตถนนสาธารณะ',
    glossEn: 'Taller or large buildings stay back from the road: 6 m from the centreline on roads under 10 m, ROW/10 from the edge on 10–20 m roads, 2 m on wider roads, and at least 6 m for a high-rise. Measured from the planned edge where the road is to be widened.',
  },
  'E-2': {
    plainEn: 'Distance from neighbours', clause: 'MR33 ข้อ 4; BKK ข้อ 54–55; MR55 ข้อ 50', quoteTh: 'ห่างจากเขตที่ดิน',
    glossEn: 'Walls with windows stay 2–3 m from neighbouring land; a high-rise keeps 6 m on every side, above and below ground.',
  },
  'E-3': { plainEn: 'Distance from canals and water', clause: 'MR55 ข้อ 42', quoteTh: '', glossEn: 'Canals under 10 m wide: 3 m; wider canals: 6 m; large water bodies: 12 m.' },
  CHAMFER: { plainEn: 'Corner cut-off at a road junction', clause: 'MR55 ข้อ 5; BKK ข้อ 51', quoteTh: '', glossEn: 'Where two roads meet at a plot corner under 135°, a 4 m chamfer is kept open; on roads 3–8 m wide no part of the building may stand in it.' },
  'E-4': {
    plainEn: 'Height vs road width', clause: 'BKK ข้อ 49; MR55 ข้อ 44–46', quoteTh: 'วัดจากจุดนั้นไปตั้งฉากกับแนวเขตด้านตรงข้ามของถนน',
    glossEn: 'No part of the building may be taller than twice its horizontal distance to the far edge of the road, measured at right angles.',
  },
  SLIVER: { plainEn: 'Pieces too narrow to build on', clause: 'Tool rule (I-26)', quoteTh: '', glossEn: 'Parts of a floor narrower than 4 m are dropped as unbuildable.' },
  'E-5': { plainEn: 'Fire lane around the building', clause: 'MR33 ข้อ 3', quoteTh: '', glossEn: 'A high-rise needs a clear traffic surface at least 6 m wide all round the building.' },
  'E-6': { plainEn: 'Faces the road (or has a front space)', clause: 'BKK ข้อ 52(6), 53', quoteTh: '', glossEn: 'A building over 2 storeys counts as on the road if its road-facing line is within 20 m of the road and longer than 1/8 of its perimeter; otherwise it needs a 6–12 m front open space.' },
  'E-7': { plainEn: 'High-rise fire-access checklist', clause: 'MR69 (2564); MR33 ข้อ 29/1', quoteTh: '', glossEn: 'A 3 × 10 m fire-truck pad and a 2.4 × 7 m ambulance bay near the fire lift: confirm in the detailed design.' },
  'A-1': { plainEn: 'Floor area ratio (FAR)', clause: 'PLAN ข้อ 17 (1); ข้อ 51–57', quoteTh: 'เพิ่มได้ไม่เกินร้อยละยี่สิบ', glossEn: 'Total floor area, parking included, may not exceed FAR × plot area; bonuses add at most 20%.' },
  'A-2': { plainEn: 'FAR 10 limit for high-rise', clause: 'MR33 ข้อ 5', quoteTh: '', glossEn: 'A high-rise or extra-large building may not exceed 10 × plot area.' },
  'A-3': {
    plainEn: 'Open space ratio (OSR)', clause: 'PLAN ข้อ 17 (2)', quoteTh: 'อัตราส่วนของที่ว่างต้องไม่ต่ำกว่าเกณฑ์ขั้นต่ำของที่ว่างอันปราศจากสิ่งปกคลุมตามกฎหมายว่าด้วยการควบคุมอาคาร',
    glossEn: 'Uncovered open space must be at least 4% of the total floor area, and never less than the building-control minimum.',
  },
  'A-4': {
    plainEn: 'Permeable planting ground', clause: 'PLAN ข้อ 17 (2)', quoteTh: 'ให้มีพื้นที่น้ำซึมผ่านได้เพื่อปลูกต้นไม้ไม่น้อยกว่าร้อยละห้าสิบของพื้นที่ว่าง',
    glossEn: 'At least half the open space must be permeable ground for planting. A paved fire lane does not count unless grass-block paving is accepted.',
  },
  'A-5': { plainEn: 'Open space on the plot', clause: 'BKK ข้อ 52; MR33 ข้อ 6; MR55 ข้อ 33', quoteTh: '', glossEn: 'Open space must be at least 30% (residential) or 10% (other) of the plot and of the largest floor.' },
  'A-5a': { plainEn: 'Open space vs plot area', clause: 'BKK ข้อ 52; MR33 ข้อ 6', quoteTh: '', glossEn: 'Open space at least 30% (residential) or 10% (other) of the plot.' },
  'A-5b': { plainEn: 'Open space vs largest floor', clause: 'MR55 ข้อ 33', quoteTh: '', glossEn: 'Open space at least 30% (residential) or 10% (other) of the largest floor.' },
  'A-6': { plainEn: 'Smallest condo unit', clause: 'MR55 ข้อ 19', quoteTh: '', glossEn: 'Every condominium unit must be at least 20 m².' },
  'A-7': { plainEn: 'Parking spaces', clause: 'BKK ข้อ 83–85; MR7 ข้อ 2–3', quoteTh: 'ให้ถือที่จอดรถจำนวนที่มากกว่าเป็นเกณฑ์', glossEn: 'A large building provides the greater of the per-use count and 1 space per 120 m² of non-parking floor area.' },
  'A-8': { plainEn: 'Environmental impact assessment', clause: 'MNRE EIA notification 2566', quoteTh: '', glossEn: '80 or more units or rooms, or 4,000 m² of usable area, needs an EIA before the permit. A process step, not a design failure.' },
  LR: { plainEn: 'Stays a low-rise (roof under 23 m, under 10,000 m²)', clause: 'BCA ม.4; MR33 ข้อ 1', quoteTh: '', glossEn: 'This design is kept below the high-rise and extra-large thresholds; going past them brings the 6 m ring, fire lane and 12 m frontage rules.' },
  TOWER: { plainEn: 'Tower size you chose', clause: 'Design control', quoteTh: '', glossEn: 'The tower depth and position set this floor, not a rule.' },
  SURVEY: { plainEn: 'Road width needs a survey', clause: 'Research I-24', quoteTh: '', glossEn: 'The recorded width is within 2 m of a legal threshold or is uncertain; a survey or district certificate decides it.' },
  PAVED: { plainEn: 'Recorded road width may be the paved part only', clause: 'BMA road register', quoteTh: '', glossEn: 'The city figure equals the carriageway width, so the legal right-of-way may be wider or narrower.' },
  WIDENING: { plainEn: 'Planned road widening', clause: 'PLAN ข้อ 36 last paragraph', quoteTh: '', glossEn: 'Setbacks and the height plane are measured from the planned road edge.' },
  'G-3-ROAD': { plainEn: 'Road continues to a public road at least as wide', clause: 'MR33 ข้อ 2', quoteTh: '', glossEn: 'Confirm the frontage road runs on to another public road at least as wide.' },
};
