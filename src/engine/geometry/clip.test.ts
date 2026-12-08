import { test, expect } from 'vitest';
import { union, unionAll, difference, intersection, offset, bufferSegment, bufferPolyline, openMorph, halfPlaneBand } from './clip';
import { area, signedArea } from './measure';
import type { MultiPolygon, Ring, XY } from '../types';

const sq = (x0: number, y0: number, x1: number, y1: number): Ring => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const edges = (r: Ring): [XY, XY][] => r.map((p, i) => [p, r[(i + 1) % r.length]]);
// 40×40 minus the top-right 20×20
const L: Ring = [[0, 0], [40, 0], [40, 20], [20, 20], [20, 40], [0, 40]];

test('L-shaped plot minus 3 m buffer of every edge keeps concave corner exact', () => {
  const r = difference([[L]], unionAll(edges(L).map(([a, b]) => bufferSegment(a, b, 3))));
  // [3,37]² minus [17,37]², plus the part of [17,20]² farther than 3 m from the reflex vertex (20,20)
  expect(area(r)).toBeCloseTo(34 * 34 - 20 * 20 + (9 - (9 * Math.PI) / 4), 1); // ≈ 757.93 m²
});

test('openMorph(…, 2) removes a 3 m wide sliver but keeps a 5 m one', () => {
  const thin = union([[sq(0, 0, 20, 20)]], [[sq(20, 0, 30, 3)]]);
  expect(area(openMorph(thin, 2))).toBeCloseTo(400, 1);
  const wide = union([[sq(0, 0, 20, 20)]], [[sq(20, 0, 30, 5)]]);
  expect(area(openMorph(wide, 2))).toBeCloseTo(450, 1);
});

test('offset inset of 40×40 by 0.515 m gives (40 − 1.03)² = 1518.66 m² ± 0.5', () => {
  expect(Math.abs(area(offset([[sq(0, 0, 40, 40)]], -0.515)) - 38.97 * 38.97)).toBeLessThan(0.5);
  expect(area(offset([[sq(0, 0, 40, 40)]], -25))).toBe(0);
});

test('halfPlaneBand from x-axis, min 4 m, left side', () => {
  const band = halfPlaneBand([[0, 0], [40, 0]], 4, 'left', 200);
  expect(area(intersection(band, [[sq(0, 0, 40, 40)]]))).toBeCloseTo(40 * 36, 1);
  const right = halfPlaneBand([[0, 0], [40, 0]], 4, 'right', 200);
  expect(area(intersection(right, [[sq(0, 0, 40, 40)]]))).toBeCloseTo(0, 6);
});

test('results are normalised: outer CCW, holes CW, empty → []', () => {
  const withHole = difference([[sq(0, 0, 40, 40)]], [[sq(10, 10, 20, 20)]]);
  expect(withHole).toHaveLength(1);
  expect(withHole[0]).toHaveLength(2);
  expect(signedArea(withHole[0][0])).toBeGreaterThan(0);
  expect(signedArea(withHole[0][1])).toBeLessThan(0);
  expect(intersection([[sq(0, 0, 1, 1)]], [[sq(5, 5, 6, 6)]])).toEqual([]);
  const twoParts: MultiPolygon = union([[sq(0, 0, 1, 1)]], [[sq(5, 5, 6, 6)]]);
  expect(twoParts).toHaveLength(2);
});

test('works at UTM magnitudes without precision loss', () => {
  const o: XY = [670_123.456, 1_516_789.012];
  const s: Ring = sq(0, 0, 40, 40).map(([x, y]) => [x + o[0], y + o[1]] as XY);
  expect(area(offset([[s]], -6))).toBeCloseTo(28 * 28, 2);
  const strip = bufferPolyline([[o[0], o[1]], [o[0] + 100, o[1]]], 5);
  expect(area(strip)).toBeCloseTo(100 * 10 + Math.PI * 25, 0);
});
