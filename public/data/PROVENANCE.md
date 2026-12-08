# Data provenance

All files here come from the **Bangkok Metropolitan Administration, Department of City Planning and Urban
Development (สำนักการวางผังและพัฒนาเมือง, BMA CPUD)** open GIS server, except `plan_roads.json`.

- Server: `https://cpudgiapp.bangkok.go.th/arcgis/rest/services` (public, no key)
- Queried: see `snapshot-meta.json` (`queriedAt`, UTC) — first snapshot 2026-12-08
- Script: [`scripts/snapshot-bma.mjs`](../../scripts/snapshot-bma.mjs) (`node scripts/snapshot-bma.mjs`)
- Query area: the official ย.10-8 polygon (`research/data/zone_y10-8_bma.geojson`, OBJECTID 179) buffered by
  300 m in UTM 47N. Every feature that intersects that area is included whole, except the ordinance
  overlays, which cover most of Bangkok and are clipped to the query area.
- Coordinates: WGS84 lon/lat (`outSR=4326`), rounded to 7 decimals (~1 cm) for zones, roads and water and
  to 6 decimals (~0.1 m) for buildings and overlays. The server's native system is EPSG:32647.

| File | Service layer | Fields kept → meaning |
|---|---|---|
| `zones.geojson` | `GI_Platform/BMAGI_Planing/MapServer/1` — land-use plan zones of the 2013 Bangkok Comprehensive Plan (ผังเมืองรวม กทม. 2556) | `objectid`; `zone` (LUP_ZONE, e.g. ย.๑๐); `subzone` (LUP_SUBZON, e.g. ย.๑๐-๘); `far` (LUP_FAR); `osr` (LUP_OSR, %); `dest` (LUP_DEST, land-use description) |
| `roads.geojson` | `ROAD/ROAD_BMA/MapServer/0` (Public Works Dept roads), `/1` (district-office roads), `/2` (other agencies; none in the area) | `id` (`L<layer>-<OBJECTID>`); `name` (ROAD_NAME); `row` (ROAD_WIDTH, ความกว้างเขตถนน — register right-of-way, m); `surface` (SURFACE_WIDTH, paved carriageway, m); `pavL`/`pavR` (footpath widths, m); `lanes`; `district`; `layer` |
| `buildings.geojson` | `EXTERNAL/BUILDING/FeatureServer/0` — building footprints digitised from the BMA orthophoto | `h` (BL_HEIGHT, m); `n` (BL_NSTOREY, storeys, often missing); `name` (BL_NAME_T) |
| `overlays.geojson` | `GI_Platform/BMAGI_Planing/MapServer/2` — BMA building-control ordinance areas | `name` (BD_FULLNAME); `short`; `type`; `code`; `site`; `year` (UPDATE_YEAR); `url` |
| `water.geojson` | `Basemap_Service/CPUD_Basemap_2568/FeatureServer/11` — water bodies (basemap 2568) | `name` (WB_NAME_T or WB_NAME_E); `type` (WB_TYPE) |
| `plan_roads.json` | Hand-written from the road annex of the 2013 plan (กฎกระทรวงผังเมืองรวม กทม. 2556, บัญชีท้าย) | `road` (register name it joins to), `planRoad` (annex id), `rowM` (planned ROW) |

**Known limits**
- On sois the register ROW equals the paved width in almost every record (a pavement measurement, not the
  legal ROW). The tool labels it, warns within 2 m of a legal threshold, and asks for a survey.
- Two records have no ROW (`row: null`); the tool never gates on them.
- Building heights are BMA-digitised and approximate; they are context only.

**Attribution:** "Data: Bangkok Metropolitan Administration, Department of City Planning and Urban
Development (BMA CPUD)". Shown on screen and in print.
