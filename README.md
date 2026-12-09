# Edifice · plot check for Thong Lo–Ekkamai (ย.10-8)

A browser tool for a Bangkok developer: draw any plot in zone **ย.10-8** (Thong Lo – Ekkamai) on a 3D city, confirm its roads, pick a building type, and see at once:

- the most floor area allowed and the rule that stops you getting more;
- every applicable rule, with its Thai legal source;
- the allowed space floor by floor (as glass), and two legal designs that adapt to the site
  (tower on podium vs low-rise on roads ≥ 10 m; low-rise with podium vs basement parking on narrower sois);
- a per-floor table, a pass/fail checklist, a rule-by-rule "How we got here" play-through;
- a shareable link, a printable one-page summary and a CSV of the floor table.

Everything recalculates live from one serialisable state; the same state always gives the same numbers.

## Run it

```bash
npm install
cp .env.example .env.local   # then put a Google Maps Platform key with the Map Tiles API enabled
npm run dev                  # http://localhost:5173
```

Without a key (or if Google's tiles fail: bad key, quota, offline) the map falls back to the BMA building footprints extruded to their recorded heights, with a banner. Everything else works the same.

| Command | What it does |
|---|---|
| `npm test` | Engine, rules and state unit tests (Vitest) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Typecheck and production build to `dist/` |
| `npx playwright test` | End-to-end tests in the installed Chrome (`PW_CHANNEL=msedge` for Edge). They block Google tiles, so they exercise the fallback. `BASE_URL=<url>` runs them against a deployed site. |
| `node scripts/snapshot-bma.mjs` | Re-fetch the BMA data snapshot into `public/data/` |

## How it works

- `src/engine/`: pure TypeScript, no DOM. `evaluate(state, cityData)` builds the site (validation, frontage, road widths), the allowed plate per storey for each regime, the two designs, the checks, the headline, banners and the play-through. All legal numbers come from one file, the tested rubric [`src/engine/rules/rubric.ts`](src/engine/rules/rubric.ts). Geometry runs in metres in UTM 47N (EPSG:32647) on Clipper2 at 1 mm.
- `src/state/`: the app state, its defaults, the URL encoding (versioned, compressed), CSV export and the store (one evaluation per animation frame).
- `src/map/`: CesiumJS with Google Photorealistic 3D Tiles, clipped inside the plot, or the BMA fallback; plot drawing on the ground plane; floors, glass envelope and rule overlays.
- `src/ui/`: React. Step rail (Plot → Roads → Building → Shape), headline, results drawer (Floors / Rules), Compare, play-through, exports.

## Rules and research

- [research/bangkok-condo-rules.md](research/bangkok-condo-rules.md): the legal stack, which law wins, every rule with its clause, the interpretations register (I-1 … I-26), gaps, and the test vectors.
- [docs/superpowers/specs/2026-12-08-plot-envelope-tool-design.md](docs/superpowers/specs/2026-12-08-plot-envelope-tool-design.md): the design spec.
- [docs/superpowers/plans/2026-12-08-plot-envelope-tool.md](docs/superpowers/plans/2026-12-08-plot-envelope-tool.md): the implementation plan.

## Data and attribution

- **City data:** Bangkok Metropolitan Administration, Department of City Planning and Urban Development (**BMA CPUD**) open GIS: zoning (2013 plan), road register, building footprints, ordinance overlays, water bodies. Snapshot of ย.10-8 plus 300 m, see [public/data/PROVENANCE.md](public/data/PROVENANCE.md).
- **3D city:** Google Photorealistic 3D Tiles (Map Tiles API). Google's logo and credits stay on screen.
- **Fallback basemap:** © OpenStreetMap contributors.

## Known limitations

- **Road widths.** On sois the BMA register's right-of-way equals the paved width in almost every record. The tool labels the source, warns within 2 m of a legal threshold (6, 10, 12, 16, 18, 20, 30 m), offers "not sure" (shows both results) and never gates on an estimate. A survey or district certificate decides.
- **Fire-lane permeability (I-15).** By default the 6 m fire lane of a high-rise is not counted as permeable ground, which can shrink a tower sharply. The Building step has a switch for grass-block paving.
- **Parking counts in FAR (I-4)**, at an assumed 30 m² gross per space.
- **Not modelled:** airport height surfaces, structure, fire systems, lifts, daylight, the Condominium and Hotel Acts, several buildings on one plot, and lanes that are missing from the BMA register (any non-frontage edge can be declared a public road by hand).
- **Not verified against the gazette:** a few rules come from consolidated texts or secondary sources (EIA thresholds; see research §9).
- This is a planning tool, not a permit. Confirm with the district office (สำนักงานเขต).
