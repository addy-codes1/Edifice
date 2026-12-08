import { loadCityData, type CityData } from '../engine/data/cityData';

const url = (f: string): string => `${import.meta.env.BASE_URL}data/${f}`;

async function get(f: string): Promise<unknown> {
  const r = await fetch(url(f));
  if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
  return r.json();
}

/** The BMA snapshot the engine needs. Buildings (5 MB) are fetched separately, only for the fallback. */
export async function loadCity(): Promise<CityData> {
  const [zones, roads, plan_roads, overlays, water] = await Promise.all(['zones.geojson', 'roads.geojson', 'plan_roads.json', 'overlays.geojson', 'water.geojson'].map(get));
  return loadCityData({ zones, roads, plan_roads, overlays, water, buildings: { features: [] } });
}

export async function loadBuildings(): Promise<{ features: never[] } | null> {
  try { return (await get('buildings.geojson')) as { features: never[] }; } catch { return null; }
}

export async function loadMeta(): Promise<{ queriedAt: string } | null> {
  try { return (await get('snapshot-meta.json')) as { queriedAt: string }; } catch { return null; }
}
