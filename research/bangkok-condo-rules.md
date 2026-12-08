# Bangkok building rules for ย.10-8: research and deterministic rubric

Researched 2026-12-08 for the General Machines assignment: what a developer may build on a plot in Bangkok zone **ย.10, block ย.10-8 (Thong Lo – Ekkamai)**. The scope was locked on 2026-12-08.
- Condominiums (อาคารอยู่อาศัยรวม / อาคารชุด) are covered in full.
- Rental apartments, hotels and offices are covered in section 14.
- How road width is established, and how reliable each source is, is in section 13.
- Irregular plot shapes are in section 15.
- The official BMA GIS data behind all of it is in section 12.

Every rule below is turned into a pure function in [src/engine/rules/rubric.ts](../src/engine/rules/rubric.ts). It is tested by [src/engine/rules/rubric.test.ts](../src/engine/rules/rubric.test.ts), which has 17 passing tests covering 12 test vectors (`npm test`). The full source is also reproduced in section 7.

**Evidence tags** used throughout:
- **[P]** read in the primary legal text. These are Royal Gazette scans, or the ASA's consolidated copies. The files are in [sources/](sources/).
- **[S]** secondary source only (news, government handbooks, summaries).
- **[I-n]** our interpretation where the law is silent or ambiguous. Each one is recorded in section 8.

---

## 1. Bottom line

1. **The law in force is the 2013 plan, as amended.** That is the Bangkok Comprehensive Plan (Ministerial Regulation B.E. 2556), amended on 13 Mar 2569 (2026) by a BMA ordinance. The amendment changes only factory items and adds clause 33/1, so FAR, OSR and the condo rules are untouched. [P]
   - The plan stays alive under section 111 of the City Planning Act 2562. [P]
   - The **draft 4th revision is not law**. Its 90-day display ended 9 Nov 2569, and it is expected to take effect in 2570 (2027). [P display dates; S for 2027]
2. **Building control in Bangkok comes from two layers that overlap:**
   - the Building Control Act with its ministerial regulations: MR 33 (high-rise), MR 55 (setbacks and open space) and MR 7 (parking);
   - the BMA Building Control Ordinance 2544.

   Where the two give different numbers, the engine applies both, so the stricter one binds (I-1).
3. **A condo in ย.10 must satisfy all of these:**
   - FAR 8:1. Bonuses can add up to +20%, but only three bonus types apply to a condo.
   - OSR of at least 4% of total floor area, and at least 50% of the open space permeable.
   - Building-control open space of at least 30% of the plot.
   - For a high-rise (23 m or taller) or a building of 10,000 m² or more:
     - a frontage of at least 12 m on a public road with a right-of-way (ROW) of at least 10 m, or at least 18 m above 30,000 m² of floor area;
     - every part of the building at least 6 m from the boundaries, basements included;
     - a 6 m fire lane all round;
     - FAR capped at 10.
   - Height at any point of at most 2 × its horizontal distance to the far edge of the road.
4. **The road decides the most.** A ROW under 10 m rules out a high-rise and anything of 10,000 m² or more. On a typical Sukhumvit soi of 6–8 m, that caps a 1-rai plot at about FAR 5.6 out of the zone's 8 (TV-1). At 12 m ROW the same plot reaches FAR 8 as a stepped 18-storey tower (TV-2).
5. **Road widths come from the BMA's own road register, not from guesses.**
   - 36 public roads in ย.10-8 have a recorded ROW, for example Thong Lo 24 m and Ekkamai 19.5 m.
   - For the sois, the register's ROW equals the paved width, so the tool flags it and lets the user enter a surveyed figure.
   - Estimating width from building gaps proved unreliable: mean absolute error 3.7 m, and it got the 10 m threshold right on only 17 of 28 roads (§13).
6. **The BMA's public GIS gives us the rest of the data:**
   - the official ย.10-8 zone polygon;
   - 8,424 building footprints, every one with a height;
   - the ordinance overlays (§12).

   Only two BMA ordinances overlay ย.10-8. One effectively bans supermarket-type retail of 300 m² or more; the other covers signs.
7. **Other building types use the same engine.** Hotels and offices need 10% open space instead of 30%, have their own parking rates, and are capped in ย.10 by road width. A hotel is a public building, so it can earn the public-open-space bonus (§14).

---

## 2. Legal stack and versions

| # | Instrument | Version used | Gazette / date | Evidence | File |
|---|---|---|---|---|---|
| 1 | กฎกระทรวงให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2556 | Original text, plus the correction (แก้คำผิด) of 9 Oct 2556 to clause 36 | Vol. 130 Part 41 ก, 16 May 2556 (signed 9 May 2556) | [P] | [01](sources/01_BKK-Comprehensive-Plan-MR-2556.pdf) |
| 2 | ข้อบัญญัติกรุงเทพมหานคร เรื่อง ให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2569 | Amends the factory items in clauses 9–30, adds clause 33/1 (state medical uses exempt) and factory types 76(1) and 90 | Vol. 143 special issue 66 ง, 13 Mar 2569 (signed 18 Feb 2569); in force the next day | [P] (read as page images) | [02](sources/02_BMA-Ordinance-2569-amending-plan.pdf) |
| 3 | พ.ร.บ.การผังเมือง พ.ศ. 2562 | Sections 33, 109, 110, 111 | Vol. 136 Part 71 ก, 29 May 2562; in force 25 Nov 2562 [S] | [P] | [03](sources/03_City-Planning-Act-2562.pdf) |
| 4 | พ.ร.บ.ควบคุมอาคาร พ.ศ. 2522 | Consolidated through amendment No. 5 (2558) and the 2560 act | — | [P] (ASA consolidation) | [04](sources/04_Building-Control-Act-2522-consolidated.pdf) |
| 5 | กฎกระทรวงฉบับที่ 33 (พ.ศ. 2535): high-rise and extra-large buildings | Amended by No. 42 (2537), No. 50 (2540) and No. 69 (2564) | No. 69: Vol. 138 Part 38 ก, 4 Jun 2564, in force 180 days later | [P] | [05](sources/05_MR33-2535-highrise-consolidated-to-69.pdf), [06](sources/06_MR69-2564-amending-MR33.pdf) |
| 6 | กฎกระทรวงฉบับที่ 55 (พ.ศ. 2543): open space, building lines and distances | Amended by No. 58 (2546), No. 61 (2550), No. 66 (2559) and No. 68 (2563) | No. 55: Vol. 117 Part 75 ก, 7 Aug 2543; No. 68: Vol. 137 Part 98 ก, 3 Dec 2563 | [P] | [07](sources/07_MR55-2543-setbacks-openspace-consolidated-to-68.pdf)–[09](sources/09_MR68-2563-amending-MR55.pdf) |
| 7 | กฎกระทรวงฉบับที่ 7 (พ.ศ. 2517): parking | Amended by No. 41 (2537) and No. 64 (2555) | — | [P] | [10](sources/10_MR7-2517-parking-consolidated-to-64.pdf) |
| 8 | ข้อบัญญัติกรุงเทพมหานคร เรื่อง ควบคุมอาคาร พ.ศ. 2544 | ASA's index (updated 18 Jun 2569) lists no amendments | — | [P] for the text, [S] for "no amendments" | [11](sources/11_BMA-Building-Control-Ordinance-2544.pdf) |
| 9 | MNRE notification on projects that need an EIA, 2566, plus (No. 2) 2568 | Condo threshold: 80 or more units, or 4,000 m² or more | No. 2 published 31 Jul 2568 | [S] | — |
| 10 | กฎกระทรวงกำหนดบริเวณห้ามก่อสร้าง… พ.ศ. 2563 (three regulations) | Overlays: old town / Khlong San / Thonburi, and Phaya Thai / Ratchathewi | 2563 | [S] (titles only) | — |
| 11 | Zone block boundaries (รายการประกอบแผนผัง) for the 2013 plan | Each sub-zone described by bounding roads, canals and lines parallel to roads | Annex to #1 | [P] | [12](sources/12_BKK-Plan-2556-zone-block-boundaries.pdf) |
| 12 | Road annex of the 2013 plan (รายการประกอบแผนผังแสดงโครงการคมนาคมและขนส่ง) | Planned road types: ก 12 m (19 roads), ข 16 m (83), ค 20 m (3), ง 30 m (21), จ 40 m (7), ฉ 50 m (1), ช 60 m (2). In ย.10-8, **ข 49 = Soi Charoen Chai (Ekkamai 12), planned at 16 m**. | Annex to #1 | [P] | `sources/mr56-bma-projectroads.pdf` (download.asa.or.th) |
| 13 | ข้อบัญญัติกรุงเทพมหานคร เรื่อง กำหนดบริเวณห้ามก่อสร้าง… (อาคารพาณิชยกรรมประเภทค้าปลีกค้าส่ง) พ.ศ. 2548 | Area 3 covers ย.10-8 (BMA overlay layer). ASA lists no amendments (updated 15 Jan 2568). | Vol. 122 special 36 ง, 30 Apr 2548 | [P] | `download.asa.or.th/…/cba/bb/bb48-bma.pdf` |
| 14 | BMA public GIS (สำนักการวางผังและพัฒนาเมือง): zoning, overlays, road register, buildings | Live services, checked 2026-12-08 | — | [P] (official data) | §12; `data/` |

**How this was verified, and its limits:**
- `ratchakitcha.soc.go.th` refused automated fetching (HTTP 403). The safety check also refused a direct curl download, which I didn't try to get around. The Council of State site failed TLS.
- Gazette texts were therefore taken from the Association of Siamese Architects (ASA) mirrors. They are gazette scans with the gazette's own headers.
- ASA's consolidated versions of MR 33, MR 55 and MR 7 are unofficial compilations. Amendment footnotes were cross-checked against the amendment gazettes for No. 66, 68 and 69.

**Why a plan "valid for five years" from 2556 is still law.** Clause 1 of the 2013 plan reads "กฎกระทรวงนี้ให้ใช้บังคับได้มีกำหนดห้าปี". City Planning Act 2562 §111 overrides that [P]:

> บรรดากฎกระทรวงให้ใช้บังคับผังเมืองรวมที่ยังมีผลใช้บังคับอยู่ในวันก่อนวันที่พระราชบัญญัตินี้ใช้บังคับ ให้มีผลใช้บังคับได้ต่อไปจนกว่าจะมีประกาศกระทรวงมหาดไทยหรือข้อบัญญัติท้องถิ่นให้ใช้บังคับผังเมืองรวมใช้บังคับในพื้นที่เดียวกัน

The 2569 ordinance amends the 2556 plan and cites §111 para 2, which confirms the BMA itself treats the 2013 plan as in force. One link is not traced: how the plan was kept alive between its 5-year expiry (15 May 2561) and 25 Nov 2562. That gap no longer matters (G-16).

---

## 3. Which law wins

| Rule | Text [P] | Consequence |
|---|---|---|
| BCA §9 | Once a ministerial regulation covers a matter, local governments must follow it, except as §10 allows. | MR 33, 55 and 7 apply in Bangkok. |
| BCA §10 | A local ordinance may (1) add detail that does not conflict, or (2) conflict for local necessity, but only with Building Control Committee approval and the Minister's approval. | We cannot tell which BKK 2544 clauses received §10(2) approval. |
| BCA §12 | If a ministerial regulation or local ordinance conflicts with city-planning law, city-planning law prevails. | The plan's FAR, OSR and use rules sit above building control. |
| CPA §33 para 3 | If several comprehensive plans cover one area, the later one prevails. | Matters once the 4th revision is in force. |

**I-1 (core decision):** where MR 55 / MR 33 and BKK 2544 both regulate the same thing with different numbers, the engine **applies both and the stricter binds**. Every rule is a minimum, so satisfying both is always lawful. The cost is a slightly conservative envelope.

The main places this happens:
- **Open space:** BKK requires 30% of **land**. MR 55 requires 30% of the **largest floor**.
- **Window distance:** BKK sets it per storey. MR 55 sets it by whole-building height.
- **Road setback:** BKK exempts small houses. MR 55 has no such exemption.

---

## 4. Definitions that change the numbers

| Term | Definition (gist) | Source | Effect |
|---|---|---|---|
| **Height for classification** | Ground level at the site to the **roof deck** (ดาดฟ้า). For gable or hip roofs, to the top of the highest wall. | BCA §4; MR33 ข้อ 1; MR55 ข้อ 1 [P] | Decides high-rise (≥ 23 m) and "large" status. |
| **Height for the road rule** | MR55 ข้อ 44 para 2: from road or ground level to the **highest part**. Since No. 68 (2563), rooftop structures that are themselves buildings are not counted. BKK ข้อ 4(7): from **road level** to the highest part. | [P] | Sky-plane height includes the parapet (I-2). Ground is assumed equal to road level (I-3). |
| อาคารสูง (high-rise) | Height ≥ **23.00 m**, measured as above. | BCA §4; MR33 ข้อ 1 [P] | |
| อาคารขนาดใหญ่พิเศษ (extra-large) | ≥ **10,000 m²** for all floors combined. MR33 also counts any single floor. | BCA §4; MR33 ข้อ 1 [P] | The union is used. |
| อาคารขนาดใหญ่ (large) | > **2,000 m²** (total, or any one floor per MR55), or height ≥ 15 m and > 1,000 m². | MR55 ข้อ 1; BKK ข้อ 4(101) [P] | Triggers the parking rate of 1 space per 120 m², and building-line setbacks. |
| อาคารอยู่อาศัยรวม (condo) | Housing for several families in separate units. BKK adds that this includes dormitories. | MR55 ข้อ 1; BKK ข้อ 4(113) [P] | |
| อาคารอยู่อาศัย (residential building) | Normally used to live in day and night. | BKK ข้อ 4(112) [P] | Covers condos, so BKK ข้อ 52(1) (30% of land) applies to them. |
| พื้นที่อาคาร (floor area) | Floor area of each storey within the outer edge of beams or walls, **including balconies**, excluding the roof deck and stairs above the roof. | MR33 ข้อ 1 [P] | Basis for GFA. **I-4:** parking and basement floors count. |
| FAR (อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน) | Total floor area of all storeys of all buildings ÷ area of the land used as the building site. | PLAN ข้อ 4 [P] | |
| OSR (อัตราส่วนของที่ว่างต่อพื้นที่อาคารรวม) | Uncovered open space on the site ÷ total floor area of all storeys of all buildings. | PLAN ข้อ 4 [P] | Scales with GFA, unlike a coverage cap. |
| ที่ว่าง (open space) | Area with no roof or structure over it. It may be a pond, pool, wastewater tank, refuse point or **outdoor parking**. It includes structures ≤ 1.20 m above ground with nothing above them. | MR55 ข้อ 1; MR33 ข้อ 1 [P] | |
| พื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร (building-site land) | The parcels used in the permit application, on one title deed or several contiguous ones. | MR33 ข้อ 1 [P] | Plot = all deeds in the application. |
| ถนนสาธารณะ (public road) | A road open to public use, with or without a toll. | MR55 ข้อ 1 [P] | Road width = **ROW**, edge to edge including footpaths (I-5). |
| แนวอาคาร (building line) | The outermost wall, column or stair line, excluding open external fire stairs. | MR55 ข้อ 1 (added by No. 68) [P] | Balconies are also kept outside setbacks (I-6). |
| ผนังทึบ (blank wall) | No windows, doors, vents or light openings. Glass block of at least 9 cm is allowed if it sits at least 1.80 m above the floor and covers at most 10% of the wall. | MR55 ข้อ 1 (No. 68) [P] | Allows closer clearances. |
| Station distance | 500 m **measured from the platform boundary**. | PLAN ข้อ 37 [P] | |
| Land units | 1 rai = 4 ngan = 400 sq wah = 1,600 m². | — | Shown alongside m². |

---

## 5. Zone rules (2013 plan)

### 5.1 FAR and OSR for every zone [P]

The values below were read programmatically from each zone clause of the gazette text.

| Zone | FAR | OSR ≥ | Clause | | Zone | FAR | OSR ≥ | Clause |
|---|---|---|---|---|---|---|---|---|
| ย.1 | 1 | 40% | ข้อ 8 | | พ.1 | 5 | 6% | ข้อ 18 |
| ย.2 | 1.5 | 20% | ข้อ 9 | | พ.2 | 6 | 5% | ข้อ 19 |
| ย.3 | 2.5 | 12.5% | ข้อ 10 | | พ.3 | 7 | 4.5% | ข้อ 20 |
| ย.4 | 3 | 10% | ข้อ 11 | | พ.4 | 8 | 4% | ข้อ 21 |
| ย.5 | 4 | 7.5% | ข้อ 12 | | พ.5 | 10 | 3% | ข้อ 22 |
| ย.6 | 4.5 | 6.5% | ข้อ 13 | | อ.1 / อ.2 / อ.3 | 2 / 1.5 / 1 | 15 / 20 / 40% | ข้อ 23–25 |
| ย.7 | 5 | 6% | ข้อ 14 | | ก.1 / ก.3 | 0.5 | 100% | ข้อ 26, 28 |
| ย.8 | 6 | 5% | ข้อ 15 | | ก.2 / ก.4 / ก.5 | 1 | 40% | ข้อ 27, 29, 30 |
| ย.9 | 7 | 4.5% | ข้อ 16 | | ศ.1 / ศ.2 | 3 / 4 | 10 / 7.5% | ข้อ 31, 32 |
| ย.10 | 8 | 4% | ข้อ 17 | | ส. | none | none | ข้อ 33 |

### 5.2 Wording shared by every zone's FAR and OSR paragraph

The wording below is verified for ย.8–ย.10 and พ.3–พ.5.

- **Subdivision:** "ที่ดินแปลงใดที่ได้ใช้ประโยชน์แล้ว หากมีการแบ่งแยกหรือแบ่งโอน…รวมกันต้องไม่เกิน…". If a plot that is already in use is split, FAR and OSR are checked across all the resulting plots together. The engine returns `NEEDS_INPUT` when a plot was split off a used parcel.
- **Floor for OSR:** "อัตราส่วนของที่ว่างต้องไม่ต่ำกว่าเกณฑ์ขั้นต่ำของที่ว่างอันปราศจากสิ่งปกคลุมตามกฎหมายว่าด้วยการควบคุมอาคาร". OSR never relaxes the building-control open-space minimum. Both apply.
- **Permeable ground:** "ให้มีพื้นที่น้ำซึมผ่านได้เพื่อปลูกต้นไม้ไม่น้อยกว่าร้อยละห้าสิบของพื้นที่ว่าง". At least 50% of the open space must be permeable planting ground.
- **Scope in commercial zones:** in commercial zones (พ.) these limits apply to every use except detached and semi-detached houses ("ที่ไม่ใช่เพื่อการอยู่อาศัยประเภทบ้านเดี่ยวและบ้านแฝด").

### 5.3 Where a condo is allowed (prohibition lists in the zone clauses) [P]

| Zone | Rule for อาคารอยู่อาศัยรวม |
|---|---|
| ย.5, ย.6 (ข้อ 12, 13 (11)) | Prohibited above 10,000 m², unless on a road with ROW ≥ 30 m, within 500 m of a station, or BMA / NHA / CODI low-income housing. |
| ย.7 (ข้อ 14 (11)) | Prohibited above 10,000 m², unless on a road with ROW ≥ 30 m or within 500 m of a station. |
| ย.8, ย.9, **ย.10** | **No restriction** at any size. |
| พ.1 (ข้อ 18 (9)) | Prohibited above 5,000 m², with no exception. |
| พ.2, พ.3 (ข้อ 19, 20 (9)) | Above 5,000 m²: 5,000–10,000 m² needs ROW ≥ 16 m or a station, and above 10,000 m² needs ROW ≥ 30 m or a station. |
| พ.4, พ.5 | No restriction. |
| Other zones | Not researched. The engine returns `NEEDS_INPUT`. |

### 5.4 Other uses in ย.10 that matter for a mixed-use podium (ข้อ 17) [P]

- **(8)** A hotel with more than 80 rooms needs ROW ≥ 12 m or a station.
- **(9)** Commercial use: 5,000–10,000 m² of operating area needs ROW ≥ 12 m or a station, and above 10,000 m² needs ROW ≥ 16 m or a station.
- **(10)** An office of more than 10,000 m² needs ROW ≥ 12 m or a station.

### 5.5 Conditions when relying on a "road ROW ≥ X" exception (ข้อ 36, as corrected 9 Oct 2556) [P]

The plot needs a side at least *F* m wide touching the qualifying road. That road must run continuously to other public roads, with ROW of at least *E₁* on one side and *E₂* on the other. The plot must lie within *D* m of the ROW edge.

| ROW named in the exception | F (frontage) | E₁ / E₂ | D (depth) |
|---|---|---|---|
| ≥ 10 m | 12 m | 10 / 8 m | 200 m |
| ≥ 12 m | 12 m | 12 / 8 m | 200 m |
| ≥ 16 m | 16 m | 16 / 12 m | 300 m |
| ≥ 30 m | 30 m | 30 / 16 m | 500 m |

These conditions also count planned roads listed as สาย ก or สาย ข widenings as public roads. Their **planned** ROW line is used as the road edge for building-control setbacks (I-10).

### 5.6 FAR bonuses (ข้อ 51–57) [P]

All bonuses together are capped at **+20%** of base FAR (ข้อ 57; I-12 reads this as a fraction of base FAR, so ย.10 can reach 8 × 1.2 = 9.6).

| Clause | Bonus | Formula | Applies to a pure condo? |
|---|---|---|---|
| 52 | Low-income, below-market or original-resident housing | ≤ 20%, and the added floor area must be ≤ 4 × the affordable area. Below-market means at least 20% under the project's average price per m². | **Yes** |
| 53 | Public open space or park on the plot, in ย.8–ย.10 and พ.2–พ.5 | ≤ 20%, and the added floor area must be ≤ 5 × that area. The required building-control open space does not count. | **No.** It applies only to an อาคารสาธารณะ (public building), and MR 55 ข้อ 1 does not list condos as public buildings (I-11). |
| 54 | Extra public parking within 500 m of **one of 8 listed park-and-ride stations**: ศูนย์วัฒนธรรมแห่งประเทศไทย, อ่อนนุช, ลาดกระบัง, หัวหมาก, บางบำหรุ, ตลิ่งชัน, อุดมสุข, แบริ่ง | ≤ 20%, at ≤ 30 m² per added space. The added spaces are excluded from FAR and OSR. | **No** (public buildings only, I-11). It is also unavailable to a hotel in ย.10-8, because none of the 8 stations is within 500 m. *Corrected: an earlier draft read this as applying near any station.* |
| 55 | Rainwater retention | Holding at least 1 m³ per 50 m² of land gives +5%, then pro rata, up to 20%. | **Yes** |
| 56 | Certified energy-efficient building (TGBI or an approved body) | Levels 1–4 give +5 / 10 / 15 / 20%. | **Yes** |

**Interaction:** in พ.5 a bonus can lift plan FAR to 12, but MR 33 ข้อ 5 caps any high-rise at FAR 10. So bonuses are worthless for a high-rise in พ.5 (TV-4).

### 5.7 Transitional rule (ข้อ 60)

Permit applications filed before a new plan takes effect are judged under the previous plan. The 4th revision will presumably have a similar clause. That matters for the developer's timing, but the tool doesn't model it.

---

## 6. Building-control rules for a condo in Bangkok

Each row gives the rule ID, its source, what it requires, and the function that encodes it.

### 6.1 Gates

| ID | Source | Rule | Function |
|---|---|---|---|
| G-1 | PLAN zone clause | §5.3 | `ruleZonePermitsCondo` |
| G-2 | PLAN ข้อ 36 | §5.5, used only when relying on a road exception | `ruleRoadExceptionAccess` |
| G-3 | MR33 ข้อ 2 | **A high-rise or extra-large building** needs a plot side ≥ 12 m on a public road with ROW ≥ 10 m. Above 30,000 m² that becomes ≥ 18 m. The road must run continuously to another public road at least as wide. The land on that side must stay ≥ 12 m wide all the way to the building and be clear for fire trucks. | `ruleHighRiseSiteFrontage` |

**Consequence of G-3:** below a 10 m ROW, the only legal condo is under 23 m to the roof deck **and** under 10,000 m². Developers know this as the "8-storey condo" typology.

### 6.2 Envelope rules (what shapes the allowed volume)

| ID | Source | Rule | Function |
|---|---|---|---|
| E-1 | BKK ข้อ 50; MR55 ข้อ 41; MR33 ข้อ 4 | **Road building line.** Any building near a road with ROW < 6 m: 3 m from the road centreline. A building > 2 storeys, > 8 m tall, or large: ROW < 10 m → 6 m from the centreline; 10–20 m → ROW/10 from the road edge; > 20 m → 2 m from the edge. High-rise or extra-large: at least 6 m. | `roadSetbackFromBoundary_m` |
| E-2 | MR33 ข้อ 4; BKK ข้อ 54, 55; MR55 ข้อ 50 | **Neighbour boundaries.** High-rise or extra-large: 6 m on every side, above and below ground (foundations excepted). Otherwise, walls with openings: 2 m up to storey 2 and 9 m height, 3 m above that. MR55 makes it 3 m everywhere if the whole building is over 9 m. Clear space all round: 1 m up to 15 m height, 2 m above. Blank walls: 0.5 m (MR55), but BKK ข้อ 55 raises it to 1–2 m. | `boundaryClearance_m` |
| E-3 | MR55 ข้อ 42 | **Water bodies.** Canal under 10 m wide: 3 m. 10 m or wider: 6 m. Lake or sea: 12 m. | `waterSetback_m` |
| E-4 | BKK ข้อ 49; MR55 ข้อ 44–46 | **Height vs road.** H(x) ≤ 2 × the horizontal distance from x, at right angles, to the **far** edge of the governing road. With the plot edge on the near edge: d_near(x) ≥ H/2 − ROW. The governing road is chosen in this order: (a) a road ≥ 80 m wide within 100 m with access ≥ 12 m (BKK 49 para 2); (b) on a corner of unequal roads, the wider one if the building length along the narrower road is ≤ 60 m (MR55 46); (c) between two unequal roads ≤ 60 m apart, the wider one if the building width along it is ≤ 60 m (MR55 45); (d) otherwise the nearest public road. | `maxHeightAtPoint_m`, `minDistanceFromNearRoadEdge_m`, `governingRoadForHeight` |
| E-5 | MR33 ข้อ 3 | **Fire lane.** High-rise or extra-large: a clear traffic surface ≥ 6 m wide all round the building. It may sit inside a no-build strip. | `ruleFireLane` |
| E-6 | BKK ข้อ 52(6), 53 | **Frontage or front space.** For a building over 2 storeys or 8 m: if the building line facing a public road lies within 20 m of it and is longer than 1/8 of the building's perimeter, the building counts as being on the road. Otherwise it needs a front open space 6 m wide (up to 3 storeys) or 12 m wide (above that), running at least 1/6 of the perimeter and connected by an internal road ≥ 6 m wide. | `ruleFrontSpace` |
| E-7 | MR69 (2564), MR33 ข้อ 29/1 | High-rise checklist items: a fire-truck pad of 3 × 10 m, open and not under a bridge; an ambulance bay of 2.4 × 7 m with ≥ 2.85 m clear height, within 60 m walk of the fire lift or exit. | Design-attested checklist |

**The basic building block for the geometry engine.** For each storey *k* with top *z_k*:

```
allowedPlate(k) = plot
  − buffer(each road edge,       E-1 setback)
  − buffer(each neighbour edge,  E-2 clearance(k))
  − buffer(each canal edge,      E-3)
  ∩ { x : d_near(x) ≥ (z_k + parapet)/2 − ROW_governing }      (E-4)
```

The engine computes the envelope in **two regimes** and shows both:
- **Low-rise:** roof deck < 23 m and < 10,000 m², using E-2 non-high-rise clearances.
- **High-rise:** 6 m all round, plus G-3 and A-2.

A design is checked against the regime its own height and area put it in. This avoids a circular definition, since being a high-rise depends on the design.

### 6.3 Totals (aggregate checks)

| ID | Source | Rule | Function |
|---|---|---|---|
| A-1 | PLAN zone (1), ข้อ 51–57 | GFA ≤ FAR × (1 + bonus) × plot area | `rulePlanFAR`, `farBonusFraction` |
| A-2 | MR33 ข้อ 5 | High-rise or extra-large: GFA ≤ 10 × plot area | `ruleHighRiseFAR10` |
| A-3 | PLAN zone (2) | Open space ÷ GFA ≥ OSR | `rulePlanOSR` |
| A-4 | PLAN zone (2) | Permeable planting area ≥ 50% of open space | `rulePermeable` |
| A-5 | BKK ข้อ 52(1); MR33 ข้อ 6(1); MR55 ข้อ 33(1) | Open space ≥ 30% of the plot **and** ≥ 30% of the largest floor | `ruleBuildingControlOpenSpace` |
| A-6 | MR55 ข้อ 19 | Each condo unit ≥ 20 m² | `ruleMinUnitSize` |
| A-7 | BKK ข้อ 83–85; MR7 ข้อ 2–3 | Parking: units ≥ 60 m² need 1 space each. For a large building, the requirement is the greater of the per-use total and 1 per 120 m² of floor area. Each use's fraction rounds up. Bays are 2.40 m wide at 90° (ข้อ 86). | `requiredParking`, `ruleParking` |
| A-8 | MNRE 2566 [S] | EIA if ≥ 80 units or ≥ 4,000 m² of usable area. This is a **process flag**, not a design failure. | `ruleEIA` |
| A-9 | PLAN ข้อ 17 (8)–(10) | Limits on hotel, commercial and office space in ย.10 | `ruleY10OtherUses` |
| — | combined | Maximum GFA = the smallest of plan FAR, OSR capacity, envelope capacity, FAR 10 (high-rise), 30,000 m² (high-rise on ROW < 18 m), and 10,000 m² exclusive (low-rise regime). The engine names which one binds. | `capacitySummary` |

**Coverage limit from the totals.** The ground footprint must satisfy F ≤ A − max(0.30·A, OSR·GFA, 0.30·F_max). In ย.10 the 30%-of-land rule binds until GFA exceeds 7.5 × A, because 0.30·A = 0.04·GFA exactly when GFA = 7.5·A.

---

## 7. Deterministic rubric: full source

The source below is a snapshot of `src/engine/rules/rubric.ts` taken when the research was written. The live, tested file has since moved into the app and gained the changes listed in the implementation plan. Edit that file, not this copy.

```ts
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
    const table = { 1: 0.05, 2: 0.1, 3: 0.15, 4: 0.2 } as const;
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
export const NEAR_THRESHOLD_M = 2.0; // I-24 (updated to 2 m)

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
```

---

## 8. Interpretations register

These are judgement calls where the law is silent or ambiguous. Each one is a deliberate default, and most could become toggles.

| ID | Question | Call | Why |
|---|---|---|---|
| I-1 | BKK 2544 and the ministerial regulations disagree | Apply both, so the stricter binds | Which BKK clauses had §10(2) approval is unknown. Minimums are always lawful to exceed. |
| I-2 | Which "height" applies | Classification: ground to roof deck. Road rule: highest part including the parapet; rooftop structures excluded only per MR 68. | Follows the separate definitions. The parapet is included because BKK measures to the "highest part". |
| I-3 | Road level vs ground level | Assume a flat site at road level | No survey data. Make it an input later. |
| I-4 | Does parking or basement area count toward FAR? | **Yes** | PLAN ข้อ 54 para 2 exempts only *additional public* parking from FAR and OSR, which implies normal parking counts. The FAR definition says "all storeys". |
| I-5 | Road "width" | Right-of-way width (เขตทาง), edge to edge including footpaths | The plan uses "ขนาดเขตทาง", and BKK's "แนวถนน" includes footpaths. |
| I-6 | Balconies and setbacks | Keep balconies outside every setback | BKK ข้อ 54 explicitly names "ริมระเบียง". Conservative. |
| I-7 | Condo size for the zone gate in mixed use | Whole-building GFA | Conservative. The clause says "พื้นที่อาคารรวม". |
| I-8 | ข้อ 36 "ด้านหนึ่ง / อีกด้านหนึ่ง" | The two ends where the access road meets other public roads | Most coherent reading. The user attests it, because ROW data doesn't exist. |
| I-9 | ข้อ 36 depth "ที่ดินแปลงนั้นตั้งอยู่ในระยะไม่เกิน D เมตรจากริมเขตทาง" | Every point of the plot within D | Conservative. The alternative is "the building within D". |
| I-10 | Planned road widening (สาย ก / ข) | Use the planned ROW line as the road edge | PLAN ข้อ 36 last paragraph says so for building-control distances. |
| I-11 | Do the ข้อ 53 and 54 bonuses apply to condos? | **No** | Both are limited to "อาคารสาธารณะ", and condos are not in MR55's public-building list. |
| I-12 | "เพิ่มได้ไม่เกินร้อยละยี่สิบ" | 20% of base FAR (8 → 9.6), not percentage points | Standard reading. The 4×, 5× and 30 m² floor-area caps are consistent with it. |
| I-13 | Parking at 1 per 120 m² | Use floor area excluding parking | Avoids a circular definition. Conservative alternative: include it. |
| I-14 | EIA usable area (พื้นที่ใช้สอย) | GFA minus parking | The notification text wasn't readable. |
| I-15 | Does a grass-block fire lane count as permeable? | **No** by default (toggle) | Not settled. It decides whether a tower at the 6 m minimum passes A-4 (TV-2). |
| I-16 | Corner or two-road plot that fails MR55 45/46 | Fall back to the nearest road | The general rule applies when the special case isn't met. |
| I-17 | Basement clearance for a non-high-rise | None modelled | No clause found. High-rise basements keep 6 m (MR33 ข้อ 4). |
| I-18 | Plot straddling two zones | Reject and warn | The plan has no split-zone clause. Out of scope for one zone. |
| I-19 | Which stations count for the 500 m rule | Operating stations only | The text says "สถานีรถไฟฟ้าขนส่งมวลชน" without defining it. Conservative. |
| I-20 | Is an office an อาคารสาธารณะ (public building)? | **No**: 10% open space, no ข้อ 53 or 54 bonus | MR55's list names theatres, hotels, hospitals, schools, markets, malls and so on, but not offices. An office isn't for general public gathering. |
| I-21 | Hotel: residential (30%) or public building (10%)? | **Public building, 10%** | MR55 ข้อ 33(2) and BKK ข้อ 52(2) list อาคารสาธารณะ separately, and MR55's definition names โรงแรม. This holds even though BKK's "อาคารอยู่อาศัย" could cover temporary stays. |
| I-22 | Retail ordinance 2548: what is "ขายปลีกขายส่งสินค้าอุปโภคและบริโภคหลากหลายประเภทที่ใช้ในชีวิตประจำวัน"? | Supermarket, hypermarket and minimart-type stores. Restaurants, cafés and specialty shops are excluded. | Follows the definition's "many types of daily goods". |
| I-23 | Alignment of a planned road widening (plan annex) | Symmetric about the existing centreline | The annex gives width and route, not alignment. Verify at the district office. |
| I-24 | When is a register width "too close to call"? | Within **2.0 m** (updated from 1.0 m on 2026-12-08, design decision) of a legal threshold (6, 10, 12, 16, 18, 20, 30 m) → "survey required" | The Soi Pradipat 23 dispute shows register and site can differ by more than 1 m. |
| I-25 | Plot area used for FAR | The title-deed area if the user enters it, otherwise the drawn polygon area, with the difference shown | The law uses the land in the permit (the deed). A drawn outline is an approximation. |
| I-26 | Slivers left after setbacks | Buildable parts narrower than 4 m are dropped from floor plates | A design rule, not law. No usable floor plate is that narrow. |

---

## 9. Gaps: what better data would change

| ID | Gap | Effect if wrong | How to close it |
|---|---|---|---|
| G-1 | Which BKK 2544 clauses were approved under BCA §10(2) | The envelope may be slightly too tight | A BMA Public Works (สำนักการโยธา) ruling |
| G-2 | Official gazette copies for MR 33, 55 and 7 (ASA consolidations used instead) | A transcription error in ASA | Fetch ratchakitcha manually in a browser |
| G-3 | EIA thresholds come from secondary sources | Flag only, so low impact | Read the 2566 notification text |
| G-4 | Fire-lane permeability (I-15) | Decides how small a tower must be | Ask the BMA, or read the BMA guide on พื้นที่น้ำซึมผ่านได้ |
| G-5 | Parking in FAR (I-4) | About 10–25% of GFA | A BMA practice note |
| G-6 | Station list and planned lines | Matters only for zone gates outside ย.10 | List operating stations from OSM |
| G-7 | Legal ROW of sois. The BMA register's ROW equals the paved width on every soi in ย.10-8. | Gates at 10, 12 and 16 m can flip | Prefill from the register with a flag. A user survey overrides it, and is required within 2 m of a threshold (§13, I-24). |
| G-8 | ~~Zone polygons not published~~ **Resolved:** the BMA GIS publishes the official polygons | — | `data/zone_y10-8_bma.geojson` (§12) |
| G-9 | Overlays | **BMA ordinances resolved:** the overlay layer shows only retail 2548 and signs 2549 on ย.10-8. The MR 2563 areas are elsewhere. | Airport height surfaces are still not checked |
| G-13 | BMA GIS: no stated licence; building-height method and vintage unknown (`BL_DATE` is empty) | Attribution and reuse terms; height accuracy | Attribute BMA CPUD. Treat heights as context, not legal input. |
| G-14 | EIA for standalone offices (ลำดับ 27.3?) | Flag only | Read the 2566 notification table (ONEP refused connections) |
| G-15 | Hotel Act licensing and location rules | A hotel licence is separate from the building permit | Out of scope. Noted in the hotel checklist. |
| G-10 | Whether BKK 2544 has later amendments | Unknown changes | ASA lists none; check the BMA Council (BMC) records |
| G-11 | Draft 4th revision values for ย.10 | Shows the developer what's coming | Read item 12/13 of the plan4bangkok document set |
| G-12 | How the plan was kept in force between 2561 and 2562 | None now | — |

**Out of scope for this tool:** structure, fire systems, lifts, sanitation, wastewater, daylight, the Condominium Act, the hotel law, and the distance between two buildings on one plot (MR55 ข้อ 48, for designs with more than one building).

---

## 10. Test vectors (all pass)

| TV | Scenario | Expected result |
|---|---|---|
| 1 | ย.10, 40 × 40 m (1 rai), soi ROW 8 m | High-rise **fails** G-3, so the low-rise regime applies (8 storeys, roof deck at 22.8 m, top at 24.0 m). The front setback is 4.0 m from the sky plane, which beats the 2.0 m building line. Side clearance is 3 m. The plate is 34 × 33 = 1,122 m², but 30% open space caps coverage at 1,120 m². GFA = 8,960, so **FAR 5.6 of 8**; OSR = 5.36%. With parking at 30 m² per space: 7,160 m² residential plus 60 spaces. EIA flagged. |
| 2 | Same plot, ROW 12 m | High-rise passes G-3. The base is 28 × 28 = 784 m². Storeys 1–10 are full. From storey 11 the sky plane steps the front back 1.6 m per storey. **18 storeys reach 12,800 m² (FAR 8)**, with the top plate at 452 of 464.8 m². The 816 m² of open space is all fire ring, so A-4 **fails** unless I-15 is toggled on. |
| 3 | ย.10, 2 rai, +20% bonus (30,720 m²) | ROW 16 m caps GFA at 30,000 m² (G-3). ROW 20 m gives 30,720 m². |
| 4 | Bonus arithmetic | 48 m³ of rainwater on 1,600 m² gives 7.5%; green level 2 gives 10%; total 17.5%, so FAR 9.4. Sums are capped at 20%. A pure condo gets no public-space bonus. In พ.5, a FAR-12 plan limit still fails MR33's 10. |
| 5 | Parking | 60 units of 35 m² and 40 of 65 m², with 9,000 m² non-parking: per-unit gives 40, large building gives 75, so **75**. |
| 6 | Building-line table | ROW 4 → 4.0 m; 6 → 3.0; 8 → 2.0; 10 → 1.0; 15 → 1.5; 20 → 2.0; 24 → 2.0; high-rise → 6.0. |
| 7 | Zone gate | พ.3, 8,000 m²: fails on ROW 12, passes on ROW 16 (then ข้อ 36(3) needs ≥ 16 m frontage). ย.7: 10,000 m² passes, 10,001 fails. ย.10: any size passes. |
| 8 | Governing road | Corner of an 8 m soi and a 30 m road: the wider road if the building length along the soi is ≤ 60 m, otherwise the soi. A road ≥ 80 m within 100 m overrides both. |
| 9 | Other types | Hotel parking:<br>• 30 rooms → 10 spaces<br>• 80 rooms → 20<br>• 150 rooms → 29, but MR7's lobby rule (400 m² lobby + 200 m² commercial) gives 50, so **50**<br><br>Office: 12,000 m² net → 200 spaces.<br>Restaurant: 400 m² → 23 spaces.<br><br>Open space is 10% for non-residential and 30% for residential.<br><br>EIA: a hotel at 80 rooms is flagged, at 79 it isn't.<br><br>Bonuses:<br>• a hotel's 300 m² of public open space gives +11.7%;<br>• the ข้อ 54 bonus is 0 away from the listed stations. |
| 10 | Retail ordinance 2548, Area 3 | Daily-goods retail of 250 m² → N/A. 1,200 m² → banned. 800 m² on Thong Lo (24 m) → fails the 30 m road test. 800 m² with every condition met → passes. |
| 11 | Road width (real BMA values) | Soi Ekkamai 4 (register 10.0 m = paved) → used, with 2 warnings: paved width, and at the 10 m threshold. Soi Charoen Chai (register 10 m, plan ข 49 16 m) → gates use 10 m, setbacks use 16 m, and the edge moves 3 m into the plot. Thong Lo 24 m → no warnings. |
| 12 | Corner chamfer | 90° corner of a 6 m and an 8 m road → 2.83 m legs, 4 m² cut off, building excluded. With a 24 m road → fence-only chamfer. 140° → none. 60° → 4 m legs. |

---

## 11. Scope (locked 2026-12-08): zone ย.10, block ย.10-8 (Thong Lo – Ekkamai)

Official BMA polygon:
- OBJECTID 179, sub-zone `ย.๑๐-๘`, 2,237,131 m² (2.24 km²), 195 vertices;
- bounding box 100.5794–100.5964 °E by 13.7144–13.7324 °N;
- the layer's FAR (8) and OSR (4) match the gazette.

The background below is why this block was chosen.

**Why ย.10:**
- It is the high-density residential zone: condos are its purpose, there is no size restriction (G-1), and it has the highest residential FAR (8).
- Its blocks cover Bangkok's main condo districts: Sukhumvit (ย.10-4 to ย.10-8, 10), Sathorn (ย.10-9, 11) and Phahonyothin / Ari (ย.10-1, 2).
- The road changes everything there, which makes "change the road and everything updates" vivid:
  - ROW < 10 m caps a plot at the 8-storey typology;
  - ROW 10–18 m allows a high-rise up to 30,000 m²;
  - ROW ≥ 18 m removes that cap;
  - the sky plane steps every tower.

**Why block ย.10-8:**
- Its boundaries are clean [P]:
  - north: Thong Lo Soi 10 and road ข 49;
  - east: Pridi Banomyong Road, Soi Phueng Suk, and a line 200 m parallel to Pridi Banomyong;
  - south: Sukhumvit Road, north side;
  - west: Soi Sukhumvit 55 (Thong Lo), east side.
- It sits outside the three 2563 restricted areas and is roughly 20 km or more from both airports. Airport height surfaces were not researched (G-9).
- It is full of real condos, which gives a strong 3D context.
- Its sois come in many widths, so the road input actually changes outcomes.

**Alternative:** ย.10-7 (Phrom Phong, south of Sukhumvit between Ratchadaphisek and Soi 24).

---

## 12. Official BMA GIS data

The BMA's Department of City Planning and Urban Development (สำนักการวางผังและพัฒนาเมือง) runs a public ArcGIS server at `https://cpudgiapp.bangkok.go.th/arcgis/rest/services`. No key is needed, and the native coordinate system is EPSG:32647 (UTM 47N, WGS84). I found it by tracing the BMA "BangkokRoad" app (an Experience Builder item on `cpudgiportal.bangkok.go.th`) through its dashboards to their web maps.

| Data | Service path | Fields that matter | In ย.10-8 |
|---|---|---|---|
| **Zoning, 2013 plan** | `GI_Platform/BMAGI_Planing/MapServer/1` (described as "…ท้ายกฎกระทรวง…พ.ศ.2556") | `LUP_ZONE`, `LUP_SUBZON`, `LUP_FAR`, `LUP_OSR`, plus links to the regulation text | OBJECTID 179. FAR and OSR match the gazette. |
| **Ordinance overlays** | `…/BMAGI_Planing/MapServer/2` | Ordinance title, area, gazette reference, survey year (2564) | Two overlays: retail/wholesale 2548 (Area 3) and signs 2549 (Area 3) |
| **Road register** | `ROAD/ROAD_BMA/MapServer/0` (Public Works), `/1` (district offices), `/2` (other agencies) | Centreline, `ROAD_WIDTH` (ความกว้างเขตถนน), `SURFACE_WIDTH`, `PAVEMENT_LEFT/RIGHT`, `ROAD_LANE` | 36 roads, all with ROW |
| **Buildings** | `EXTERNAL/BUILDING/FeatureServer/0` | Footprint, `BL_HEIGHT`, `BL_NSTOREY`, `BL_NAME_T`, use. Digitised from the BMA digital orthophoto. | 8,424 buildings. **100% have a height** (2.0–157 m) and 52% a storey count. Median 3.9 m per storey. The tallest named one is Regent On The Park: 32 storeys, 93 m. |
| Planned roads | `…/BMAGI_Planing/MapServer/4` (lines), `/5` (areas) | Plan transport projects | Not yet queried |
| Draft 4th revision | `Plan4BKK/…` | Draft layers | **Not law.** Use only for a "what's coming" note. |

Saved for the build:
- `data/zone_y10-8_bma.geojson`
- `data/roads_y10-8_bma.geojson`

The query scripts are in `experiments/`.

A cross-check worth noting: an earlier OSM test point I'd assumed was in Thong Lo (13.7310 N, 100.5862 E) is actually in **ย.9-19**, north of ย.10-8's Thonglor 10 / Charoen Chai boundary. Plots must therefore be checked against the polygon, not a guess.

---

## 13. Road width: legal meaning, sources, reliability, and how the user enters it

### 13.1 What the law means
"ขนาดเขตทาง" and "ความกว้างของถนนสาธารณะ" both mean the **right-of-way**, edge to edge including footpaths (I-5). Three real cases shape how the tool treats it:
- **Who measures it:** the BMA has said that measuring a public road's width is the **district office's** job. In the Soi Pradipat 23 dispute, Phaya Thai district's letter gave the ROW as 7.00–10.00 m, but the road measured under 6.00 m on site ([thaipr.net](https://www.thaipr.net/general/3383153), [ryt9](https://www.ryt9.com/s/prg/3456929)). [S]
- **Continuity:** in Soi Ruamrudee, the land department measured the soi under court order and found it was **not 10 m along its whole length** ([consumerthai.org](https://www.consumerthai.org/main/index.php?option=com_content&view=article&id=2180)). A soi that narrows anywhere on the way to the main road fails MR33 ข้อ 2. [S]
- **Public status:** in Ashton Asoke (Supreme Administrative Court, July 2023), the permit was revoked because the frontage relied on expropriated MRT land, which is **not a public road** ([Nation](https://www.nationthailand.com/thailand/general/40029765)). Frontage must be on a genuine public road. [S]

### 13.2 Sources of road width and how far to trust each

| Source | Coverage in ย.10-8 | What it actually measures | Reliability | How the tool uses it |
|---|---|---|---|---|
| **Survey or district certificate** | Per plot (user supplies) | Legal ROW | Definitive | Overrides everything. **Required** within 2 m of a threshold (I-24). |
| **BMA road register** `ROAD_WIDTH` | 36 public roads, every BMA-maintained road in the zone | Main roads: carriageway plus footpaths, which reconcile (Thong Lo 18 + 3 + 3 = 24 m). **Sois: identical to the paved width, 34 of 34.** | Official record, but on sois it is a pavement measurement. Legal ROW can differ by metres (Pradipat). | Default prefill, with source label and warnings (`resolveRoadWidth`) |
| **2013 plan road annex** | Listed project roads. In ย.10-8: ข 49, Soi Charoen Chai, 16 m | Planned ROW | Legal, but for **setbacks and distances only** (PLAN ข้อ 36) | Setbacks and height plane use the planned width. Gates use the existing width. |
| OSM `width` tag | 7 of 2,087 road ways in the area | Mixed | Too sparse | Not used |
| OSM `lanes` | 100 of 2,087 | Carriageway proxy | Not ROW | Not used |
| **Estimate from building gaps** (our experiment, 13.3) | Any road | Space between buildings | **Mean absolute error 3.7 m; right side of the 10 m threshold on only 17 of 28 roads** | Sanity check only. Never a gate. |
| Manual measurement on aerial imagery | Any road | Kerb to kerb, plus any visible footpath | The legal boundary isn't visible. Precision is limited by orthophoto resolution and lean. | Not offered. It would look authoritative while measuring the wrong thing. |

### 13.3 Experiment: can road width be estimated where nobody recorded it?

**Method** (script: `experiments/road_width_from_building_gaps.py`):
1. Every 5 m along each BMA road centreline in ย.10-8, cast rays perpendicular to the road on both sides.
2. Stop each ray at the first BMA building footprint, up to 40 m away.
3. Add the two hits to get the gap.
4. Per road, take the median gap and the 10th-percentile gap.
5. Compare with the register ROW across 28 roads that have at least 5 two-sided samples.

| Estimate | Bias vs register | Mean absolute error | Within ±2 m | Same answer at 10 m | Same answer at 18 m |
|---|---|---|---|---|---|
| Median building gap | +15.2 m | 14.6 m | 2 / 28 | — | — |
| 10th-percentile gap | +3.0 m | **3.7 m** | 8 / 28 | **17 / 28** | 27 / 28 |

**Why it fails:**
- Buildings sit behind setbacks, front yards and parking.
- Gaps between buildings let rays pass through.
- Even the tightest gap overstates width by about 3 m.

It separates wide main roads from sois (27 of 28 agree at 18 m), but not the 10 m threshold that decides high-rise eligibility. **Conclusion: estimates are never used for a legal yes/no.**

### 13.4 How a user enters road width (deterministic flow)

1. **Match edges to roads.** The user draws the plot. Each edge whose midpoint lies within ROW/2 + 1.5 m of a BMA road centreline, and runs roughly parallel to it (within 20°), is tagged as frontage on that road.
2. **Prefill from the register.** The ROW comes from the register through `resolveRoadWidth`, showing its source ("BMA road register, district-reported"). Warnings appear for "ROW = paved width" and "within 1 m of a legal threshold".
3. **Let the user override.** The user can type a surveyed or district-certified ROW, which replaces the register value everywhere.
4. **Roads not in the register.** An edge facing a road that isn't in the register is treated as **not a public road** unless the user marks it public and enters its ROW. That matches the law (Ashton Asoke) and avoids inventing widths.
5. **Planned widenings** from the plan annex are applied automatically to setbacks and the height plane, with the shift shown on the map.
6. **Gates near a threshold.** Any gate result decided within 1 m of a threshold carries a "survey required" banner, so the reviewer can see the tool knows where its data is weak.

---

## 14. Other building types

The law treats a **rental apartment exactly like a condo**: both are อาคารอยู่อาศัยรวม under MR55 ข้อ 1 and BKK ข้อ 4(113), which also covers dormitories, and BKK ข้อ 84(3) gives both the same parking. Ownership differences fall under the Condominium Act, which doesn't affect the building. So the tool offers **Condo/Apartment, Hotel, Office**, plus a ground-floor **shops and F&B podium** option for any of them.

| Rule | Condo / apartment | Hotel | Office | Source |
|---|---|---|---|---|
| Allowed in ย.10 | Yes, any size | Up to 80 rooms anywhere. Above 80 rooms: ROW ≥ 12 m (with the ข้อ 36(2) access tests) or a station within 500 m. | Up to 10,000 m² anywhere. Above that: ROW ≥ 12 m or a station. | PLAN ข้อ 17 (8), (10) [P] |
| Public building (bonuses ข้อ 53/54)? | No | **Yes.** ข้อ 53 applies in ย.10; ข้อ 54 doesn't, since no listed station is near. | No (I-20) | MR55 ข้อ 1 [P] |
| Building-control open space | 30% of land and 30% of the largest floor | **10%** (I-21) | **10%** | BKK ข้อ 52; MR33 ข้อ 6; MR55 ข้อ 33 [P] |
| Plan OSR (4% of GFA) and permeable 50% | Yes | Yes | Yes | PLAN ข้อ 17 [P] |
| Setbacks and height plane (E-1 to E-6) | Same for every type. BKK ข้อ 52(7) adds a 2 m rear walkway for public and commercial buildings. | Same, plus the 2 m rear walkway | Same, plus the 2 m rear walkway | [P] |
| Parking | 1 per unit ≥ 60 m². Large building: max(that, 1 per 120 m²). | Max of BKK rooms-based (10 for the first 30 rooms, then 1 per 5 up to 100, then 1 per 10) and MR7 (1 per 10 m² of lobby plus 1 per 20 m² of in-hotel commercial) | 1 per 60 m² of **net** office area (excluding toilets and lifts); 1 per 120 m² for a large building; the larger applies | BKK ข้อ 83–85; MR7 ข้อ 3 [P] |
| Room or unit minimum | Unit ≥ 20 m² | Bedroom ≥ 8 m², narrow side ≥ 2.5 m | — | MR55 ข้อ 19, 20 [P] |
| EIA | ≥ 80 units or ≥ 4,000 m² | ≥ 80 rooms or ≥ 4,000 m² [S] | Possibly ≥ 10,000 m² for a high-rise office (ลำดับ 27.3, unverified, G-14) | MNRE 2566, 2568 |
| Other | — | Hotel Act licence (G-15, not modelled) | — | |

**Podium shops and F&B, for any type:**
- **ย.10 commercial cap:** commercial operating area over 5,000 m² needs ROW ≥ 12 m or a station; over 10,000 m² needs ROW ≥ 16 m or a station (ข้อ 17(9)).
- **Retail ordinance 2548, Area 3 (all of ย.10-8):**
  - supermarket-type daily-goods retail of 300 m² or more is banned;
  - 300–1,000 m² is allowed only on a road of 30 m or more, with a 50 m front setback, at least 500 m from temples, schools and hospitals, and with traffic and kerb approvals.

  Only plots fronting **Sukhumvit** (31 m, the zone's south boundary) can clear the 30 m road test. Pridi Banomyong (29.3 m) and Thong Lo (24 m) can't. *Corrected: an earlier draft said no road in ย.10-8 reaches 30 m.* **In practice the podium can be restaurants, cafés and specialty shops. A supermarket is possible only on Sukhumvit, under strict conditions** (I-22).
- **2568 EIA amendment:** a high-rise, or a building of 10,000 m² or more, used for retail, department store or mall purposes needs an EIA (Baker McKenzie [S]).

**How the type changes the geometry:**
- 10% instead of 30% open space lifts the coverage cap from 70% to 90% of the plot. The plan OSR and the 6 m high-rise ring usually bind first, though.
- Parking rates change podium size. An office needs about twice a condo's parking per m².
- Everything else in the envelope is identical, which is why one engine serves every type.

---

## 15. Irregular plots

Real plots are rarely rectangles. The tool's geometry follows the **wording of each rule**, so it works on any shape. It never offsets edges in parallel, which breaks on concave corners, narrow necks and angled roads.

### 15.1 How each rule measures, and the geometry that matches

| Rule | Legal wording | Geometry used |
|---|---|---|
| Boundary clearances (E-2), high-rise 6 m (MR33 ข้อ 4) | "ห่างจากเขตที่ดิน" (distance from the land boundary) | Shortest distance. Buildable area = plot − buffer(neighbour edges, d). A buffer (Minkowski sum) is exact on concave corners. |
| Road building line from the centre (E-1) | "ห่างจากกึ่งกลางถนนสาธารณะ" | buffer(**BMA centreline**, d) ∩ plot. Uses the real centreline, so it is correct when the plot edge isn't parallel to the road or the road curves. |
| Road building line from the edge (E-1) | "ห่างจากเขตถนนสาธารณะ" | buffer(ROW edge = centreline offset by ROW/2, d) ∩ plot |
| Height vs road (E-4) | "วัดจากจุดนั้นไปตั้งฉากกับแนวเขตด้านตรงข้ามของถนน" | Far edge = centreline offset ROW/2 to the far side. H(x) ≤ 2·dist(x, far edge). This distance field works for angled and curved roads. Each floor plate is cut by the band where 2·dist ≥ floor top + parapet. |
| Frontage ≥ 12 m (G-3) or *F* (G-2) | "ด้านหนึ่งด้านใดของที่ดินยาวไม่น้อยกว่า … ติดถนน" | The longest **continuous** run of plot boundary lying within ε = 0.5 m of the ROW edge. Separate runs don't add up. |
| High-rise access strip (G-3) | "ต้องมีความกว้างไม่น้อยกว่า 12.00 เมตร ยาวต่อเนื่องกันโดยตลอดจนถึงบริเวณที่ตั้งอาคาร" | Erode the plot by 6 m. The eroded region must **connect** the frontage run to the footprint. This catches flag lots and narrow necks. |
| Corner chamfer (MR55 ข้อ 5, BKK ข้อ 51) | 4 m cut at road corners with an angle under 135° | `cornerChamfer()`: legs = 4 / (2·sin(θ/2)). The building is excluded from the cut when both roads are 3–8 m (TV-12). |
| Several title deeds (MR33 definition) | "หนังสือสำคัญแสดงสิทธิในที่ดินฉบับเดียวหรือหลายฉบับซึ่งเป็นที่ดินที่ติดต่อกัน" | Union of contiguous parcels. Non-contiguous parcels are separate sites. |
| Front space (BKK ข้อ 53) | Road-facing building line within 20 m and longer than perimeter / 8 | Computed from the footprint polygon |
| FAR denominator | Land in the permit (deed) | Deed area if entered, otherwise drawn area (I-25) |

### 15.2 Awkward shapes: what the engine does

| Shape | Effect | Engine behaviour |
|---|---|---|
| L, T or U shape | Setbacks can split the buildable area into pieces | The engine keeps every piece. Designs use the largest. Parts under 4 m wide are dropped (I-26). |
| Flag lot (narrow neck to the road) | Neck under 12 m wide means no high-rise | Access-strip connectivity test (G-3) |
| Long, narrow plot | Clearances can leave nothing | Explains which rule removed the area |
| Triangle or acute corners | Chamfers, and sliver loss at acute angles | Chamfer plus sliver rule |
| Edge on a curved road | Setback and sky plane follow the curve | Centreline-based buffers and distance field |
| Corner plot | Two roads; the governing road for height can change | `governingRoadForHeight` (MR55 ข้อ 45/46) |
| Plot crossing a road, a zone boundary or a canal | Not one site, or not one zone | Reject with a reason (I-18). Canal edges use E-3. |
| Self-intersecting drawing | Invalid | Reject before computing |

### 15.3 Getting the real outline into the tool

1. **Draw on the map.** BMA building footprints and road centrelines are shown, so fence lines can be traced against buildings and kerbs.
2. **Paste deed corner coordinates (UTM 47N).** The user **must** pick the datum:
   - WGS84 (EPSG:32647) for newer surveys;
   - Indian 1975 (EPSG:24047) for older ones.

   The two differ by hundreds of metres, and the BMA itself publishes index maps in both. This will be checked with proj4 at build time.
3. **Import GeoJSON or KML.**

Land-department parcel data isn't public. The BMA server's `BMA_Parcel` and `DOL` folders list no public services, and LandsMaps isn't open data. So the tool can't snap to the official cadastre. This is stated in the write-up as a limitation.

---

## 16. Sources

**Primary texts** (all files are in `research/sources/`):
- ASA law index: https://asa.or.th/laws-and-regulations/cba/ and https://asa.or.th/mr-cp/ (accessed 2026-12-08).
- 2013 plan and annexes:
  - http://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf
  - `…/mr56-bma-blocks%26roads.pdf`
  - `…/mr56-bma-landuse.pdf` (zone map, not downloaded)
- 2569 amending ordinance: https://download.asa.or.th/03media/04law/cpa/bb69-bma.pdf
- City Planning Act 2562: http://download.asa.or.th/03media/04law/cpa/cpa62.pdf
- Building Control Act (consolidated): http://download.asa.or.th/03media/04law/cba/cba22-upd60.pdf
- MR 33, consolidated to No. 69: `…/cba/mr/mr35-33-upd69.pdf`. MR 69: `…/cba/mr/mr64-69.pdf`.
- MR 55, consolidated to No. 68: `…/cba/mr/mr43-55-upd68(bm).pdf`. MR 66: `…/mr59-66.pdf`. MR 68: `…/mr63-68.pdf`.
- MR 7, consolidated to No. 64: `…/cba/mr/mr17-07-upd64.pdf`
- BMA Building Control Ordinance 2544: `…/cba/bb/bb44-03.pdf`

**Status of the draft plan:**
- https://plan4bangkok.com/process/ (90-day display, 10 Aug – 9 Nov 2569)
- [Thansettakij](https://www.thansettakij.com/real-estate/659134)
- [Siam Rath](https://siamrath.co.th/quality-of-life/news/101784)
- [thailand-construction.com](https://thailand-construction.com/thailand-consumers-council-warns-bangkok-draft-plan-cuts-5-water-retention-sites-as-objections-close-9-november-2026/)

**EIA:**
- https://asa.or.th/laws/news20250801/ (No. 2, 2568)
- https://www.onep.go.th/wp-content/uploads/2025/09/eia-people-handbook-rev5.pdf
- https://www.too-architects.com/th/ideas/eia-and-buildings-required-to-prepare-an-environmental-impact-assessment-report
