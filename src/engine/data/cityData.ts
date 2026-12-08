/**
 * BMA city data: GeoJSON snapshot (WGS84) → engine geometry (UTM 47N metres, open rings, outer CCW).
 * Source: BMA CPUD open GIS (public/data/PROVENANCE.md).
 */
import type { LonLat, Polygon, Ring, XY } from '../types';
import { toUTM } from '../geometry/frames';
import { signedArea } from '../geometry/measure';

export const ZONE_NAME = 'ย.๑๐-๘' as const;

export interface RoadRecord {
  id: string;
  name: string;
  centreline: XY[][];
  /** BMA register ROAD_WIDTH (ความกว้างเขตถนน); null when the register has no value. */
  registerRowM: number | null;
  surfaceM: number | null;
  /** Planned ROW from the 2013 plan road annex, when the road is to be widened. */
  planAnnexRowM?: number;
  /** BMA road layer: 0 = Public Works Department, 1 = district offices. */
  layer: 0 | 1 | 2;
}

export interface CityData {
  zone: Polygon;
  zoneName: typeof ZONE_NAME;
  neighbourZones: { name: string; poly: Polygon }[];
  roads: RoadRecord[];
  buildings: { poly: Polygon; heightM: number; name?: string }[];
  overlays: { name: string; poly: Polygon }[];
  water: { poly: Polygon; name?: string }[];
}

export type CityGeo = Record<'zones' | 'roads' | 'plan_roads' | 'buildings' | 'overlays' | 'water', unknown>;

interface Feature {
  properties: Record<string, unknown>;
  geometry: { type: string; coordinates: unknown } | null;
}

function features(fc: unknown): Feature[] {
  const f = (fc as { features?: Feature[] })?.features;
  return Array.isArray(f) ? f.filter((x) => x && x.geometry) : [];
}

function ringXY(coords: LonLat[], outer: boolean): Ring {
  const pts = coords.map((c) => toUTM([c[0], c[1]]));
  const n = pts.length;
  if (n > 1 && pts[0][0] === pts[n - 1][0] && pts[0][1] === pts[n - 1][1]) pts.pop();
  const ccw = signedArea(pts) > 0;
  return ccw === outer ? pts : pts.reverse();
}

function polygonsOf(g: Feature['geometry']): Polygon[] {
  if (!g) return [];
  const toPoly = (rings: LonLat[][]): Polygon => rings.map((r, i) => ringXY(r, i === 0));
  if (g.type === 'Polygon') return [toPoly(g.coordinates as LonLat[][])];
  if (g.type === 'MultiPolygon') return (g.coordinates as LonLat[][][]).map(toPoly);
  return [];
}

function linesOf(g: Feature['geometry']): XY[][] {
  if (!g) return [];
  if (g.type === 'LineString') return [(g.coordinates as LonLat[]).map((c) => toUTM(c))];
  if (g.type === 'MultiLineString') return (g.coordinates as LonLat[][]).map((l) => l.map((c) => toUTM(c)));
  return [];
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined);

export function loadCityData(geo: CityGeo): CityData {
  let zone: Polygon | null = null;
  const neighbourZones: CityData['neighbourZones'] = [];
  for (const f of features(geo.zones)) {
    const name = str(f.properties.subzone) ?? str(f.properties.zone) ?? '?';
    const polys = polygonsOf(f.geometry);
    if (name === ZONE_NAME && zone === null && polys.length > 0) {
      // the official sub-zone is a single polygon; keep the largest part if split
      zone = polys.reduce((a, b) => (Math.abs(signedArea(b[0])) > Math.abs(signedArea(a[0])) ? b : a));
    } else {
      for (const poly of polys) neighbourZones.push({ name, poly });
    }
  }
  if (zone === null) throw new Error(`City data has no ${ZONE_NAME} polygon`);

  const plan = Array.isArray(geo.plan_roads) ? (geo.plan_roads as { road: string; rowM: number }[]) : [];
  const roads: RoadRecord[] = features(geo.roads).map((f) => {
    const p = f.properties;
    const name = str(p.name) ?? '(unnamed road)';
    const annex = plan.find((r) => r.road.trim() === name);
    const layer = num(p.layer);
    return {
      id: String(p.id),
      name,
      centreline: linesOf(f.geometry),
      registerRowM: num(p.row) !== null && (num(p.row) as number) > 0 ? num(p.row) : null,
      surfaceM: num(p.surface),
      ...(annex ? { planAnnexRowM: annex.rowM } : {}),
      layer: layer === 0 || layer === 2 ? layer : 1,
    };
  });

  const buildings: CityData['buildings'] = [];
  for (const f of features(geo.buildings)) {
    const h = num(f.properties.h);
    if (h === null || h <= 0) continue;
    const name = str(f.properties.name);
    for (const poly of polygonsOf(f.geometry)) buildings.push({ poly, heightM: h, ...(name ? { name } : {}) });
  }

  const overlays: CityData['overlays'] = [];
  for (const f of features(geo.overlays)) {
    const name = str(f.properties.name) ?? str(f.properties.short) ?? '?';
    for (const poly of polygonsOf(f.geometry)) overlays.push({ name, poly });
  }

  const water: CityData['water'] = [];
  for (const f of features(geo.water)) {
    const name = str(f.properties.name);
    for (const poly of polygonsOf(f.geometry)) water.push({ poly, ...(name ? { name } : {}) });
  }

  return { zone, zoneName: ZONE_NAME, neighbourZones, roads, buildings, overlays, water };
}
