import { test, expect } from 'vitest';
import { area, perimeter, distToPolyline, angleBetween, isSelfIntersecting } from './measure';
import type { Ring, XY } from '../types';

const square: Ring = [[0, 0], [40, 0], [40, 40], [0, 40]];
// 40×40 minus the top-right 20×20
const L: Ring = [[0, 0], [40, 0], [40, 20], [20, 20], [20, 40], [0, 40]];

test('area of 40×40 square is 1600; L-shape 1200', () => {
  expect(area([square])).toBeCloseTo(1600, 9);
  expect(area([L])).toBeCloseTo(1200, 9);
  // orientation-agnostic, holes subtracted, multipolygons summed
  expect(area([[...square].reverse()])).toBeCloseTo(1600, 9);
  const hole: Ring = [[10, 10], [10, 20], [20, 20], [20, 10]];
  expect(area([square, hole])).toBeCloseTo(1500, 9);
  expect(area([[square], [L]])).toBeCloseTo(2800, 9);
  expect(area([])).toBe(0);
});

test('perimeter of a 40×40 square is 160', () => {
  expect(perimeter(square)).toBeCloseTo(160, 9);
});

test('distToPolyline perpendicular and endpoint cases', () => {
  expect(distToPolyline([0, 5], [[-10, 0], [10, 0]])).toBeCloseTo(5, 9);
  expect(distToPolyline([-3, 4], [[0, 0], [10, 0]])).toBeCloseTo(5, 9);
  expect(distToPolyline([5, 5], [[0, 0], [10, 0], [10, 10]])).toBeCloseTo(5, 9);
});

test('angleBetween is direction-agnostic and within 0–90', () => {
  const x: [XY, XY] = [[0, 0], [10, 0]];
  expect(angleBetween(x, [[0, 0], [-10, 0]])).toBeCloseTo(0, 9);
  expect(angleBetween(x, [[0, 0], [0, 5]])).toBeCloseTo(90, 9);
  expect(angleBetween(x, [[0, 0], [-10, 10]])).toBeCloseTo(45, 9);
  expect(angleBetween(x, [[0, 0], [10, 10 * Math.tan(Math.PI / 6)]])).toBeCloseTo(30, 9);
});

test('isSelfIntersecting detects bow-tie', () => {
  expect(isSelfIntersecting([[0, 0], [10, 10], [10, 0], [0, 10]])).toBe(true);
  expect(isSelfIntersecting(square)).toBe(false);
  expect(isSelfIntersecting(L)).toBe(false);
  // a vertex touching a non-adjacent edge counts
  expect(isSelfIntersecting([[0, 0], [10, 0], [10, 10], [5, 0], [0, 10]])).toBe(true);
});
