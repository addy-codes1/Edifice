import * as Cesium from 'cesium';
import type { LonLat, MultiPolygon, Ring, XY } from '../engine/types';
import { toLonLat } from '../engine/geometry/frames';

export const llToC3 = (p: LonLat, h = 0): Cesium.Cartesian3 => Cesium.Cartesian3.fromDegrees(p[0], p[1], h);
export const xyToC3 = (p: XY, h = 0): Cesium.Cartesian3 => llToC3(toLonLat(p), h);
export const ringToC3 = (r: Ring, h = 0): Cesium.Cartesian3[] => r.map((p) => xyToC3(p, h));

/** One PolygonHierarchy per polygon of a multipolygon (outer + holes). */
export function hierarchies(mp: MultiPolygon, h = 0): Cesium.PolygonHierarchy[] {
  return mp
    .filter((poly) => poly[0] && poly[0].length >= 3)
    .map((poly) => new Cesium.PolygonHierarchy(ringToC3(poly[0], h), poly.slice(1).map((hole) => new Cesium.PolygonHierarchy(ringToC3(hole, h)))));
}

/** Intersect a screen ray with the ellipsoid raised to `heightM` (the plot's ground plane). */
export function pickGround(viewer: Cesium.Viewer, pos: Cesium.Cartesian2, heightM: number): LonLat | null {
  const ray = viewer.camera.getPickRay(pos);
  if (!ray) return null;
  const e = Cesium.Ellipsoid.WGS84;
  const raised = new Cesium.Ellipsoid(e.radii.x + heightM, e.radii.y + heightM, e.radii.z + heightM);
  const hit = Cesium.IntersectionTests.rayEllipsoid(ray, raised);
  if (!hit) return null;
  const p = Cesium.Ray.getPoint(ray, hit.start);
  const c = Cesium.Cartographic.fromCartesian(p, e);
  return [Cesium.Math.toDegrees(c.longitude), Cesium.Math.toDegrees(c.latitude)];
}
