import { test, expect } from 'vitest';
import { frontageRuns, fitAlignedRect, accessCorridorOK, chamferTriangle } from './fit';
import { area } from './measure';
import type { Ring, XY } from '../types';

const sq = (x0: number, y0: number, x1: number, y1: number): Ring => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const road: XY[][] = [[[-50, -6], [90, -6]]];

test('frontageRuns: 40 m edge on a road centreline 6 m away with ROW 12', () => {
  const runs = frontageRuns(sq(0, 0, 40, 40), road, 12);
  expect(runs).toHaveLength(1);
  expect(runs[0].edgeIdx).toEqual([0]);
  expect(runs[0].lengthM).toBeCloseTo(40, 9);
  // 7.6 m from the centreline is beyond ROW/2 + 1.5 = 7.5 m
  expect(frontageRuns(sq(0, 1.6, 40, 40), road, 12)).toHaveLength(0);
});

test('frontageRuns: two edges on the same road separated by a notch are two runs; longest first', () => {
  const notched: Ring = [[0, 0], [12, 0], [12, 5], [25, 5], [25, 0], [40, 0], [40, 40], [0, 40]];
  const runs = frontageRuns(notched, road, 12);
  expect(runs.map((r) => r.edgeIdx)).toEqual([[4], [0]]);
  expect(runs[0].lengthM).toBeCloseTo(15, 9);
  expect(runs[1].lengthM).toBeCloseTo(12, 9);
});

test('frontageRuns: consecutive qualifying edges merge, including across the ring start', () => {
  // front edge split into two collinear edges, with the ring starting in the middle of it
  const ring: Ring = [[20, 0], [40, 0], [40, 40], [0, 40], [0, 0]];
  const runs = frontageRuns(ring, road, 12);
  expect(runs).toHaveLength(1);
  expect(runs[0].edgeIdx).toEqual([4, 0]);
  expect(runs[0].lengthM).toBeCloseTo(40, 9);
});

test('frontageRuns: edge at 30° to the road is not frontage', () => {
  const r: XY[][] = [[[-50, -5], [50, -5]]];
  const t30 = 20 * Math.tan(Math.PI / 6);
  expect(frontageRuns([[0, 0], [20, t30], [0, 40]], r, 20)).toHaveLength(0);
  const t15 = 20 * Math.tan(Math.PI / 12);
  expect(frontageRuns([[0, 0], [20, t15], [0, 40]], r, 20)).toHaveLength(1);
});

test('fitAlignedRect in 28×28 square, depth 20, posT 0 sits at the back', () => {
  // axis +x with the road to its right (south): front = low y, back = high y
  const rect = fitAlignedRect([[sq(6, 6, 34, 34)]], [1, 0], 20, 0)!;
  expect(rect).not.toBeNull();
  expect(area([rect])).toBeCloseTo(28 * 20, 3);
  const ys = rect.map((p) => p[1]);
  expect(Math.max(...ys)).toBeCloseTo(34, 3); // touches the back edge
  expect(Math.min(...ys)).toBeCloseTo(14, 3);
  const front = fitAlignedRect([[sq(6, 6, 34, 34)]], [1, 0], 20, 1)!;
  expect(Math.min(...front.map((p) => p[1]))).toBeCloseTo(6, 3);
});

test('fitAlignedRect avoids a notch by taking the widest free span', () => {
  // 40×40 with a 10×10 bite out of the back-left corner; depth 10 at the back must sit right of it
  const bitten: Ring = [[0, 0], [40, 0], [40, 40], [10, 40], [10, 30], [0, 30]];
  const rect = fitAlignedRect([[bitten]], [1, 0], 10, 0)!;
  expect(area([rect])).toBeCloseTo(30 * 10, 3);
  expect(Math.min(...rect.map((p) => p[0]))).toBeCloseTo(10, 3);
});

test('fitAlignedRect returns null when the area is narrower than 4 m', () => {
  expect(fitAlignedRect([[sq(0, 0, 3.5, 40)]], [1, 0], 20, 0.5)).toBeNull();
  expect(fitAlignedRect([], [1, 0], 20, 0.5)).toBeNull();
});

test('accessCorridorOK: flag lot with 10 m neck fails, 14 m neck passes', () => {
  // road along y = 0; neck from the road up to a 40×40 body at y ∈ [30, 70]
  const flag = (neck: number): Ring => [[0, 0], [neck, 0], [neck, 30], [40, 30], [40, 70], [0, 70], [0, 30]];
  const footprint = [[sq(8, 40, 32, 62)]];
  expect(accessCorridorOK([flag(10)], [[[0, 0], [10, 0]]], footprint)).toBe(false);
  expect(accessCorridorOK([flag(14)], [[[0, 0], [14, 0]]], footprint)).toBe(true);
  expect(accessCorridorOK([flag(14)], [[[0, 0], [14, 0]]], [])).toBe(false);
});

test('chamferTriangle at a 90° corner with leg 2.828 has area 4.0', () => {
  const tri = chamferTriangle(sq(0, 0, 40, 40), 0, 2.828);
  expect(tri).toHaveLength(3);
  expect(area([tri])).toBeCloseTo(4.0, 2);
});
