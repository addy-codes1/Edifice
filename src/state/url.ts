/** The full app state in the URL hash: versioned, lz-string-compressed JSON. */
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import type { AppState } from './schema';
import { defaultInputs, defaultState } from './defaults';
import type { BuildingUse } from '../engine/rules/rubric';

const USES: BuildingUse[] = ['condo', 'apartment', 'hotel', 'office'];

export function encodeState(s: AppState): string {
  return compressToEncodedURIComponent(JSON.stringify(s));
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Merge `src` onto `base`, keeping base's shape and types (unknown or mistyped fields are dropped). */
function mergeShape<T>(base: T, src: unknown): T {
  if (!isObj(base) || !isObj(src)) {
    if (typeof base === typeof src && base !== null && !Array.isArray(base)) return src as T;
    return base;
  }
  const out: Record<string, unknown> = { ...base };
  for (const k of Object.keys(base)) if (k in src) out[k] = mergeShape((base as Record<string, unknown>)[k], src[k]);
  return out as T;
}

function controls(v: unknown): AppState['controls']['A'] {
  if (!isObj(v)) return {};
  const out: AppState['controls']['A'] = {};
  for (const k of ['floors', 'towerPos', 'towerDepthM', 'podiumFloors'] as const) if (isNum(v[k])) out[k] = v[k] as number;
  return out;
}

function viewOf(v: unknown): AppState['view'] {
  const out: AppState['view'] = { ...defaultState.view };
  if (!isObj(v)) return out;
  if (v.design === 'A' || v.design === 'B' || v.design === 'compare') out.design = v.design;
  if (v.drawer === 'floors' || v.drawer === 'rules') out.drawer = v.drawer;
  if (v.step === 1 || v.step === 2 || v.step === 3 || v.step === 4) out.step = v.step;
  if (isNum(v.playthrough)) out.playthrough = v.playthrough;
  return out;
}

export function decodeState(h: string): { state: AppState; notice?: string } {
  const fallback = (notice: string) => ({ state: structuredClone(defaultState), notice });
  const raw = h.replace(/^#/, '');
  if (raw === '') return { state: structuredClone(defaultState) };
  let parsed: unknown;
  try {
    const json = decompressFromEncodedURIComponent(raw);
    if (!json) return fallback('This link could not be read, so the tool opened with its defaults.');
    parsed = JSON.parse(json);
  } catch {
    return fallback('This link could not be read, so the tool opened with its defaults.');
  }
  if (!isObj(parsed)) return fallback('This link could not be read, so the tool opened with its defaults.');
  if (parsed.v !== 1) return fallback(`This link was made by a different version of the tool (v${String(parsed.v)}), so it opened with defaults.`);
  const type = USES.includes(parsed.type as BuildingUse) ? (parsed.type as BuildingUse) : 'condo';
  let plot: AppState['plot'] = null;
  if (isObj(parsed.plot) && Array.isArray(parsed.plot.lonlat)) {
    const pts = (parsed.plot.lonlat as unknown[]).filter((p): p is [number, number] => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1]));
    if (pts.length >= 3) plot = { lonlat: pts, ...(isNum(parsed.plot.deedAreaM2) ? { deedAreaM2: parsed.plot.deedAreaM2 } : {}) };
  }
  const roads: AppState['roads'] = {};
  if (isObj(parsed.roads)) {
    for (const [k, a] of Object.entries(parsed.roads)) {
      if (!isObj(a)) continue;
      if (a.kind === 'register' || a.kind === 'unsure' || a.kind === 'notPublic') roads[k] = { kind: a.kind };
      else if ((a.kind === 'survey' || a.kind === 'public') && isNum(a.rowM) && a.rowM > 0) roads[k] = { kind: a.kind, rowM: a.rowM };
    }
  }
  const attest: Record<string, boolean> = {};
  if (isObj(parsed.attest)) for (const [k, b] of Object.entries(parsed.attest)) if (typeof b === 'boolean') attest[k] = b;
  const state: AppState = {
    v: 1,
    plot,
    roads,
    type,
    inputs: { ...mergeShape(defaultInputs(type), parsed.inputs), use: type },
    controls: { A: controls(isObj(parsed.controls) ? parsed.controls.A : null), B: controls(isObj(parsed.controls) ? parsed.controls.B : null) },
    attest,
    view: viewOf(parsed.view),
  };
  return { state };
}
