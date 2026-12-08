# Plot Envelope Tool for Bangkok ย.10-8: Design

**Status:** draft for approval, 2026-12-08.
**Legal basis:** [research/bangkok-condo-rules.md](../../../research/bangkok-condo-rules.md) and the tested rubric [src/engine/rules/rubric.ts](../../../src/engine/rules/rubric.ts) (17/17 tests pass). Those two files are the single source of truth for every rule. This document never restates a rule's numbers except as an example.

---

## 1. Intent

**The developer's question:** a developer owns, or is considering, a plot in Bangkok and wants to know **how big, how tall, and what it could look like** before paying an architect. The answer depends on Thai-language rules scattered across a plan, ministerial regulations and BMA ordinances.

**Why it's being built:** this is the General Machines take-home. Reviewers judge four things:
1. **Thinking:** depth of domain research, and calls made under ambiguity.
2. **Working with AI.**
3. **Execution:** accurate, real site, live, finished. They *will try to break it*.
4. **Decisions and writing.**

**Success looks like this:** a reviewer opens the link and draws a plot of any shape in ย.10-8 on Google's photorealistic 3D city, then confirms the roads and picks a building type. Instantly they see:
- the most floor area allowed, and the rule that stops them getting more;
- every applicable rule with its Thai legal source;
- the allowed space, floor by floor;
- two legal designs, with a per-floor area breakdown and a pass/fail checklist.

Changing anything updates everything with no reload. Every number on screen can be traced to a clause or a stated assumption. Nothing they try produces a blank screen or a silently wrong number.

---

## 2. Goals, non-goals, anti-goals

**Goals**
- Scope is **zone ย.10, block ย.10-8 (Thong Lo – Ekkamai)**, using the official BMA polygon.
- **Building types:** Condo/Apartment (legally identical), Hotel, Office. All three use one engine.
- Plots of **any shape**, including concave, flag-shaped, corner and multi-road plots.
- **Floor-by-floor transparency:** for each floor, its use, gross area, sellable area, units or rooms, top height, and the rule that limited it.
- **Two legal designs that adapt to the site**, each shaped with a few plain controls that may be pushed past the legal limit to see rules bite.
- **Honesty about data:** road widths carry their source and uncertainty, and estimates never decide a legal gate.
- **Take-aways:** a shareable link, a printable one-page summary, and the floor table as CSV.

**Non-goals**
- Other zones or blocks.
- Construction cost or revenue.
- Unit floor plans.
- Multiple towers or free-form shapes.
- Facade design.
- Permit paperwork.
- Editing on mobile.
- A Thai-language interface (Thai legal text is quoted).

**Anti-goals** (failure even if it technically works)
- An illegal design presented as legal.
- A legal yes/no decided by an *estimated* number.
- A 3D tool a non-technical developer can't operate.
- Blank screens, frozen states or silent failures.
- Floor areas that don't add up to the headline.
- Hiding which rule binds.

---

## 3. Users and context

- **Developer (primary persona):** not technical and not a 3D user. Thinks in floor area, units, floors and rai. Uses a laptop.
- **Reviewer (real audience):** technical and adversarial. Will draw odd plots, push every control to its extremes, switch types mid-flow and reload pages.
- **Platform:** desktop browsers (Chrome, Edge, Safari, Firefox) on a 13-inch or larger laptop. On a phone the app opens read-only with a "best on a laptop" notice.

---

## 4. Constraints

- **Deadline:** submission by Wed 9 Dec 2026, 23:43 IST (server-enforced).
- **Rules:** come only from the research and rubric. The rubric is extended, never forked.
- **Determinism:** the result is a pure function of the app state (`evaluate(state) → result`). The same state always gives the same numbers and geometry.
- **Data:**
  - **Google Photorealistic 3D Tiles** via the Map Tiles API. The key is supplied by the user through `.env.local`, restricted to the Map Tiles API and to the deploy and localhost referrers.
  - **BMA GIS snapshot** (zoning, road register, buildings, overlays), bundled as static files with provenance.
  - **Attribution:** the Google logo and data credits must stay visible. Credit BMA CPUD for city data.
- **Hosting:** a static site on Vercel and a public GitHub repo. There is no backend.

---

## 5. Decisions and the approaches considered

| # | Decision | Chosen | Alternatives considered | Why |
|---|---|---|---|---|
| D1 | 3D site context | **Google Photorealistic 3D Tiles**, with BMA extruded buildings as an automatic fallback | BMA footprints and heights only, as plain blocks | The strongest "real site". The fallback keeps the app alive if the key or quota fails. |
| D2 | How designs are shaped | **C: generated designs plus bounded controls**. Controls can exceed the legal range, and failing floors go red. | A: generated only (always green). B: free 3D editing (too hard for non-technical users, fragile). | Shows rules biting, stays easy, and every state is valid geometry described by a few numbers. |
| D3 | Screen layout | **Step rail on the left (1 Plot → 2 Roads → 3 Building → 4 Shape), 3D in the centre, results drawer below, A · B · Compare in the top bar** | Map plus tabbed side panel; three columns | Guides a non-technical user. Slider, building and table are visible together. |
| D4 | Floor display in 3D | **Clean floor bands. Hover or click a floor for a callout, linked both ways to the table row.** Floors over the limit keep a red label. Allowed space is shown as glass. | Always-on floor ruler; flat stacking chart | Calm over the photoreal city; the table holds the detail. |
| D5 | Compare view | **Plain-language scorecard plus a single 3D view with the other design as an outline** (tap to swap) | Two linked 3D views; scorecard only | The decision in words, the bulk difference in 3D, one tileset in memory. |
| D6 | Road confirmation | **One plain-language question per road the first time through, then editable chips on the map. "Not sure" shows both results.** | Chips only; a form in the rail | Makes the road-width uncertainty usable by a non-expert. |
| D7 | Making rules visible | **Hover a rule to draw its shape and cost, plus a "How we got here" play-through that carves the space rule by rule** | "What if this rule didn't exist?" switches | Answers the brief's "each rule visibly changes it" and never shows an illegal building as an option. |
| D8 | Building types | **Condo/Apartment, Hotel, Office** | Condo only | The brief tests type changes, and hotel and office exercise different rules. |
| D9 | Plot input | **Top-down drawing, a deed-area box, three sample plots, and pasted deed coordinates (WGS84 or Indian 1975)** | Also GeoJSON/KML import | Developers have title deeds, not GIS files. |
| D10 | Take-aways | **Shareable link, printable summary, floor CSV** | A subset | Each is small, and together they make the result usable. |
| D11 | 3D engine | **CesiumJS** | three.js with 3d-tiles-renderer; deck.gl with MapLibre | Built-in Google tiles and **polygon clipping** to cut existing buildings out of the plot. |
| D12 | The design pair | **Adapts to the site.** ROW ≥ 10 m: A = tower on a podium, B = low-rise. ROW < 10 m: A = low-rise with in-building parking, B = low-rise with a basement. | A fixed pair | On narrow sois a tower is illegal, and the real question there is "is a basement worth it?" |

---

## 6. Screens and behaviour

### 6.1 Screen anatomy

```
┌───────────────────────────────────────────────────────────────────────────┐
│ Plot check · Thong Lo–Ekkamai (ย.10-8)    [A · …] [B · …] [Compare]  ⤓ ⧉ │
├──────────────┬────────────────────────────────────────────────────────────┤
│ 1 Plot ✓     │  ┌ Headline ─────────────────────────────────┐             │
│ 2 Roads ✓    │  │ Up to 12,800 m² · ~170 units              │   3D view   │
│ 3 Building ✓ │  │ Stopped by: zone floor-area limit (ข้อ 17)│  (Cesium)   │
│ 4 Shape ●    │  └───────────────────────────────────────────┘             │
│  [controls]  │  [Overhead] [Street] [Fit plot]          Google · BMA      │
│              ├────────────────────────────────────────────────────────────┤
│              │ Drawer: [Floors] [Rules]  ▲ expand                         │
└──────────────┴────────────────────────────────────────────────────────────┘
```

- **Top bar:** design pills (labels depend on D12), Compare, and Export (⤓ print and CSV, ⧉ copy link).
- **Step rail:**
  - finished steps collapse to one summary line and can be reopened at any time;
  - steps 2–4 are disabled until a valid plot exists;
  - every change recalculates live, with no submit button.
- **Headline card:** the best design's legal gross floor area, its units or rooms, and the binding rule in plain words plus the clause. When the road width is uncertain (6.3), it shows both answers.
- **Drawer:** a Floors tab and a Rules tab. It's collapsed to the important rows by default and expands to everything.
- **Camera presets:** Overhead, Street, Fit plot. The free orbit remains available.

### 6.2 Step 1: Plot

- **Before a plot exists:** the map shows the ย.10-8 boundary and "Draw your plot inside the outlined area, or pick a sample plot."
- **Draw mode:**
  - the camera switches to a top-down view;
  - clicks are projected onto the **ground plane at the plot's base height**, never the photogrammetry surface, so clicking a roof doesn't put a corner in the wrong place;
  - click to add a corner, double-click or click the first corner to close;
  - drag a corner to move it, right-click a corner to delete it;
  - area shows live in m² and rai-ngan-wah.
- **Deed area box** (optional): rai / ngan / wah. If filled, it becomes the area used for FAR, and the difference from the drawn area is shown (I-25).
- **Sample plots:** three buttons, each with a one-line description. The exact coordinates are chosen by the builder from the BMA data, to these criteria:
  1. **Narrow soi:** about 1 rai on a register soi under 10 m (for example Soi Ekkamai 10 at 7.0 m). Shows the low-rise pair.
  2. **Corner on Thong Lo:** about 2 rai at the corner of Thong Lo (24 m) and a soi. Shows the tower pair and the corner height rule.
  3. **Irregular flag lot:** an L or flag shape reaching a ≥ 10 m soi through a narrow neck. Exercises the access-strip test and setbacks on concave shapes.
- **Paste deed coordinates** (advanced): lines of `E N` in UTM zone 47N. A required **datum** choice: WGS 84 (EPSG:32647) or Indian 1975 (EPSG:24047). Converted with proj4 and shown for confirmation before use.
- **Validation:** the plot is rejected, with a plain reason and the offending spot highlighted, when it is:
  - fewer than 3 corners;
  - self-intersecting;
  - smaller than 50 m²;
  - not entirely inside ย.10-8 ("this part lies in ย.9-19");
  - crossing a road (it intersects a register road's ROW band);
  - crossing a canal.

### 6.3 Step 2: Roads

**Detecting frontage.** A plot edge is frontage on a register road when:
- its midpoint lies within ROW/2 + 1.5 m of that road's centreline; **and**
- it runs within 20° of parallel to the road.

Runs of consecutive frontage edges on the same road are merged. Frontage length = the longest continuous run (research §15).

**One plain-language question per road, in order of frontage length:**

> Your plot's **40 m** front edge faces **Soi Ekkamai 6**. The city records it as **12.0 m wide**.
> *Why it matters:* at 10 m or more you may build a tower; below 10 m, only up to about 8 floors. *(Shown only when relevant: "This road is close to that line, and the city's figure may be just the paved part.")*
> **[Use 12.0 m]** · **[I have a survey: __ m]** · **[Not sure: show both results]**

- **"Not sure"** runs the whole evaluation twice: once at the recorded width W, and once at W − 2.0 m (the survey margin, I-24 updated to 2 m). The headline and scorecard show both ("12.0 m: tower allowed, up to 12,800 m² · if 10.0 m or less: …"). The more restrictive result drives the red/green checklist and carries a "survey required" badge.
- **Register warnings come from `resolveRoadWidth`:**
  - ROW equals the paved width;
  - within 2 m of a legal threshold (6, 10, 12, 16, 18, 20, 30 m).
- **Plot edges near a mapped road that isn't in the register** get the question "Is this a public road? It isn't in the city's road list."
  - **No / not sure** (the default): not frontage.
  - **Yes:** asks for a width, which is required.
- **Planned widening** from the plan annex (for example road ข 49, Soi Charoen Chai, 16 m) is applied automatically to setbacks and the height plane. The map shows the shifted road edge, with a note.
- **After the questions,** each road becomes a chip on its edge on the map ("ซอยเอกมัย 6 · 12.0 m · BMA register ⚠"). Clicking a chip reopens its question.

### 6.4 Step 3: Building

**Building type:** Condo / Apartment · Hotel · Office. Switching keeps floors and tower position (clamped to the new legal ranges) and resets the type-specific inputs.

**Type inputs** (defaults are my calls, all editable):

| Input | Condo / Apt | Hotel | Office |
|---|---|---|---|
| Average unit / room size (gross) | 45 m² | 35 m² | — |
| Sellable or net share of each floor | 75% | 65% | 80% (net office) |
| Lobby (hotel parking rule) | — | 200 m² | — |
| Typical floor-to-floor | 2.85 m | 3.1 m | 3.8 m |

**Shared inputs:**
- ground floor height: 3.5 m (low-rise) or 4.5 m (tower);
- parking floor height: 2.85 m;
- parapet: 1.2 m;
- parking: **in the building (podium) / basement**;
- gross area per parking space: 30 m² (an assumption, shown);
- ground-floor shops / F&B area (m², default 0);
- daily-goods supermarket area (m², default 0). If set, it triggers the retail ordinance gate.

**Optional FAR bonuses** (collapsed):
- rainwater storage (m³);
- green-building level (0–4);
- affordable-housing area (m²);
- public open space (m², hotels only).

**Advanced** (collapsed):
- "Fire lane uses grass-block paving (count as permeable)", default **off** (I-15).
- Supermarket conditions: only shown when supermarket area > 0 **and** the plot fronts a road with ROW ≥ 30 m, which in ย.10-8 means Sukhumvit. The retail ordinance's conditions (2)–(6) appear as checkboxes the developer confirms. Below 30 m, the gate fails with the reason.

### 6.5 Step 4: Shape the design

**Per-design controls:**
- **Floors:** an integer. The legal maximum is marked on the track, and the control runs up to maximum + 5.
- **Tower position:** back ↔ front, stored as a fraction 0–1. Tower designs only.
- **Tower depth:** in metres, range 12–30 m, default 20 m. Tower designs only.
- **Podium floors:** 0 up to the podium maximum. Tower designs only.

**Other controls:**
- **Reset to best** restores the generator's optimum.
- Each control shows its live legal range. When another control moves that range, the mark animates rather than jumps.
- **Past the legal limit:** the affected floors turn red and the headline shows "Design A is over the limit by N floors (rule)". The legal-best numbers stay in the scorecard.

### 6.6 Drawer: Floors tab

**Columns:**
- floor;
- use (Parking / Lobby / Shops / Residential / Hotel rooms / Office / Basement parking);
- gross m²;
- sellable or net m²;
- units / rooms / —;
- top height (m);
- "Limited by" (plain words plus clause).

**Rows and states:**
- Identical consecutive floors collapse ("4–10 · Residential · 784 m² each").
- A **totals row** must equal the headline exactly. This is asserted in tests.
- Red rows carry the failing rule.
- A row and its 3D floor highlight each other on hover and click.

### 6.7 Drawer: Rules tab

**Grouping:**
1. **Can you build here** (gates);
2. **Shape** (envelope);
3. **Totals** (aggregates);
4. **Heads-up** (flags such as EIA, survey required, paved width).

**Each row shows:**
- status;
- the plain-language rule;
- value vs limit;
- the clause;
- an expandable Thai quote and English gloss.

**Hovering a row** draws its geometry on the map and states its cost, for example "removes 816 m² per floor". Rule geometries:
- setback strips;
- the 6 m ring;
- the sloped height-vs-road plane;
- the fire-lane ring;
- corner chamfers;
- the access-strip corridor.

### 6.8 3D view

| Layer | Style |
|---|---|
| Google photorealistic tiles | Clipped inside the plot polygon (ClippingPolygonCollection). A flat ground polygon at the base height fills the hole. |
| ย.10-8 boundary | Thin dashed line |
| Plot | White outline. Road-facing edges coloured by road. |
| Allowed space (glass) | Per-floor extrusions of the allowed plate, white at about 15% opacity |
| Design floors | Extruded floor bands with floor lines; colour by use (residential light, parking grey) |
| Hovered / selected floor | Yellow with an HTML callout (gross, sellable, units, limited by) |
| Floors over the limit | Red, with a permanent label "Floors X–Y over limit (rule)" |
| Compare outline | The other design as a dashed outline |
| Rule overlays | Shown on rule hover and during the play-through |

**Base height:** the ground height sampled from the tiles at the plot centroid (`sampleHeightMostDetailed`). All design heights are measured from it.

**Fallback:** if the tileset errors (401/403/quota/network), BMA buildings from the snapshot are extruded to `BL_HEIGHT` on a plain basemap, with a banner: "Photorealistic city unavailable; showing city building data."

### 6.9 Compare

**Scorecard sentence templates:**
- *Tower sites:* "Going high-rise gets you **+X m² (+Y%)** and **+N units**, and brings: 6 m setbacks all round, a fire lane, 12 m frontage, taller-building systems."
- *Narrow sites:* "A basement gets you **+X m² (+Y%)** residential, in exchange for digging about **B m²** of basement."

**Table rows:**
- gross floor area and FAR;
- sellable area and units/rooms;
- floors and height;
- parking spaces and where they are;
- what stopped it;
- checks (✓ / ✗ / ⚠).

**3D:** one view, with the active design solid and the other as a dashed outline. Tap to swap.

### 6.10 "How we got here" play-through

The play-through uses a **fixed order**:
1. Plot;
2. road building lines (E-1);
3. neighbour clearances, including the 6 m ring in the high-rise regime (E-2);
4. canal setbacks and corner chamfers, if present (E-3, chamfer);
5. height vs road (E-4);
6. open-space and OSR coverage cap (A-3, A-5);
7. totals caps: FAR, the 10,000 / 30,000 m² limits (A-1, A-2, G-3);
8. = allowed.

**Each step shows:**
- the removed volume in red;
- a one-sentence quote of the rule;
- the area removed (m² summed over floors).

**Controls:** Back, Next and Play.

### 6.11 States and banners (never a blank screen)

- **Regime change:** "This design is now a high-rise (roof at 23.3 m ≥ 23 m). Every floor now needs 6 m setbacks, a fire lane and 12 m frontage." The same pattern applies at 10,000 m² and 30,000 m².
- **No tower on this road:** "A tower needs a 10 m road (MR33 ข้อ 2). This soi is 8 m, or enter a survey."
- **Nothing buildable:** "Setbacks leave no buildable area." The rule overlays show which rule removed what.
- **Odd plots:**
  - the allowed area split into pieces ("using the largest");
  - the access strip blocked ("a tower needs a 12 m-wide way from the road to the building");
  - the tower doesn't fit at this position (the generator clamps to the nearest position that fits, with a note).
- **Google tiles unavailable:** fallback and banner. **Offline:** the snapshot still works, and tiles show an error banner.

### 6.12 Take-aways

- **Link:** the full state in the URL hash (versioned, compressed JSON): plot, deed area, road answers, type, inputs, controls and active view. Opening the link restores the state exactly.
- **Print summary:**
  - a one-page print stylesheet: headline, a 3D snapshot of both designs, the scorecard, the floor tables and the rules checklist with clauses;
  - a "data and assumptions" footer with road sources, defaults and the snapshot date.
- **CSV:** one row per floor per design: design, floor, use, gross, sellable, units, top height, limited by, status.

---

## 7. Engine

### 7.1 Module boundaries (all pure TypeScript, no DOM)

- `rules/`: the rubric, moved from `research/rubric/` and extended.
- `geometry/`:
  - coordinate frames (WGS84 ↔ UTM 47N ↔ Indian 1975 UTM via proj4);
  - Clipper2 wrappers (polygon offset and buffer, union, difference, intersection) at 1 mm integer scale;
  - distance-to-polyline;
  - continuous frontage runs;
  - 6 m erosion connectivity for the access strip;
  - sliver removal (morphological open at 2 m, I-26);
  - the largest road-aligned rectangle in a polygon.
- `site/`:
  - plot validation;
  - frontage detection;
  - road-width resolution (`resolveRoadWidth`, margin 2 m);
  - governing road for height (`governingRoadForHeight`).
- `envelope/`: allowed plate per storey for each regime (low-rise, high-rise).
- `designs/`: generators for the four strategies (7.4) and the parking solver.
- `checks/`: runs every rubric rule over a design, plus per-floor "limited by" attribution.
- `state/`: state schema, defaults, URL encode/decode.
- **Entry point:** `evaluate(state) → { site, regimes, designs: [A, B], headline, checks, playthrough }`.

### 7.2 Coordinates and units

- The state stores WGS84 lon/lat.
- All computation is in metres in **EPSG:32647**, the BMA data's native system.
- Areas are in m². Display rounds to whole m², but totals are summed from unrounded values.

### 7.3 Envelope (per storey, per regime)

For storey *k* with top *z_k* (from the floor-height inputs) and building top *H_k = z_k + parapet*:

```
allowed(k) = plot
  − ⋃ buffer(frontage edge on road r, roadSetback(r))      // E-1, measured from the planned edge if widened
  − ⋃ buffer(non-road edge, clearance(k))                  // E-2 (6 m in the high-rise regime)
  − ⋃ buffer(canal edge, waterSetback)                     // E-3
  − cornerChamfer triangles (if buildingExcluded)          // MR55 ข้อ5 / BKK ข้อ51
  ∩ { x : 2·dist(x, farEdge(governing road)) ≥ H_k }       // E-4
  → remove slivers < 4 m wide (I-26)
```

- `farEdge` = the governing road's centreline offset by ROW/2 to the far side. Using the centreline makes this correct for angled and curved roads.
- **Low-rise regime:** the design must keep its roof deck < 23 m and total area < 10,000 m², and E-2 uses the non-high-rise clearances.
- **High-rise regime:** E-2 = 6 m everywhere, including the basement outline; G-3 frontage and the access strip must pass, or the regime is unavailable; A-2 applies.

### 7.4 Design generators (deterministic)

**Common**
- **Tower orientation:** the direction of the longest frontage run on the governing road. If there is no frontage, the plot's longest edge.
- **Position axis:** perpendicular to that direction, from back (0) to front (1).

**Tower on podium (high-rise regime)**
- **Podium plate** (storeys 1..P) = allowed(k) ∩ (plot − 6 m ring).
  - The fire lane (MR33 ข้อ 3) must encircle the whole building, so it sits inside the 6 m ring and the podium can't fill to the boundary.
- **Tower plate**, at position *t* and depth *D*:
  - the largest road-aligned rectangle of depth ≤ D, centred at *t*, inside allowed(k);
  - widths are searched at 0.5 m steps;
  - ties go to the larger area, then the position closest to *t*.
- Each tower storey = rectangle ∩ allowed(k), so storeys step back where the height-vs-road plane bites.

**Low-rise block (low-rise regime)**
- **Footprint:** allowed(1) with its governing-road side cut back by *s*. Removing the front strip first spends the coverage cut where the height-vs-road plane would clip the upper storeys anyway. If the plot has no governing road, the footprint is inset uniformly instead.
  - *Corrected from an earlier draft:* a uniform inset reaches only 8,909 m² on TV-1, against 8,960 m² for the front cut.
- **Upper storeys:** footprint ∩ allowed(k).
- **Storey count:** the largest that keeps the roof deck < 23 m.
- **Choosing *s*:** binary search to 0.01 m for the smallest *s* at which the open space (plot − footprint) satisfies **all** of these at once:
  - ≥ r × plot, where r is 30% residential or 10% otherwise (A-5a);
  - ≥ r × largest storey (A-5b);
  - ≥ OSR × total GFA, where GFA is recomputed for that *s* (A-3);
  - ≥ 2 × the permeable area needed (A-4, using the fire-lane-permeable setting).

  This resolves the circular dependency between coverage and GFA deterministically.
- **The same coverage search applies to the podium plate** of the tower design.

**Storey uses**
- **Ground storey:** lobby, plus any shops/F&B area entered. Anything left becomes parking in the podium placement.
- **Parking storeys:** above the ground storey. Spaces per parking storey = ⌊plate area / 30 m²⌋.
- **Hotel and office:** the same layout, with rooms or net office area in place of units.

**Control grid for "best" and for the legal-range marks**
- floors: integers;
- tower position: 0–1 in steps of 0.05;
- tower depth: 12–30 m in 1 m steps;
- podium floors: integers.

**Parking solver** (both placements; see the research rubric helpers)
- Required spaces = `requiredParking(type inputs, non-parking area)`.
- **Podium placement:** the smallest number of parking storeys *p* (from the bottom, after the lobby) such that capacity(*p*) ≥ required(remaining area). Searched *p* = 0..N, which is monotone.
- **Basement placement:** basement levels sized to the required spaces, inside (plot − clearance). The basement counts toward GFA (I-4), so in the low-rise regime the solver must keep total GFA < 10,000 m².

**Adaptive pair (D12)**
- Governing ROW ≥ 10 m and G-3 passes: A = tower on podium, B = low-rise block (podium parking).
- Otherwise: A = low-rise block with podium parking, B = low-rise block with basement parking.

**"Best" settings:** for each design, the control values that maximise legal gross area, searched over the discrete control grid. Ties go to fewer floors, then tower position closer to the back.

**Top-storey trim:** when a whole-building cap binds (FAR, 10,000 or 30,000 m², FAR 10), the top storey of the best design is trimmed from its governing-road side so the total lands exactly on the cap. In TV-2, storey 18 is trimmed to 452 m² of a possible 464.8 m², and the total is exactly 12,800 m². With user-set floors above the best, nothing is trimmed and the floors over the cap go red.

### 7.5 Checks and attribution

- Every rubric rule is evaluated per design and returns `RuleResult` (status, value, limit, clause).
- **Per-floor "limited by":** for storey *k*, the rule whose subtraction removed the most area from that storey's plate (computed during 7.3). Ties go to the order in 6.10.
- **Red floors for whole-building limits:** going from the bottom up, the first floor at which cumulative gross area exceeds the cap (FAR, the 10,000 or 30,000 m² limit), and every floor above it. The cap is named on each.
- **Red floors for the height threshold:** this applies when high-rise is illegal on the site (G-3 fails), for example a low-rise pushed past its limit on a narrow soi. The first storey whose roof deck reaches ≥ 23 m, and every storey above it, go red, naming MR33 ข้อ 2.
- **On a site where high-rise is legal**, pushing a low-rise past 23 m re-evaluates it under the high-rise rules (6 m ring, fire lane, A-2). The regime-change banner explains it, so the design visibly thins rather than turning red.
- **Headline:** `capacitySummary` over the better legal design (most gross area). Ties go to A.

### 7.6 Determinism, stability, performance

- **No randomness.** All searches use fixed grids and fixed tie-breaks.
- **Stability test:** moving any plot corner by 1 cm may change any storey area by at most 1%, and must not change tower orientation unless the frontage ranking changes.
- **Budget:** `evaluate()` takes ≤ 30 ms for a 40-storey design on a mid-range laptop, ×2 when "not sure" is on.
  - Slider drags are throttled to animation frames.
  - Cesium primitives are rebuilt only for the design that changed.

### 7.7 Data snapshot (`public/data/`)

| File | Contents |
|---|---|
| `zones.geojson` | ย.10-8 polygon plus neighbouring sub-zones within 300 m (for "this part lies in …") |
| `roads.geojson` | BMA register roads within ย.10-8 + 300 m: centreline, ROAD_WIDTH, SURFACE_WIDTH, footpaths, name |
| `plan_roads.json` | Plan-annex widenings that touch the area (ข 49 = Soi Charoen Chai, 16 m) |
| `buildings.geojson` | BMA buildings within ย.10-8 + 300 m (fallback context and the sample-plot picker) |
| `overlays.geojson` | BMA ordinance areas covering ย.10-8 (retail 2548 Area 3, signs 2549) |
| `PROVENANCE.md` | Service URLs, query date, field meanings, attribution, the snapshot script |

### 7.8 Rubric changes needed

- `NEAR_THRESHOLD_M`: 1.0 → **2.0** (decided). Update TV-11.
- Add a type-aware entry point that runs the right rules for Condo/Apartment, Hotel and Office (rules already exist).
- Add per-floor attribution helpers and a capacity summary that respects the adaptive pair.

---

## 8. Testing and verification

- **Unit:** the existing 17 rubric tests, plus:
  - geometry tests: buffers on concave plots, frontage runs, access strip, chamfer, slivers;
  - envelope tests on the three sample plots;
  - generator tests: expected gross area within ±1%, and the totals row equal to the headline;
  - parking-solver tests.
- **Properties** (random valid plots inside ย.10-8):
  - each design's storeys lie inside the plot;
  - best designs pass every gate;
  - floors are red only when a control exceeds its legal range;
  - `evaluate` is deterministic, giving an identical hash on repeat;
  - the stability rule from 7.6 holds.
- **End-to-end (Playwright):**
  - load each sample plot;
  - switch types;
  - push a control past the limit and see red;
  - Compare;
  - copy link → reopen → identical state;
  - the print view renders;
  - the fallback renders when the tile key is invalid.
- **Manual:** Google tiles load on the deployed domain; 3D performance on a 13-inch laptop.

---

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Google key, quota or billing fails during review | Automatic BMA fallback and banner. Key restricted by referrer. Usage watched in the Google Cloud console. |
| Cesium weight and tile streaming are slow on a laptop | Lazy-load Cesium. Tune the tileset's screen-space error. Start on the camera preset nearest the plot. |
| Clipping leaves a hole or floating ground | Ground fill polygon at the sampled base height. Clip slightly inside the plot outline. |
| Polygon robustness on odd shapes | Clipper2 integer maths. Validation rejects degenerate input. Property tests. |
| Rectangle fitting fails on very odd plots | Fall back to the allowed plate itself as the tower plate, with a note. |
| Register widths on sois are paved widths | Survey override, "not sure" dual run, and a 2 m margin warning. Estimates never gate. |
| The scope is large for the time left | The plan orders work so a complete, deployed core exists early and layers add on top (left to the plan). |

---

## 10. Left to the builder

- Exact coordinates of the three sample plots, chosen to the criteria in 6.2.
- Colours, typography and spacing within the mockups' spirit: calm, legible over photorealistic tiles.
- The URL compression format and version field.
- Which Clipper2 JS port to use, once its licence and correctness are confirmed.
- The print layout details.

---

## 11. Calls made in this design (please check)

1. Default inputs in 6.4: unit/room sizes, sellable shares, floor-to-floor heights, 30 m² per parking space, lobby 200 m².
2. The "Not sure" dual run uses W and W − 2 m, and the restrictive result drives the checklist.
3. Frontage detection tolerances: ROW/2 + 1.5 m, 20°.
4. Plot validation minimum of 50 m², and rejection of plots crossing roads, canals or the zone boundary.
5. The tower depth range 12–30 m, and the floors control running to legal maximum + 5.
6. Fixed tie-breaks: tower aligned to the longest frontage run; "best" prefers fewer floors and a position nearer the back.
7. The red-floor convention for whole-building limits: the cumulative limit from the bottom up.
8. Optional FAR bonus inputs, collapsed by default.
9. Ground-floor shops/F&B and supermarket area as inputs, so the commerce cap and the retail ordinance are exercised.
10. The snapshot covers ย.10-8 + 300 m. The fallback uses BMA buildings on a plain basemap.
11. The coverage search (7.4) satisfies every open-space rule at once. The grass-block fire-lane switch defaults to off.
12. The red-floor convention for the 23 m line on narrow sois, and visible thinning (not red) on wide roads (7.5).
13. The ground storey holds the lobby and shops, with parking above it. Spaces per parking floor = ⌊area / 30 m²⌋.
14. Drawing before any plot exists projects clicks onto the ground height sampled at the camera's centre.
