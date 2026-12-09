import * as Cesium from 'cesium';
import type { LonLat } from '../engine/types';

/** ย.10-8 bounding box (research §11). */
export const ZONE_BBOX = { west: 100.5794, south: 13.7144, east: 100.5964, north: 13.7324 };

export type CameraPreset = 'overhead' | 'street' | 'fit';

function sphereOf(target: LonLat[] | null, baseHeightM: number, heightM: number): Cesium.BoundingSphere {
  const pts = target && target.length >= 3
    ? target.flatMap(([lon, lat]) => [Cesium.Cartesian3.fromDegrees(lon, lat, baseHeightM), Cesium.Cartesian3.fromDegrees(lon, lat, baseHeightM + heightM)])
    : [
        Cesium.Cartesian3.fromDegrees(ZONE_BBOX.west, ZONE_BBOX.south, baseHeightM),
        Cesium.Cartesian3.fromDegrees(ZONE_BBOX.east, ZONE_BBOX.north, baseHeightM),
      ];
  return Cesium.BoundingSphere.fromPoints(pts);
}

/** `heightM`: the tallest design, so the fit frames the building and not just the plot. */
export function cameraPreset(viewer: Cesium.Viewer, preset: CameraPreset, target: LonLat[] | null, baseHeightM = 0, duration = 1.2, heightM = 0): void {
  const s = sphereOf(target, baseHeightM, preset === 'overhead' ? 0 : heightM);
  const r = Math.max(s.radius, 25);
  const plot = target && target.length >= 3;
  const hpr =
    preset === 'overhead' ? new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-89.9), plot ? r * 4.5 : r * 2.6)
      : preset === 'street' ? new Cesium.HeadingPitchRange(Cesium.Math.toRadians(20), Cesium.Math.toRadians(-12), r * 4)
        : new Cesium.HeadingPitchRange(Cesium.Math.toRadians(30), Cesium.Math.toRadians(-42), plot ? r * 3.8 : r * 2.2);
  // Cesium owns the camera; with reduced motion its flights become instant moves
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  viewer.camera.flyToBoundingSphere(s, { offset: hpr, duration: reduce ? 0 : duration });
  viewer.scene.requestRender();
}
