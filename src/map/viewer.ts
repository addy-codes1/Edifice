/**
 * Cesium viewer, Google Photorealistic 3D Tiles and the BMA fallback.
 * Google's logo and data credits are shown by Cesium's credit display, which stays visible.
 */
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

export type TilesMode = 'google' | 'fallback';

export function createViewer(el: HTMLElement): Cesium.Viewer {
  const viewer = new Cesium.Viewer(el, {
    baseLayer: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    animation: false,
    timeline: false,
    fullscreenButton: false,
    infoBox: false,
    selectionIndicator: false,
    shadows: false,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    contextOptions: { webgl: { preserveDrawingBuffer: true } },
  });
  const scene = viewer.scene;
  scene.globe.baseColor = Cesium.Color.fromCssColorString('#e6e9ed');
  scene.globe.depthTestAgainstTerrain = false;
  scene.screenSpaceCameraController.enableCollisionDetection = false;
  if (scene.skyAtmosphere) scene.skyAtmosphere.show = true;
  scene.fog.enabled = false;
  viewer.cesiumWidget.creditContainer.setAttribute('data-testid', 'credits');
  return viewer;
}

export interface GoogleTiles { tileset: Cesium.Cesium3DTileset }

/**
 * Loads Google Photorealistic 3D Tiles. Resolves 'fallback' when there is no key or the root request
 * fails (bad key, quota, offline). Later tile failures call `onFail` once.
 */
export async function loadGoogleTiles(viewer: Cesium.Viewer, key: string | undefined, onFail: (why: string) => void): Promise<{ mode: TilesMode; tileset?: Cesium.Cesium3DTileset; why?: string }> {
  if (!key) return { mode: 'fallback', why: 'No Google Maps API key is configured.' };
  try {
    const tileset = await Cesium.createGooglePhotorealistic3DTileset({ key, onlyUsingWithGoogleGeocoder: true }, { maximumScreenSpaceError: 16, showCreditsOnScreen: true });
    let failures = 0;
    tileset.tileFailed.addEventListener(() => {
      failures += 1;
      if (failures === 8) onFail('Google tiles stopped loading (quota, key or network).');
    });
    viewer.scene.primitives.add(tileset);
    viewer.scene.globe.show = false;
    viewer.scene.requestRender();
    return { mode: 'google', tileset };
  } catch (e) {
    return { mode: 'fallback', why: e instanceof Error ? e.message : String(e) };
  }
}

interface GeoFeature { properties: { h?: number | null }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }

let fallbackPrimitive: Cesium.Primitive | null = null;
/** Building centroids (lon/lat) by instance id, to hide the buildings that stand on the plot. */
const centroids: { id: string; c: [number, number] }[] = [];
let hidden = new Set<string>();
let pendingHide: [number, number][] | null = null;

function inside(p: [number, number], ring: [number, number][]): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Fallback twin of clipping the photoreal city: hide BMA buildings whose centre is on the plot. */
export function hideBuildingsOnPlot(plot: [number, number][] | null): void {
  pendingHide = plot;
  const prim = fallbackPrimitive;
  if (!prim || !prim.ready) return;
  const next = new Set<string>();
  if (plot && plot.length >= 3) for (const b of centroids) if (inside(b.c, plot)) next.add(b.id);
  const set = (id: string, show: boolean): void => {
    const a = prim.getGeometryInstanceAttributes(id);
    if (a) a.show = Cesium.ShowGeometryInstanceAttribute.toValue(show);
  };
  for (const id of hidden) if (!next.has(id)) set(id, true);
  for (const id of next) set(id, false);
  hidden = next;
}

/** BMA building footprints extruded to their recorded heights on an OpenStreetMap basemap. */
export function showFallback(viewer: Cesium.Viewer, buildings: { features: GeoFeature[] } | null): void {
  const scene = viewer.scene;
  scene.globe.show = true;
  if (viewer.imageryLayers.length === 0) {
    viewer.imageryLayers.addImageryProvider(new Cesium.OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/', maximumLevel: 19 }));
  }
  if (!buildings || fallbackPrimitive) return;
  const instances: Cesium.GeometryInstance[] = [];
  const colour = Cesium.ColorGeometryInstanceAttribute.fromColor(Cesium.Color.fromCssColorString('#b9bec6'));
  let n = 0;
  for (const f of buildings.features) {
    const h = f.properties.h ?? 0;
    if (!(h > 0)) continue;
    const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
    for (const p of polys) {
      const outer = p[0];
      if (!outer || outer.length < 4) continue;
      const id = `b${n++}`;
      centroids.push({ id, c: [outer.reduce((a, q) => a + q[0], 0) / outer.length, outer.reduce((a, q) => a + q[1], 0) / outer.length] });
      instances.push(new Cesium.GeometryInstance({
        id,
        geometry: new Cesium.PolygonGeometry({
          polygonHierarchy: new Cesium.PolygonHierarchy(Cesium.Cartesian3.fromDegreesArray(outer.flat())),
          height: 0,
          extrudedHeight: h,
          vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT,
        }),
        attributes: { color: colour, show: new Cesium.ShowGeometryInstanceAttribute(true) },
      }));
    }
  }
  fallbackPrimitive = new Cesium.Primitive({
    geometryInstances: instances,
    appearance: new Cesium.PerInstanceColorAppearance({ translucent: false, flat: false }),
    asynchronous: true,
    allowPicking: false,
  });
  scene.primitives.add(fallbackPrimitive);
  const check = scene.postRender.addEventListener(() => {
    if (fallbackPrimitive?.ready) { check(); hideBuildingsOnPlot(pendingHide); scene.requestRender(); }
  });
  scene.requestRender();
}
