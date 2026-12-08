// Snapshot of BMA CPUD open GIS data for zone ย.10-8 (Thong Lo – Ekkamai) plus a 300 m margin.
// Run once: `node scripts/snapshot-bma.mjs`. The output in public/data/ is committed.
// Source: https://cpudgiapp.bangkok.go.th/arcgis/rest/services (public, no key). See public/data/PROVENANCE.md.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const BASE = 'https://cpudgiapp.bangkok.go.th/arcgis/rest/services/';
const OUT = 'public/data/';
const MARGIN_M = 300;
const UA = { 'User-Agent': 'plot-envelope-snapshot/0.1' };

import proj4 from 'proj4';
import { inflatePaths, intersect, FillRule, JoinType, EndType } from 'clipper2-ts';

// The server ignores `distance`, so buffer the official zone polygon by 300 m ourselves (in UTM 47N).
const zoneGeo = JSON.parse(readFileSync('research/data/zone_y10-8_bma.geojson', 'utf8')).features[0].geometry;
const utm = proj4('+proj=longlat +datum=WGS84 +no_defs', '+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs');
const outer = zoneGeo.coordinates[0].map((p) => utm.forward(p));
const buffered = inflatePaths([outer.map(([x, y]) => ({ x: Math.round(x - 670000), y: Math.round(y - 1516000) }))], MARGIN_M, JoinType.Round, EndType.Polygon, 2, 0.5)[0];
const bufRing = buffered.map((p) => utm.inverse([p.x + 670000, p.y + 1516000]));
bufRing.push(bufRing[0]);
const queryGeometry = JSON.stringify({ rings: [bufRing], spatialReference: { wkid: 4326 } });

async function query(layer, outFields, extra = {}) {
  const feats = [];
  let offset = 0;
  for (;;) {
    const params = new URLSearchParams({
      geometry: queryGeometry, geometryType: 'esriGeometryPolygon', inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outFields, returnGeometry: 'true', outSR: '4326', f: 'json',
      resultOffset: String(offset), resultRecordCount: '1000', ...extra,
    });
    const r = await fetch(BASE + layer + '/query', { method: 'POST', body: params, headers: UA });
    const j = await r.json();
    if (j.error) throw new Error(`${layer}: ${JSON.stringify(j.error)}`);
    feats.push(...(j.features ?? []));
    if (j.exceededTransferLimit && j.features?.length) offset += j.features.length;
    else break;
  }
  return feats;
}

const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const rc = (pts, d) => pts.map(([x, y]) => [round(x, d), round(y, d)]);
const signed = (ring) => { let s = 0; for (let i = 0; i < ring.length - 1; i++) s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]; return s / 2; };

/** Esri rings → GeoJSON Polygon/MultiPolygon (outer rings are clockwise in Esri JSON). */
function esriPolygon(rings, d) {
  const polys = [];
  for (const r of rings) {
    const ring = rc(r, d);
    if (signed(ring) < 0 || polys.length === 0) polys.push([ring]); // clockwise = outer
    else polys[polys.length - 1].push(ring);
  }
  return polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys };
}

const fc = (features) => ({ type: 'FeatureCollection', features });
const save = (name, obj) => { writeFileSync(OUT + name, JSON.stringify(obj)); return obj.features?.length ?? obj.length; };

mkdirSync(OUT, { recursive: true });
const counts = {};

const zones = await query('GI_Platform/BMAGI_Planing/MapServer/1', 'OBJECTID,LUP_ZONE,LUP_SUBZON,LUP_FAR,LUP_OSR,LUP_DEST');
counts.zones = save('zones.geojson', fc(zones.map((f) => ({
  type: 'Feature',
  properties: { objectid: f.attributes.OBJECTID, zone: f.attributes.LUP_ZONE, subzone: f.attributes.LUP_SUBZON, far: f.attributes.LUP_FAR, osr: f.attributes.LUP_OSR, dest: f.attributes.LUP_DEST },
  geometry: esriPolygon(f.geometry.rings, 7),
}))));

const roadFeats = [];
for (const layer of [0, 1, 2]) {
  const rs = await query(`ROAD/ROAD_BMA/MapServer/${layer}`, 'OBJECTID,ROAD_NAME,ROAD_WIDTH,SURFACE_WIDTH,PAVEMENT_LEFT,PAVEMENT_RIGHT,ROAD_LANE,DISTRICT_NAME');
  counts[`roads_layer${layer}`] = rs.length;
  for (const f of rs) {
    const a = f.attributes;
    roadFeats.push({
      type: 'Feature',
      properties: { id: `L${layer}-${a.OBJECTID}`, name: a.ROAD_NAME, row: a.ROAD_WIDTH, surface: a.SURFACE_WIDTH, pavL: a.PAVEMENT_LEFT, pavR: a.PAVEMENT_RIGHT, lanes: a.ROAD_LANE, district: a.DISTRICT_NAME, layer },
      geometry: { type: 'MultiLineString', coordinates: f.geometry.paths.map((p) => rc(p, 7)) },
    });
  }
}
counts.roads = save('roads.geojson', fc(roadFeats));

const blds = await query('EXTERNAL/BUILDING/FeatureServer/0', 'OBJECTID,BL_HEIGHT,BL_NSTOREY,BL_NAME_T');
counts.buildings = save('buildings.geojson', fc(blds.filter((f) => f.geometry?.rings?.length).map((f) => ({
  type: 'Feature',
  properties: { h: f.attributes.BL_HEIGHT, n: f.attributes.BL_NSTOREY ?? null, name: f.attributes.BL_NAME_T || null },
  geometry: esriPolygon(f.geometry.rings, 6),
}))));

/** Clip city-wide overlay polygons to the buffered query area (keeps the file small). */
function clipToArea(rings) {
  const toP = (r) => r.map((p) => { const [x, y] = utm.forward(p); return { x: Math.round((x - 670000) * 100), y: Math.round((y - 1516000) * 100) }; });
  const area = [buffered.map((p) => ({ x: p.x * 100, y: p.y * 100 }))];
  const out = intersect(rings.map(toP), area, FillRule.EvenOdd);
  return out.map((path) => { const r = path.map((p) => utm.inverse([p.x / 100 + 670000, p.y / 100 + 1516000])); r.push(r[0]); return signed(r) > 0 ? r.reverse() : r; });
}

const ovs = await query('GI_Platform/BMAGI_Planing/MapServer/2', 'OBJECTID,BD_FULLNAME,BD_SHORTNAME,BD_TYPE,BD_CODE,BD_SITE,UPDATE_YEAR,BD_URL1');
counts.overlays = save('overlays.geojson', fc(ovs.map((f) => ({
  type: 'Feature',
  properties: { name: f.attributes.BD_FULLNAME, short: f.attributes.BD_SHORTNAME, type: f.attributes.BD_TYPE, code: f.attributes.BD_CODE, site: f.attributes.BD_SITE, year: f.attributes.UPDATE_YEAR, url: f.attributes.BD_URL1, clippedToSnapshotArea: true },
  geometry: esriPolygon(clipToArea(f.geometry.rings), 6),
}))));

const water = await query('Basemap_Service/CPUD_Basemap_2568/FeatureServer/11', 'OBJECTID,WB_TYPE,WB_NAME_T,WB_NAME_E');
counts.water = save('water.geojson', fc(water.filter((f) => f.geometry?.rings?.length).map((f) => ({
  type: 'Feature',
  properties: { name: f.attributes.WB_NAME_T || f.attributes.WB_NAME_E || null, type: f.attributes.WB_TYPE ?? null },
  geometry: esriPolygon(f.geometry.rings, 7),
}))));

writeFileSync(OUT + 'snapshot-meta.json', JSON.stringify({ queriedAt: new Date().toISOString(), marginM: MARGIN_M, counts }, null, 2));
console.log(JSON.stringify(counts));
