import { test, expect } from 'vitest';
import { toUTM, toLonLat, fromIndian1975UTM } from './frames';
import type { XY } from '../types';

test('round-trips ย.10-8 bbox corner', () => {
  const xy = toUTM([100.5794, 13.7144]);
  expect(xy[0]).toBeCloseTo(670_000, -4);
  expect(xy[1]).toBeCloseTo(1_516_700, -4); // zone 47N magnitude
  const back = toLonLat(xy);
  expect(back[0]).toBeCloseTo(100.5794, 7);
  expect(back[1]).toBeCloseTo(13.7144, 7);
});

test('Indian 1975 to WGS84 shift is hundreds of metres', () => {
  const p: XY = [670_000, 1_516_700];
  const q = fromIndian1975UTM(p);
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
  expect(d).toBeGreaterThan(100);
  expect(d).toBeLessThan(1000);
});
