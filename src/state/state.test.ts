import { test, expect } from 'vitest';
import { encodeState, decodeState } from './url';
import { toCSV, CSV_HEADER } from './csv';
import { createAppStore } from './store';
import { defaultState, defaultsFor, defaultInputs } from './defaults';
import type { AppState } from './schema';
import { evaluate } from '../engine/evaluate';
import { cityData, rectBeside, toLL } from '../engine/testing/plots';
import { compressToEncodedURIComponent } from 'lz-string';

const d = cityData();
const full: AppState = {
  ...defaultState,
  plot: { lonlat: toLL(rectBeside(d, 'เอกมัย 6', { side: 'left' })), deedAreaM2: 1_650 },
  roads: { 'L1-7247': { kind: 'unsure' }, 'edge:2': { kind: 'public', rowM: 6 } },
  type: 'hotel', inputs: { ...defaultInputs('hotel'), shopsM2: 120, bonuses: { rainwaterM3: 48, greenLevel: 2, affordableM2: 0, publicOpenSpaceM2: 50 } },
  controls: { A: { floors: 20, towerPos: 0.35, towerDepthM: 22, podiumFloors: 3 }, B: { floors: 6 } },
  attest: { roadContinues: true },
  view: { design: 'compare', drawer: 'rules', step: 4, playthrough: 2 },
};

test('encode/decode round-trips a full state', () => {
  const back = decodeState(encodeState(full));
  expect(back.notice).toBeUndefined();
  expect(back.state).toEqual(full);
  expect(decodeState('#' + encodeState(full)).state).toEqual(full);
});

test('corrupt or future-version hash falls back to defaults with notice', () => {
  for (const bad of ['xyz', encodeState(full).slice(0, 25), compressToEncodedURIComponent(JSON.stringify({ ...full, v: 2 })), compressToEncodedURIComponent('[1,2,3]')]) {
    const r = decodeState(bad);
    expect(r.state).toEqual(defaultState);
    expect(r.notice).toBeTruthy();
  }
  expect(decodeState('').notice).toBeUndefined();
  // a hand-edited link keeps what is valid and drops the rest
  const edited = decodeState(compressToEncodedURIComponent(JSON.stringify({ ...full, type: 'castle', inputs: { unitSizeM2: 'big', sellableShare: 0.7 }, controls: { A: { floors: 'x' } } })));
  expect(edited.state.type).toBe('condo');
  expect(edited.state.inputs.unitSizeM2).toBe(45);
  expect(edited.state.inputs.sellableShare).toBe(0.7);
  expect(edited.state.controls.A).toEqual({});
});

test('CSV has header and one row per storey per design, totals match', () => {
  const e = evaluate({ ...full, roads: {}, type: 'condo', inputs: defaultInputs('condo'), controls: { A: {}, B: {} } }, d);
  const lines = toCSV(e).trim().split('\n');
  expect(lines[0]).toBe(CSV_HEADER);
  const n = e.designs.reduce((a, x) => a + x.storeys.length + x.basement.length, 0);
  expect(lines).toHaveLength(n + 1);
  for (const des of e.designs) {
    const sum = lines.slice(1).filter((l) => l.startsWith(des.id + ',')).reduce((a, l) => a + Number(l.split(',')[3]), 0);
    expect(sum).toBeCloseTo(des.totals.grossM2, 0);
  }
});

test('store coalesces 10 rapid sets into one evaluate and keeps the last state', () => {
  const frames: (() => void)[] = [];
  let calls = 0;
  let seen: AppState | null = null;
  const store = createAppStore({
    evaluate: (s) => { calls++; seen = s; return { calls } as never; },
    raf: (cb) => { frames.push(cb); },
  });
  store.getState().setData(d);
  for (let i = 1; i <= 10; i++) store.getState().set({ controls: { A: { floors: i }, B: {} } });
  expect(frames).toHaveLength(1);
  frames.shift()!();
  expect(calls).toBe(1);
  expect(seen!.controls.A.floors).toBe(10);
  expect(store.getState().state.controls.A.floors).toBe(10);
});

test('defaultsFor(hotel) = 35 m², 65%, lobby 200, typical 3.1', () => {
  const h = defaultsFor('hotel');
  expect(h.unitSizeM2).toBe(35);
  expect(h.sellableShare).toBe(0.65);
  expect(h.lobbyM2).toBe(200);
  expect(h.heights.typicalM).toBe(3.1);
  expect(defaultsFor('office').heights.typicalM).toBe(3.8);
  expect(defaultsFor('condo')).toMatchObject({ unitSizeM2: 45, sellableShare: 0.75 });
  expect(defaultInputs('condo')).toMatchObject({ m2PerSpace: 30, shopsM2: 0, supermarketM2: 0, fireLanePermeable: false, towerGroundM: 4.5, heights: { groundM: 3.5, parkingM: 2.85, parapetM: 1.2 } });
});
