# Plot Envelope Tool (Bangkok ย.10-8) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static browser tool. A developer draws any plot in Bangkok zone ย.10-8 on Google's photorealistic 3D city, confirms its roads, picks a building type, and instantly sees:
- the rules that apply;
- the allowed space floor by floor;
- two adaptive legal designs, with per-floor areas and pass/fail checks;
- a shareable link, a printable summary and a CSV export.

**Architecture:**
- A pure TypeScript engine (`src/engine/`) computes everything from one serialisable state: `evaluate(state, cityData) → Evaluation`. Its rules come only from the tested rubric, which moves from `research/rubric/` into the engine.
- A React shell (`src/ui/`) and a CesiumJS map layer (`src/map/`) render the `Evaluation` and write user actions back into the state store.
- BMA city data is a bundled snapshot. Google Photorealistic 3D Tiles provide the context, with BMA buildings as the fallback.

**Tech Stack:**
- vite@8, react@19, typescript (as scaffolded by Vite), zustand@5;
- cesium@1.148.1 with vite-plugin-static-copy@4.1.1 (`CESIUM_BASE_URL`);
- clipper2-ts@3.0.0 (BSL-1.0), proj4@2.23.0, lz-string@1.5.0;
- vitest@5, @playwright/test@1.65.

**Spec:** [docs/superpowers/specs/2026-12-08-plot-envelope-tool-design.md](../specs/2026-12-08-plot-envelope-tool-design.md). Rules come from [research/bangkok-condo-rules.md](../../../research/bangkok-condo-rules.md).

## Global Constraints

- **Determinism:** `evaluate(state, data)` is pure. No `Math.random`, no clock, no DOM, no network in `src/engine/`. Same input, same output, byte for byte.
- **Coordinates:** state stores WGS84 `[lon, lat]`. All computation is in metres in **EPSG:32647**. Deed input also accepts **EPSG:24047** (Indian 1975 / UTM 47N).
- **Clipper2:** integer scale is **1000 per metre** (1 mm).
- **Single source of rules:** all legal numbers come from `src/engine/rules/rubric.ts`. Never hard-code a legal threshold elsewhere.
- **Road-width margin:** `NEAR_THRESHOLD_M = 2.0`. "Not sure" runs at W and W − 2.0 m.
- **Estimates never gate:** only `surveyed`, `bma-register` or a user-entered `public` width can feed a gate.
- **Defaults (spec 6.4):**
  - condo: 45 m² units, 75% sellable, 2.85 m typical;
  - hotel: 35 m² rooms, 65%, 3.1 m, lobby 200 m²;
  - office: 80% net, 3.8 m;
  - shared: ground 3.5 m (low-rise) or 4.5 m (tower), parking floor 2.85 m, parapet 1.2 m, 30 m² per parking space, shops 0, supermarket 0, fire lane permeable = false.
- **Controls:**
  - floors: integer, up to legal max + 5;
  - tower position: 0–1, step 0.05;
  - tower depth: 12–30 m, step 1 m, default 20;
  - podium floors: integer.
- **Plot validation:** ≥ 3 corners, not self-intersecting, ≥ 50 m², entirely inside ย.10-8, not crossing a register road's ROW band or a water polygon.
- **Frontage detection:** edge midpoint within ROW/2 + 1.5 m of the centreline and ≤ 20° from parallel.
- **Performance:** `evaluate()` ≤ 30 ms for 40 storeys on a mid-range laptop (×2 with "not sure").
- **Google key:** read only from `import.meta.env.VITE_GOOGLE_MAPS_API_KEY` (`.env.local`, git-ignored). The Google logo and credits must stay visible.
- **Attribution:** BMA CPUD is credited on screen and in print.
- **Copy:** plain English first, then the clause in brackets, e.g. "Height vs road (BKK ข้อ 49)". Areas are in m² with rai-ngan-wah alongside for land.
- **Browsers:** desktop Chrome, Edge, Firefox and Safari. Phones get a read-only "best on a laptop" notice.
- **Public repo hygiene:** `.env.local`, `assignment-brief.md` (contains the confidential brief and an email address), `.superpowers/` and `node_modules/` are git-ignored.

## Review Focus

These five cases aren't covered by other tasks' tests but are the ones most likely to hurt a real user. Each gets its own test in the owning task.

1. **A plot drawn partly outside ย.10-8 or across a road.** Expect a plain rejection naming the neighbouring zone or road and marking the spot, not a computed result. *Tests:* Task 7, `rejects plot crossing zone boundary with neighbour name` and `rejects plot crossing a road band`.
2. **A plot where setbacks leave nothing buildable** (e.g. 6 × 30 m). Expect a "nothing buildable" banner naming the rule, with designs empty but present, and no crash. *Test:* Task 11, `tiny strip plot yields nothing-buildable banner and empty designs`.
3. **A shared link that is old, truncated or hand-edited.** Expect the app to open with defaults and a notice, never a white screen. *Test:* Task 12, `corrupt or future-version hash falls back to defaults with notice`.
4. **Google tiles failing mid-session** (bad key, quota, offline). Expect the BMA building fallback and banner, with everything else working. *Test:* Task 13 e2e, `invalid key shows fallback banner and BMA buildings`.
5. **Switching building type after tweaking controls.** Expect floors and position kept but clamped to the new legal range, type inputs reset, and no red floors unless still over. *Test:* Task 11, `switching type clamps controls into the new legal range`.

---

## File structure

```
package.json · vite.config.ts · tsconfig.json · vitest.config.ts · playwright.config.ts · index.html
.gitignore · .env.example · README.md
scripts/snapshot-bma.mjs                 BMA ArcGIS → public/data snapshot (run once, output committed)
public/data/{zones,roads,plan_roads,buildings,overlays,water}.geojson · PROVENANCE.md
src/engine/types.ts                      XY, Ring, Polygon, MultiPolygon, LonLat
src/engine/rules/rubric.ts (+.test.ts)   moved from research/rubric (unchanged API + additions)
src/engine/geometry/frames.ts            proj4 transforms
src/engine/geometry/clip.ts              Clipper2 wrappers (offset/union/difference/intersection/open)
src/engine/geometry/measure.ts           area, perimeter, distance to polyline, angles, self-intersection
src/engine/geometry/fit.ts               frontage runs, aligned rectangle fit, erosion connectivity, chamfer polygon
src/engine/data/cityData.ts              CityData types + loader (GeoJSON lon/lat → XY)
src/engine/site/{validate,frontage,roads,site}.ts
src/engine/envelope/{storeys,allowed}.ts
src/engine/designs/{parking,lowrise,tower,strategy,best}.ts
src/engine/checks/{checkDesign,attribution,headline,banners,playthrough}.ts
src/engine/evaluate.ts
src/state/{schema,defaults,url,csv,store}.ts
src/map/{viewer,tiles,fallback,camera,drawTool,toCesium,plotLayer,floorsLayer,overlayLayer}.ts · callout.tsx
src/ui/{App,TopBar,StepRail,StepPlot,StepRoads,StepBuilding,StepShape,Headline,Drawer,FloorsTable,RulesList,Compare,Playthrough,Banners,PrintSummary}.tsx · copy.ts · styles.css
src/data/samplePlots.ts
tests/e2e/*.spec.ts
```

Each engine file has a sibling `*.test.ts` (Vitest).

---

### Task 1: Scaffold, git, and move the rubric

**Files:**
- Create: `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/ui/App.tsx` (placeholder), `.gitignore`, `.env.example`
- Move: `research/rubric/rubric.ts` → `src/engine/rules/rubric.ts`, and `research/rubric/rubric.test.ts` → `src/engine/rules/rubric.test.ts` (converted to Vitest)
- Modify: `research/bangkok-condo-rules.md` (section 7 note and links point to `src/engine/rules/rubric.ts`)

**Interfaces:**
- Produces: `npm test` (vitest run), `npm run typecheck` (`tsc --noEmit`), `npm run build`, `npm run dev`.
- Produces: the rubric API exactly as in research §7, imported from `src/engine/rules/rubric.ts`.

- [ ] **Step 1:** `git init` at `D:/General Machines`. Scaffold with `npm create vite@latest . -- --template react-ts` (keep the existing folders). Install `cesium@1.148.1 vite-plugin-static-copy@4.1.1 clipper2-ts@3.0.0 proj4@2.23.0 lz-string@1.5.0 zustand@5` and dev `vitest@5 @playwright/test@1.65`.
- [ ] **Step 2:** Configure `vite.config.ts`:
  - static-copy `node_modules/cesium/Build/Cesium/{Workers,ThirdParty,Assets,Widgets}` to `cesiumStatic`;
  - `define: { CESIUM_BASE_URL: JSON.stringify('/cesiumStatic') }`.

  Write `.gitignore` with: `node_modules/ dist/ .env.local .superpowers/ assignment-brief.md test-results/ playwright-report/`. Write `.env.example` with `VITE_GOOGLE_MAPS_API_KEY=`.
- [ ] **Step 3:** `git mv` the rubric files. Convert the test file from `node:test`/`assert` to Vitest. Keep every test name and every asserted number.
- [ ] **Step 4:** Run `npm test`. Expected: 17 passed.
- [ ] **Step 5:** Run `npm run typecheck && npm run build`. Expected: both exit 0.
- [ ] **Step 6:** Commit.

```bash
git add -A && git commit -m "chore: scaffold Vite/React/Cesium app, move tested rubric into engine"
```

### Task 2: Rubric updates the design requires

**Files:**
- Modify: `src/engine/rules/rubric.ts`, `src/engine/rules/rubric.test.ts`

**Interfaces:**
- Produces: `NEAR_THRESHOLD_M = 2.0` (exported).
- Produces: `rulesFor(use: BuildingUse): { openSpaceResidential: boolean; publicBuilding: boolean; unitLabel: 'units'|'rooms'|'net m²' }`.

- [ ] **Step 1: Update TV-11 and add tests.**

```ts
test('TV-11b 2 m margin flags 11.9 m and 12.0 m near the 10/12 m thresholds', () => {
  expect(resolveRoadWidth({ bmaRegister_m: 11.9, bmaSurface_m: 9 }).warnings.some(w => w.includes('10 m'))).toBe(true);
  expect(resolveRoadWidth({ bmaRegister_m: 24, bmaSurface_m: 18 }).warnings).toHaveLength(0);
});
test('rulesFor maps types', () => {
  expect(rulesFor('apartment')).toEqual({ openSpaceResidential: true, publicBuilding: false, unitLabel: 'units' });
  expect(rulesFor('hotel')).toEqual({ openSpaceResidential: false, publicBuilding: true, unitLabel: 'rooms' });
  expect(rulesFor('office')).toEqual({ openSpaceResidential: false, publicBuilding: false, unitLabel: 'net m²' });
});
```

  In TV-11, change the Soi Ekkamai 4 expectation to `warnings.length === 3`: paved width, plus both the 10 m and 12 m thresholds within 2 m.
- [ ] **Step 2:** Run `npm test -- rubric`. Expected: the new tests FAIL.
- [ ] **Step 3:** Export `NEAR_THRESHOLD_M` and set it to 2.0. Add `rulesFor` (I-20, I-21).
- [ ] **Step 4:** Run `npm test -- rubric`. Expected: all pass.
- [ ] **Step 5:** Commit: `feat(rules): 2 m survey margin and type rule map`.

### Task 3: Coordinate frames and measurements

**Files:**
- Create: `src/engine/types.ts`, `src/engine/geometry/frames.ts`, `src/engine/geometry/measure.ts`, and tests

**Interfaces:**
- Produces, in `types.ts`:

```ts
export type LonLat = [number, number]; export type XY = [number, number];
export type Ring = XY[];                      // open ring (no repeated closing point), outer CCW
export type Polygon = Ring[];                 // [outer, ...holes]
export type MultiPolygon = Polygon[];
```

- Produces, in `frames.ts`:
  - `toUTM(p: LonLat): XY` (EPSG:32647);
  - `toLonLat(p: XY): LonLat`;
  - `fromIndian1975UTM(p: XY): XY` (EPSG:24047 → 32647).
- Produces, in `measure.ts`:
  - `area(poly: Polygon | MultiPolygon): number`;
  - `perimeter(ring: Ring): number`;
  - `distToPolyline(p: XY, line: XY[]): number`;
  - `angleBetween(a: [XY, XY], b: [XY, XY]): number` (degrees, 0–90, direction-agnostic);
  - `isSelfIntersecting(ring: Ring): boolean`.

- [ ] **Step 1: Failing tests**, with values from the BMA polygon and textbook geometry:

```ts
test('round-trips ย.10-8 bbox corner', () => {
  const xy = toUTM([100.5794, 13.7144]);
  expect(xy[0]).toBeCloseTo(670_000, -4); expect(xy[1]).toBeCloseTo(1_516_700, -4);   // zone 47N magnitude
  const back = toLonLat(xy); expect(back[0]).toBeCloseTo(100.5794, 7); expect(back[1]).toBeCloseTo(13.7144, 7);
});
test('Indian 1975 to WGS84 shift is hundreds of metres', () => {
  const p: XY = [670_000, 1_516_700]; const q = fromIndian1975UTM(p);
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]); expect(d).toBeGreaterThan(100); expect(d).toBeLessThan(1000);
});
test('area of 40×40 square is 1600; L-shape 1200', () => { /* square and L ring */ });
test('distToPolyline perpendicular and endpoint cases', () => { /* (0,5) to x-axis = 5; (−3,4) to segment [0,0]-[10,0] = 5 */ });
test('isSelfIntersecting detects bow-tie', () => { /* [[0,0],[10,10],[10,0],[0,10]] → true; square → false */ });
```

- [ ] **Step 2:** Run `npm test -- geometry`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement with proj4 definitions for EPSG:32647 and EPSG:24047. The Indian 1975 definition uses `+towgs84=` from EPSG for Thailand. Shoelace area, holes subtracted.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(geometry): frames and measurements`.

### Task 4: Polygon operations (Clipper2)

**Files:**
- Create: `src/engine/geometry/clip.ts` and test

**Interfaces:**
- Produces:
  - `union(a: MultiPolygon, b: MultiPolygon): MultiPolygon`;
  - `difference(a, b)`;
  - `intersection(a, b)`;
  - `offset(poly: MultiPolygon, d: number): MultiPolygon` (d < 0 insets; miter join, limit 2);
  - `bufferSegment(a: XY, b: XY, d: number): MultiPolygon` (round ends);
  - `bufferPolyline(line: XY[], d: number): MultiPolygon`;
  - `openMorph(poly: MultiPolygon, r: number): MultiPolygon` (inset r then outset r; removes parts narrower than 2r);
  - `halfPlaneBand(line: XY[], minDist: number, side: 'left'|'right', extent: number): MultiPolygon` (the region on `side` at distance ≥ minDist from `line`, clipped to an `extent` box).
- All operations are at scale 1000 (Global Constraints). Results are normalised: outer rings CCW, holes CW, empty → `[]`.

- [ ] **Step 1: Failing tests.**

```ts
test('L-shaped plot minus 3 m buffer of every edge keeps concave corner exact', () => {
  // L = 40×40 minus top-right 20×20; buffer each edge by 3 m, subtract
  const r = difference([L], unionAll(edges(L).map(([a,b]) => bufferSegment(a, b, 3))));
  expect(area(r)).toBeCloseTo(34*34 - 17*17, 0);      // 867 m²: concave corner handled
});
test('openMorph(…, 2) removes a 3 m wide sliver but keeps a 5 m one', () => {});
test('offset inset of 40×40 by 0.515 m gives 1520.4 m² ± 0.5', () => {});
test('halfPlaneBand from x-axis, min 4 m, left side', () => { /* intersect with 40×40 at y∈[0,40] → 40×36 */ });
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement on `clipper2-ts`. First confirm its function names (Union/Difference/Intersect/InflatePaths, Path64) in the package README, and keep that knowledge inside this file.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(geometry): clipper2 polygon ops`.

### Task 5: Plot-shape analysis

**Files:**
- Create: `src/engine/geometry/fit.ts` and test

**Interfaces:**
- Produces:
  - `frontageRuns(ring: Ring, centreline: XY[][], rowM: number): { edgeIdx: number[]; lengthM: number }[]`. Uses the tolerances in Global Constraints. Consecutive qualifying edges are merged, and runs are sorted longest first.
  - `fitAlignedRect(area: MultiPolygon, axis: XY /*unit, along frontage*/, depthMax: number, posT: number, step = 0.5): Ring | null`. Finds the largest rectangle aligned to `axis`, with depth (perpendicular) ≤ depthMax, whose centre sits at fraction `posT` from back (0) to front (1) of the area's extent along the normal. Ties go to the larger area, then the centre nearest `posT`.
  - `accessCorridorOK(plot: Polygon, frontageEdges: [XY, XY][], footprint: MultiPolygon, widthM = 12): boolean`. Erodes the plot by widthM/2 and checks that the eroded region touches buffer(frontage, widthM/2 + 0.01) and connects to the footprint.
  - `chamferTriangle(ring: Ring, vertexIdx: number, legM: number): Ring`.

- [ ] **Step 1: Failing tests.**

```ts
test('frontageRuns: 40 m edge on a road centreline 6 m away with ROW 12', () => { /* one run, 40 m */ });
test('frontageRuns: two edges on the same road separated by a notch are two runs; longest first', () => {});
test('frontageRuns: edge at 30° to the road is not frontage', () => {});
test('fitAlignedRect in 28×28 square, depth 20, posT 0 sits at the back', () => { /* rect 28×20 touching back edge */ });
test('fitAlignedRect returns null when the area is narrower than 4 m', () => {});
test('accessCorridorOK: flag lot with 10 m neck fails, 14 m neck passes', () => {});
test('chamferTriangle at a 90° corner with leg 2.828 has area 4.0', () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `fitAlignedRect` as a deterministic grid search:
  - rotate into the axis frame;
  - for each depth start on a 0.5 m grid within the allowed window around posT, take the depth band;
  - the band ∩ area's widest continuous width gives the rectangle;
  - keep the best, applying the tie rules above.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(geometry): frontage runs, rectangle fit, access corridor, chamfer`.

### Task 6: BMA data snapshot and loader

**Files:**
- Create: `scripts/snapshot-bma.mjs`, `public/data/*.geojson`, `public/data/PROVENANCE.md`, `src/engine/data/cityData.ts` and test (with a small fixture in `src/engine/data/__fixtures__/`)

**Interfaces:**
- Produces:

```ts
export interface RoadRecord { id: string; name: string; centreline: XY[][]; registerRowM: number; surfaceM: number | null; planAnnexRowM?: number; layer: 0 | 1 }
export interface CityData { zone: Polygon; zoneName: 'ย.๑๐-๘'; neighbourZones: { name: string; poly: Polygon }[]; roads: RoadRecord[];
  buildings: { poly: Polygon; heightM: number; name?: string }[]; overlays: { name: string; poly: Polygon }[]; water: Polygon[] }
export function loadCityData(geo: Record<'zones'|'roads'|'plan_roads'|'buildings'|'overlays'|'water', unknown>): CityData
```

- [ ] **Step 1:** Write `scripts/snapshot-bma.mjs`. It reuses `research/experiments/arcgis_polygon_query.py` logic in Node and queries, within ย.10-8 buffered by 300 m (WGS84 output):
  - zoning layer `GI_Platform/BMAGI_Planing/MapServer/1` (OBJECTID 179 plus neighbours);
  - roads `ROAD/ROAD_BMA/MapServer/0` and `/1`;
  - buildings `EXTERNAL/BUILDING/FeatureServer/0`;
  - overlays `…/BMAGI_Planing/MapServer/2`;
  - water `Basemap_Service/CPUD_Basemap_2568/FeatureServer/11`.

  `plan_roads.json` is hand-written: `[{ "road": "ซอยเอกมัย 12 (ซอยเจริญใจ)", "planRoad": "ข 49", "rowM": 16 }]`. `PROVENANCE.md` lists the service URLs, query date, field meanings and attribution.
- [ ] **Step 2:** Run `node scripts/snapshot-bma.mjs`. Expected: the console reports counts of roughly 1 zone and more than 4 neighbours, more than 36 roads, more than 8,424 buildings, and 2 overlays. The files are written.
- [ ] **Step 3: Failing loader test on the fixture.**

```ts
test('loads fixture: zone area ≈ 2,237,131 m² ± 1%, joins plan annex ROW onto ซอยเอกมัย 12', () => {
  const d = loadCityData(fixture);
  expect(area(d.zone)).toBeGreaterThan(2_214_000); expect(area(d.zone)).toBeLessThan(2_260_000);
  expect(d.roads.find(r => r.name.includes('เอกมัย 12'))?.planAnnexRowM).toBe(16);
});
```

- [ ] **Step 4:** Implement `loadCityData`: project to XY, normalise ring orientation, and join `plan_roads` by road name.
- [ ] **Step 5:** Run `npm test -- cityData`. Expected: PASS.
- [ ] **Step 6:** Commit, with the snapshot output: `feat(data): BMA snapshot for ย.10-8 + 300 m with provenance`.

### Task 7: Site: validation, frontage, road resolution

**Files:**
- Create: `src/engine/site/{validate,frontage,roads,site}.ts` and tests

**Interfaces:**
- Consumes: Tasks 3–6, and the rubric (`resolveRoadWidth`, `governingRoadForHeight`).
- Produces:

```ts
export type RoadAnswer = { kind: 'register' } | { kind: 'survey'; rowM: number } | { kind: 'unsure' } | { kind: 'notPublic' } | { kind: 'public'; rowM: number };
export type PlotIssue = { code: 'too-few-points'|'self-intersecting'|'too-small'|'outside-zone'|'crosses-road'|'crosses-water'; message: string; at?: XY; name?: string };
export interface ResolvedRoad { road: RoadRecord; run: { edgeIdx: number[]; lengthM: number }; answer: RoadAnswer; width: ResolvedRoadWidth /* rubric */ }
export interface Site { plot: Polygon; areaM2: number; areaForFarM2: number; roads: ResolvedRoad[]; governing: ResolvedRoad | null;
  configuration: 'single'|'corner'|'between-two'; issues: PlotIssue[]; unregisteredEdges: number[] }
export function buildSite(plotLonLat: LonLat[], deedAreaM2: number | undefined, answers: Record<string, RoadAnswer>, data: CityData, rowOffsetM = 0): Site
```

  `rowOffsetM` (−2 for the "not sure" run) is subtracted from every road whose answer is `unsure`.

- [ ] **Step 1: Failing tests.** These include Review Focus 1.

```ts
test('rejects plot crossing zone boundary with neighbour name', () => { /* plot straddling ย.10-8 north edge → issue 'outside-zone', name 'ย.๙-…' */ });
test('rejects plot crossing a road band', () => { /* plot drawn over Soi Ekkamai 6 centreline → 'crosses-road', name contains 'เอกมัย 6' */ });
test('40×40 plot fronting Soi Ekkamai 6 resolves register 12.0 m with paved-width warning', () => {});
test('unsure answer with rowOffsetM −2 gives gate width 10.0', () => {});
test('Soi Charoen Chai plot: gates 10 m, setbacks 16 m, shift 3 m', () => {});
test('deed area overrides FAR area (I-25)', () => {});
test('edge near an unregistered lane is listed in unregisteredEdges and is not frontage unless answered public', () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement in this order: validation (stop if any issue) → frontage runs per road → width resolution per answer → governing road via the rubric, with configuration from the number of roads and the angle between runs (corner if > 45°, between-two if roughly parallel on opposite sides).
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(site): plot validation, frontage, road width resolution`.

### Task 8: Envelope per storey and regime

**Files:**
- Create: `src/engine/envelope/{storeys,allowed}.ts` and tests

**Interfaces:**
- Consumes: Site (Task 7); `roadSetbackFromBoundary_m`, `boundaryClearance_m`, `waterSetback_m`, `cornerChamfer` and `classifyBuilding` (rubric); clip and fit (Tasks 4–5).
- Produces:

```ts
export type Regime = 'low-rise' | 'high-rise';
export interface StoreySpec { index: number; bottomM: number; topM: number }        // index 1 = ground; basements −1, −2…
export interface HeightInputs { groundM: number; typicalM: number; parkingM: number; parapetM: number }
export function storeySpecs(n: number, uses: ('parking'|'other')[], h: HeightInputs): StoreySpec[]
export type Cut = 'E-1' | 'E-2' | 'E-3' | 'CHAMFER' | 'E-4' | 'SLIVER';
export interface AllowedStorey { storey: StoreySpec; plate: MultiPolygon; areaM2: number; removed: Record<Cut, MultiPolygon>; removedM2: Record<Cut, number> }
export function allowedStoreys(site: Site, regime: Regime, storeys: StoreySpec[], buildingTopM: number): AllowedStorey[]
```

  Cuts are applied in the spec 6.10 order. `removed[cut]` is the area that cut took from that storey, which feeds attribution and the play-through.

- [ ] **Step 1: Failing tests.** Reproduce the rubric's TV-1 and TV-2 geometry on a 40 × 40 plot whose south edge fronts a straight road.

```ts
test('TV-1 low-rise, ROW 8: storey 1 plate 34×35=1190, storey 8 (top 22.8+1.2) plate 34×33=1122; E-4 cut on storey 8 = 68', () => {});
test('TV-2 high-rise, ROW 12, 3.2 m storeys: storeys 1–10 = 784, storey 11 = 778.4, storey 18 = 464.8', () => {});
test('L-shaped plot high-rise: plate equals L minus 6 m ring (exact concave corner)', () => {});
test('high-rise regime unavailable (returns [] with reason) when G-3 fails', () => {});
test('planned widening shifts the road edge 3 m into the plot for E-1/E-4 only', () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement per spec 7.3:
  - the far edge = governing centreline offset ROW/2 away from the plot;
  - the E-4 region = `halfPlaneBand(farEdge, H/2, sideTowardPlot)`;
  - `SLIVER` = `openMorph(plate, 2)`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(envelope): allowed plate per storey and regime with per-rule cuts`.

### Task 9: Parking solver and low-rise generator

**Files:**
- Create: `src/engine/designs/{parking,lowrise}.ts` and tests

**Interfaces:**
- Consumes: envelope (Task 8); `requiredParking`, `ZONES`, `rulesFor` (rubric).
- Produces:

```ts
export type StoreyUse = 'lobby'|'shops'|'parking'|'residential'|'hotel'|'office'|'basement-parking';
export interface DesignStorey { storey: StoreySpec; use: StoreyUse; plate: MultiPolygon; grossM2: number; sellableM2: number; units: number;
  limitedBy: string /* rule id, e.g. 'E-4' or 'A-1' */; status: 'ok' | 'over'; overRule?: string }
export interface DesignTotals { grossM2: number; sellableM2: number; units: number; parkingSpaces: number; parkingRequired: number;
  roofDeckM: number; topM: number; footprintM2: number; openSpaceM2: number; permeableNeededM2: number }
export interface TypeInputs { use: BuildingUse; unitSizeM2: number; sellableShare: number; lobbyM2: number; shopsM2: number; supermarketM2: number;
  m2PerSpace: number; parkingPlacement: 'podium'|'basement'; heights: HeightInputs; fireLanePermeable: boolean;
  bonuses: { rainwaterM3: number; greenLevel: 0|1|2|3|4; affordableM2: number; publicOpenSpaceM2: number } }
export function solveParking(storeys: DesignStorey[], t: TypeInputs, isLarge: boolean): { storeys: DesignStorey[]; spaces: number; required: number }
export function lowRiseDesign(site: Site, t: TypeInputs, floors: number | 'best'): { storeys: DesignStorey[]; basement: DesignStorey[]; totals: DesignTotals }
```

- [ ] **Step 1: Failing tests.** TV-1 numbers from the research.

```ts
test('TV-1 low-rise podium parking (condo defaults, lobby 0): 8 storeys of 1,120 (front edge ≈ 4.06 m from road), gross 8,960, 2 whole parking storeys = 74 spaces ≥ 56 required (⌈6,720/120⌉), residential 6,720, 112 units', () => {});
test('TV-1 front cut beats uniform inset: no storey plate < 1,120', () => {});
test('basement variant on ROW 8 caps total gross below 10,000: basement sized to spaces (not whole levels), top storey trimmed, residential ≈ 7,990 (±1), 67 spaces, total < 10,000', () => {});
test('hotel podium parking uses max(BKK rooms rule, MR7 lobby rule)', () => {});
test('coverage search satisfies A-5a, A-5b, A-3 and A-4 simultaneously (fire lane permeable off)', () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as follows.
  - **Footprint:** cut `allowed(1)` from the governing-road side by *s*, binary-searched to 0.01 m (spec 7.4).
  - **Storeys:** footprint ∩ allowed(k).
  - **Storey count:** the largest with roof deck < 23 m.
  - **Uses:** ground = lobby plus shops; then parking storeys from the bottom; the rest is the type's use.
  - **Podium solver:** the smallest *p* with capacity(*p*) ≥ required(remaining area), searched *p* = 0..N.
  - **Basement solver:** levels inside (plot − clearance), with total gross kept < 10,000 m² in the low-rise regime, solved by the arithmetic search in rubric `maxResidentialWithParking`.
  - **Units:** ⌊sellable / unit size⌋ per storey.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(designs): parking solver and low-rise generator`.

### Task 10: Tower generator, strategies and best search

**Files:**
- Create: `src/engine/designs/{tower,strategy,best}.ts` and tests

**Interfaces:**
- Consumes: Tasks 5, 8, 9; `ruleHighRiseSiteFrontage`, `capacitySummary` (rubric).
- Produces:

```ts
export type Strategy = 'tower-podium' | 'lowrise-podium' | 'lowrise-basement';
export interface DesignControls { floors?: number; towerPos?: number; towerDepthM?: number; podiumFloors?: number }   // undefined = best
export interface Design { id: 'A'|'B'; strategy: Strategy; regime: Regime; storeys: DesignStorey[]; basement: DesignStorey[]; totals: DesignTotals;
  controls: Required<DesignControls>; best: Required<DesignControls>; legalRange: { floors: [number, number]; podiumFloors?: [number, number] };
  notes: string[] /* e.g. 'tower clamped to nearest position that fits' */ }
export function towerDesign(site: Site, t: TypeInputs, c: DesignControls): Omit<Design, 'id'>
export function pickStrategies(site: Site): [Strategy, Strategy]          // spec D12
export function bestControls(site: Site, strategy: Strategy, t: TypeInputs): Required<DesignControls>
export function trimTopStorey(storeys: DesignStorey[], capM2: number, axisFront: XY): DesignStorey[]
```

- [ ] **Step 1: Failing tests.**

```ts
test('TV-2 stacking: 28 m deep rect, 3.2 m storeys, cap 12,800 → 18 storeys, storeys 1–17 sum 12,348, storey 18 trimmed to 452', () => {});
test('pickStrategies: ROW 12 with frontage 40 → [tower-podium, lowrise-podium]; ROW 8 → [lowrise-podium, lowrise-basement]', () => {});
test('podium plate stays inside the 6 m ring (fire lane, MR33 ข้อ 3)', () => {});
test('tower position 0 vs 1 changes storey heights allowed by E-4 (front position loses floors)', () => {});
test('position where the rect cannot fit is clamped to the nearest fitting position with a note', () => {});
test('bestControls is deterministic and prefers fewer floors on ties', () => {});
test('user floors above best: no trim, over-cap storeys status over with overRule A-1', () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as follows.
  - **Tower storeys:** `fitAlignedRect` on the allowed plate of the **top** storey at (posT, depth), then ∩ each storey's allowed plate.
  - **Podium storeys:** allowed ∩ (plot − 6 m ring), with the coverage front-cut.
  - **Best:** a grid search over the Global Constraints grid, ranked by legal gross, then fewer floors, then towerPos nearer 0. Then `trimTopStorey` against the binding cap from `capacitySummary`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(designs): tower generator, adaptive strategies, best search`.

### Task 11: Checks, attribution, headline, banners, play-through, `evaluate`

**Files:**
- Create: `src/engine/checks/{checkDesign,attribution,headline,banners,playthrough}.ts`, `src/engine/evaluate.ts` and tests
- Create: `src/engine/rules/ruleText.ts`. This is the single table of display text for every rule ID (G-1…G-4, E-1…E-7, A-1…A-11, CHAMFER, SLIVER), copied from research §5, §6 and §13–15: `{ id, plainEn, clause, quoteTh, glossEn }`. No legal numbers in it.

**Interfaces:**
- Consumes: everything above; `AppState` (Task 12, schema only; the schema is written in this task if Task 12 hasn't run yet).
- Produces:

```ts
export interface CheckGroups { gates: RuleResult[]; shape: RuleResult[]; totals: RuleResult[]; headsUp: RuleResult[] }
export interface Headline { maxGrossM2: number; count: number; countLabel: 'units'|'rooms'|'net m²'; bindingRuleId: string; bindingText: string; designId: 'A'|'B' }
export type BannerKind = 'regime-change'|'no-tower-road'|'nothing-buildable'|'split-plate'|'access-strip'|'tower-clamped'|'survey-required'|'outside-zone';
export interface Banner { kind: BannerKind; text: string }
export interface PlayStep { cut: Cut | 'A-3/A-5' | 'TOTALS'; title: string; quoteTh: string; plainEn: string; removedM2: number; removed: { storeyIndex: number; poly: MultiPolygon }[] }
export interface Evaluation { site: Site; designs: [Design, Design]; envelopes: [AllowedStorey[], AllowedStorey[]] /* per design's regime, for the glass layer */;
  checks: [CheckGroups, CheckGroups]; headline: Headline | null;
  banners: Banner[]; playthrough: PlayStep[]; alt?: Omit<Evaluation, 'alt'> /* "not sure" run at W − 2 m */ }
export function evaluate(state: AppState, data: CityData): Evaluation   // sets inputs.use = state.type before generating
export const ruleText: Record<string, { plainEn: string; clause: string; quoteTh: string; glossEn: string }>
```

- [ ] **Step 1: Failing tests.** These include Review Focus 2 and 5.

```ts
test('tiny strip plot yields nothing-buildable banner and empty designs', () => { /* 6×30 m plot */ });
test('switching type clamps controls into the new legal range', () => { /* condo floors 25 on ROW 12 → hotel; floors ≤ hotel max + 5, no 'over' storeys if within legal */ });
test('red floors: cumulative cap from the bottom; 23 m red on narrow soi names MR33 ข้อ 2', () => {});
test('regime-change banner when a low-rise on ROW 12 is pushed past 23 m, and storeys thin (6 m ring)', () => {});
test('totals row equals headline exactly for every sample plot', () => {});
test('unsure answer produces alt evaluation and survey-required banner; checklist uses the restrictive run', () => {});
test('evaluate is deterministic: identical JSON on repeat; 1 cm vertex nudge changes no storey by > 1%', () => {});
test('evaluate under 30 ms for a 40-storey tower (median of 20 runs)', () => {});
test('playthrough steps follow spec 6.10 order and removedM2 sums to plot·storeys − allowed', () => {});
test('property: 200 seeded random valid plots inside ย.10-8 — storeys inside plot, best designs pass all gates, no over storeys at best', () => {
  /* deterministic LCG seed 42 in the test only; random convex and concave polygons 400–4,000 m² placed inside the zone */
});
test('every rule id emitted by checkDesign has a ruleText entry', () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as follows.
  - `checkDesign` maps each rubric rule onto the design, grouped as in spec 6.7.
  - `attribution` picks the largest `removedM2` cut per storey; for over storeys, the cap rule.
  - `headline` uses `capacitySummary` on the better legal design.
  - `evaluate` composes buildSite → pickStrategies → designs (state controls, or best) → checks → headline → banners → play-through. It runs again with `rowOffsetM = −2` when any answer is `unsure`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(engine): checks, attribution, headline, banners, playthrough, evaluate`.

### Task 12: State: schema, defaults, URL, CSV, store

**Files:**
- Create: `src/state/{schema,defaults,url,csv,store}.ts` and tests

**Interfaces:**
- Produces:

```ts
export interface AppState { v: 1; plot: { lonlat: LonLat[]; deedAreaM2?: number } | null; roads: Record<string, RoadAnswer>;
  type: BuildingUse; inputs: TypeInputs; controls: { A: DesignControls; B: DesignControls };
  view: { design: 'A'|'B'|'compare'; drawer: 'floors'|'rules'; step: 1|2|3|4; playthrough?: number } }
export const defaultState: AppState                 // values from Global Constraints
export function defaultsFor(use: BuildingUse): Pick<TypeInputs, 'unitSizeM2'|'sellableShare'|'lobbyM2'|'heights'>
export function encodeState(s: AppState): string     // lz-string compressToEncodedURIComponent(JSON)
export function decodeState(h: string): { state: AppState; notice?: string }
export function toCSV(e: Evaluation): string         // header: design,floor,use,gross_m2,sellable_m2,units,top_m,limited_by,status
export const useStore: zustand store { state: AppState; evaluation: Evaluation | null; set(patch): void }   // evaluate scheduled once per animation frame, latest state wins
```

- [ ] **Step 1: Failing tests.** These include Review Focus 3.

```ts
test('encode/decode round-trips a full state', () => {});
test('corrupt or future-version hash falls back to defaults with notice', () => { /* 'xyz', v:2, truncated */ });
test('CSV has header and one row per storey per design, totals match', () => {});
test('store coalesces 10 rapid sets into one evaluate and keeps the last state', () => { /* fake rAF */ });
test('defaultsFor(hotel) = 35 m², 65%, lobby 200, typical 3.1', () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. The store calls `evaluate` with the snapshot from `loadCityData`, fetched once at start-up.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(state): schema, defaults, URL, CSV, store`.

### Task 13: App shell and Cesium viewer with Google tiles and fallback

**Files:**
- Create: `src/ui/{App,TopBar,StepRail,Drawer,Banners}.tsx`, `src/ui/styles.css`, `src/map/{viewer,tiles,fallback,camera}.ts`, `playwright.config.ts`, `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces:
  - `createViewer(el: HTMLElement): Viewer`: no ion, no base layer, globe hidden when tiles load;
  - `loadGoogleTiles(viewer, key): Promise<'google'|'fallback'>`;
  - `showFallback(viewer, data: CityData): void`: extruded BMA buildings plus OSM raster with attribution;
  - `cameraPreset(viewer, 'overhead'|'street'|'fit', target?: Polygon)`.
- Produces: the layout of spec 6.1, with the rail, top bar, map and drawer as empty shells wired to the store.

- [ ] **Step 1: Failing e2e test.** Covers Review Focus 4.

```ts
test('app shell renders rail, map canvas and drawer', async ({ page }) => { await page.goto('/'); await expect(page.locator('canvas')).toBeVisible(); await expect(page.getByText('1 Plot')).toBeVisible(); });
test('invalid key shows fallback banner and BMA buildings', async ({ page }) => { /* run with VITE_GOOGLE_MAPS_API_KEY=invalid → banner text 'Photorealistic city unavailable' */ });
test('Google and BMA attribution visible', async ({ page }) => {});
test('phone viewport shows read-only "best on a laptop" notice and hides editing controls', async ({ page }) => { /* setViewportSize 390×844 */ });
```

- [ ] **Step 2:** Run `npx playwright test shell`. Expected: FAIL.
- [ ] **Step 3:** Implement:
  - load the tiles with `createGooglePhotorealistic3DTileset` using the key from env;
  - on tileset error or a missing key → `showFallback`;
  - credits on screen;
  - lazy-import Cesium in `viewer.ts`;
  - `maximumScreenSpaceError` = 16.
- [ ] **Step 4:** Run e2e. Expected: PASS. Then check Google tiles manually with the real key in `.env.local`: Thong Lo is visible.
- [ ] **Step 5:** Commit: `feat(ui): app shell, Cesium viewer, Google tiles with BMA fallback`.

### Task 14: Step 1, plot input

**Files:**
- Create: `src/map/{drawTool,toCesium,plotLayer}.ts`, `src/ui/StepPlot.tsx`, `src/data/samplePlots.ts`, `tests/e2e/plot.spec.ts`

**Interfaces:**
- Produces:
  - `startDraw(viewer, onChange: (lonlat: LonLat[]) => void, baseHeightM: number): () => void`. Uses a top-down camera. Clicks are picked on the ellipsoid at `baseHeightM`, never on tiles. Vertices can be dragged and deleted with right-click.
  - `setPlotClipping(viewer, plot: LonLat[] | null, baseHeightM: number)`: a ClippingPolygonCollection on the tileset plus a ground fill polygon.
  - `samplePlots: { id: 'narrow-soi'|'thonglor-corner'|'flag-lot'; label: string; lonlat: LonLat[]; deedAreaM2?: number }[]`, chosen to the spec 6.2 criteria from the snapshot.
  - `sampleBaseHeight(viewer, at: LonLat): Promise<number>`. Uses `scene.sampleHeightMostDetailed` on the tileset with the clipping turned off first. In fallback mode it returns 0. Before any plot exists it samples at the camera centre (spec call 14). All design and envelope heights add this base.

- [ ] **Step 1: Failing e2e test.**

```ts
test('sample plot narrow-soi loads, shows area in m² and rai, enables step 2', async ({ page }) => {});
test('pasted Indian 1975 coordinates are converted and previewed before use', async ({ page }) => {});
test('plot crossing the zone shows the issue message naming the neighbour zone', async ({ page }) => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the step UI as in spec 6.2. Add a unit test (Vitest) that each sample plot passes `buildSite` validation, and that the narrow soi has ROW < 10, the corner ROW ≥ 18, and the flag lot fails `accessCorridorOK` at 12 m.
- [ ] **Step 4:** Run e2e and unit. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(ui): plot drawing, samples, deed area, coordinate paste, clipping`.

### Task 15: Step 2, road questions and chips

**Files:**
- Create: `src/ui/StepRoads.tsx`, `src/ui/copy.ts` (question templates), and extend `src/map/plotLayer.ts` (edge colours, chips); `tests/e2e/roads.spec.ts`

**Interfaces:**
- Consumes: `site.roads`, `site.unregisteredEdges`, rubric warnings.
- Produces: `RoadAnswer` writes into `state.roads[roadId]`. Copy templates follow spec 6.3 verbatim.

- [ ] **Step 1: Failing e2e test.**

```ts
test('question per road in frontage order with why-it-matters line when within 2 m of 10 m', async () => {});
test('Not sure shows two headline answers and survey-required badge', async () => {});
test('unregistered lane asks "Is this a public road?" and defaults to not frontage', async () => {});
test('after answering, chips appear on edges and reopen the question on click', async () => {});
test('plot on Soi Charoen Chai shows the planned 16 m road edge shifted 3 m with a note', async () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement spec 6.3:
  - questions are ordered by frontage length;
  - "Use / I have a survey / Not sure" buttons map to `RoadAnswer` kinds `register / survey / unsure`;
  - unregistered edges map to `notPublic` (default) or `public`;
  - each road edge is coloured by road, with a chip at its midpoint.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(ui): road questions, not-sure dual run, chips`.

### Task 16: Step 3, building inputs

**Files:**
- Create: `src/ui/StepBuilding.tsx`, `tests/e2e/building.spec.ts`

**Interfaces:**
- Consumes: `defaultsFor`, `rulesFor`.
- Produces: writes `state.type` and `state.inputs`. Switching type resets type inputs and keeps controls (the engine clamps them).

- [ ] **Step 1: Failing e2e test.**

```ts
test('type switch Condo→Hotel relabels unit size to room size and updates headline count label to rooms', async () => {});
test('Advanced: supermarket > 0 on a non-Sukhumvit plot shows G-4 fail with reason; on Sukhumvit shows condition checkboxes', async () => {});
test('bonus inputs collapsed by default; rainwater 48 m³ on 1 rai raises FAR limit by 7.5%', async () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as in spec 6.4: the type cards, the inputs table, and the collapsed bonuses and advanced sections.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(ui): building type and inputs`.

### Task 17: Step 4 shaping, 3D floors and the Floors table

**Files:**
- Create: `src/ui/{StepShape,Headline,FloorsTable}.tsx`, `src/map/{floorsLayer.ts,callout.tsx}`, `tests/e2e/shape.spec.ts`

**Interfaces:**
- Produces:
  - `renderDesign(viewer, design: Design, envelope: AllowedStorey[], baseHeightM: number, opts: { outline?: Design; selected?: number; hovered?: number })`. Draws one extruded primitive per storey plus glass envelope extrusions, and rebuilds only when the `design` reference changes.
  - The hover/select event bus links floors and table rows both ways.

- [ ] **Step 1: Failing e2e test.**

```ts
test('floors slider shows legal max mark; dragging past it turns storeys red with rule named in table and label', async () => {});
test('hover a storey in 3D highlights its table row and shows callout with gross, sellable, units, limited by', async () => {});
test('Reset to best restores best controls and clears red', async () => {});
test('identical storeys collapse in the table and totals row equals headline', async () => {});
test('Design A/B pills switch the rendered design and controls', async () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as in spec 6.5, 6.6 and 6.8. Animate legal-range marks with a CSS transition when they move.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(ui): shaping controls, 3D floors, callouts, floors table`.

### Task 18: Rules tab, rule overlays, banners

**Files:**
- Create: `src/ui/RulesList.tsx`, `src/map/overlayLayer.ts`, extend `src/ui/Banners.tsx`; `tests/e2e/rules.spec.ts`

**Interfaces:**
- Produces: `showRuleOverlay(viewer, ruleId: string, evaluation: Evaluation, designId: 'A'|'B'): () => void`. Draws, per rule:
  - E-1/E-2/E-3 strips;
  - the E-4 sloped plane (a 2:1 quad from the far edge);
  - the fire-lane ring;
  - chamfers;
  - the access corridor.

  It shows the per-floor cost from `removedM2`.

- [ ] **Step 1: Failing e2e test.**

```ts
test('rules grouped Gates/Shape/Totals/Heads-up with clause and expandable Thai quote', async () => {});
test('hovering "Height vs road" draws its plane and shows "removes N m²"', async () => {});
test('narrow-soi sample shows no-tower banner with the soi width', async () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement spec 6.7 and 6.11:
  - each row shows the status icon, `ruleText.plainEn`, value vs limit, the clause, and an expandable `quoteTh` with `glossEn`;
  - hovering a row calls `showRuleOverlay`, leaving it disposes the overlay;
  - banner texts follow spec 6.11 verbatim.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(ui): rules tab, rule overlays, banners`.

### Task 19: Compare view

**Files:**
- Create: `src/ui/Compare.tsx`, extend `src/ui/copy.ts` (scorecard templates, spec 6.9 verbatim); `tests/e2e/compare.spec.ts`

**Interfaces:**
- Consumes: `evaluation.designs`, and `renderDesign(..., { outline })`.

- [ ] **Step 1: Failing e2e test.**

```ts
test('corner sample (tower site) shows "Going high-rise gets you +X m² (+Y%)" with values from evaluation', async () => {});
test('narrow-soi sample shows the basement sentence', async () => {});
test('tap swaps which design is solid and which is outline', async () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement spec 6.9:
  - the sentence template is chosen by `strategy` (tower vs basement pair);
  - table rows in the spec's order;
  - one `renderDesign` call with the inactive design passed as `outline`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(ui): compare scorecard and outline view`.

### Task 20: "How we got here" play-through

**Files:**
- Create: `src/ui/Playthrough.tsx`; `tests/e2e/playthrough.spec.ts`

**Interfaces:**
- Consumes: `evaluation.playthrough`, `showRuleOverlay`.

- [ ] **Step 1: Failing e2e test.**

```ts
test('steps follow the fixed order and each shows quote and removed m²; Back/Next/Play work', async () => {});
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement: removed volumes in red, 2.5 s per step on Play.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(ui): rule-by-rule playthrough`.

### Task 21: Take-aways: link, print, CSV

**Files:**
- Create: `src/ui/PrintSummary.tsx`, extend `src/ui/TopBar.tsx`, add print styles to `src/ui/styles.css`; `tests/e2e/export.spec.ts`

**Interfaces:**
- Consumes: `encodeState`, `decodeState`, `toCSV`.
- The viewer is created with `contextOptions.webgl.preserveDrawingBuffer = true` so snapshots work.

- [ ] **Step 1: Failing e2e test.**

```ts
test('copy link then open it in a new page restores identical headline and controls', async () => {});
test('CSV download has expected header and row count', async () => {});
test('print view renders headline, both designs, scorecard, floor tables, rules and data footer', async () => { /* page.emulateMedia({ media: 'print' }) */ });
```

- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement as in spec 6.12, with the state in `location.hash`.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(ui): shareable link, print summary, CSV export`.

### Task 22: Deploy, README, final verification

**Files:**
- Create: `README.md`, covering:
  - what it does;
  - how to run it;
  - data sources and attribution;
  - the research and rubric links;
  - known limitations from research §9.
- Modify: `playwright.config.ts` (a `BASE_URL` override)

- [ ] **Step 1 (user action):** create a public GitHub repo and push. In Vercel, import the repo and set `VITE_GOOGLE_MAPS_API_KEY`. In Google Cloud, restrict the key to the Vercel domain plus `http://localhost:*/*` and the Map Tiles API.
- [ ] **Step 2:** Run `npm test && npm run typecheck && npm run build && npx playwright test`. Expected: all pass.
- [ ] **Step 3:** Run `BASE_URL=<vercel url> npx playwright test shell export`. Expected: PASS against the deployed site. Manually confirm photorealistic tiles on the deployed URL.
- [ ] **Step 4:** Commit and push: `docs: README; chore: deploy config`.
