/**
 * The plot: white outline, a flat ground fill at the base height, clipping of the photoreal city
 * inside the plot, road-facing edges coloured by road with clickable chips, the planned road edge, and
 * issue markers.
 */
import * as Cesium from 'cesium';
import type { LonLat, XY } from '../engine/types';
import type { Evaluation } from '../engine/evaluate';
import { llToC3, xyToC3 } from './toCesium';
import { setUi } from '../ui/uiStore';
import { roadChipText } from '../ui/copy';

export const ROAD_COLOURS = ['#0a84ff', '#ff9f0a', '#30d158', '#bf5af2', '#ff375f', '#64d2ff'];

export class PlotLayer {
  private ds = new Cesium.CustomDataSource('plot');
  private tileset: Cesium.Cesium3DTileset | undefined;
  private clipKey = '';
  private handler: Cesium.ScreenSpaceEventHandler;

  constructor(private viewer: Cesium.Viewer) {
    viewer.dataSources.add(this.ds);
    this.handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    this.handler.setInputAction((ev: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(ev.position);
      const id = picked?.id instanceof Cesium.Entity ? picked.id.id : '';
      if (typeof id === 'string' && id.startsWith('chip:')) setUi({ roadQuestion: id.slice(5) });
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  }

  setTileset(t: Cesium.Cesium3DTileset | undefined): void {
    this.tileset = t;
    this.clipKey = '';
  }

  private clip(lonlat: LonLat[] | null): void {
    if (!this.tileset) return;
    const key = JSON.stringify(lonlat);
    if (key === this.clipKey) return;
    this.clipKey = key;
    if (!lonlat || lonlat.length < 3) {
      this.tileset.clippingPolygons = new Cesium.ClippingPolygonCollection({ polygons: [] });
      return;
    }
    this.tileset.clippingPolygons = new Cesium.ClippingPolygonCollection({
      polygons: [new Cesium.ClippingPolygon({ positions: lonlat.map((p) => llToC3(p)) })],
    });
  }

  render(lonlat: LonLat[] | null, e: Evaluation | null, baseH: number): void {
    this.ds.entities.removeAll();
    this.clip(lonlat);
    if (!lonlat || lonlat.length < 3) return;
    const ring = [...lonlat, lonlat[0]];
    this.ds.entities.add({
      id: 'plot-fill',
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(lonlat.map((p) => llToC3(p, baseH))),
        height: baseH,
        material: Cesium.Color.fromCssColorString(this.tileset ? '#cfcac0' : '#ffffff').withAlpha(this.tileset ? 1 : 0.55),
      },
    });
    this.ds.entities.add({
      id: 'plot-outline',
      polyline: { positions: ring.map((p) => llToC3(p, baseH + 0.4)), width: 3, material: Cesium.Color.WHITE, depthFailMaterial: Cesium.Color.WHITE.withAlpha(0.6) },
    });
    if (!e) return;
    const site = e.site;
    // issue markers
    for (const [i, iss] of site.issues.entries()) {
      if (!iss.at) continue;
      this.ds.entities.add({
        id: `issue:${i}`,
        position: xyToC3(iss.at, baseH + 2),
        point: { pixelSize: 14, color: Cesium.Color.fromCssColorString('#e5484d'), outlineColor: Cesium.Color.WHITE, outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY },
        label: { text: iss.name ?? iss.code, font: '600 13px system-ui', fillColor: Cesium.Color.WHITE, showBackground: true, backgroundColor: Cesium.Color.fromCssColorString('#e5484d'), pixelOffset: new Cesium.Cartesian2(0, -22), disableDepthTestDistance: Number.POSITIVE_INFINITY },
      });
    }
    if (site.issues.length) return;
    const pr = site.plot[0];
    const n = pr.length;
    site.roads.forEach((rr, k) => {
      const colour = Cesium.Color.fromCssColorString(ROAD_COLOURS[k % ROAD_COLOURS.length]);
      for (const run of rr.allRuns) {
        const pts: XY[] = [pr[run.edgeIdx[0]], ...run.edgeIdx.map((i) => pr[(i + 1) % n])];
        this.ds.entities.add({ polyline: { positions: pts.map((p) => xyToC3(p, baseH + 0.6)), width: 7, material: rr.isPublic ? colour : colour.withAlpha(0.35), depthFailMaterial: colour.withAlpha(0.5) } });
      }
      const e0 = rr.run.edgeIdx[Math.floor(rr.run.edgeIdx.length / 2)];
      const mid: XY = [(pr[e0][0] + pr[(e0 + 1) % n][0]) / 2, (pr[e0][1] + pr[(e0 + 1) % n][1]) / 2];
      this.ds.entities.add({
        id: `chip:${rr.road.id}`,
        position: xyToC3(mid, baseH + 3),
        label: {
          text: roadChipText(rr), font: '600 12px system-ui', fillColor: Cesium.Color.WHITE, showBackground: true,
          backgroundColor: colour.withAlpha(0.92), backgroundPadding: new Cesium.Cartesian2(8, 5),
          disableDepthTestDistance: Number.POSITIVE_INFINITY, verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        },
      });
      // planned widening: the road edge the setbacks are measured from
      if (rr.width.wideningShiftIntoPlot_m > 0) {
        const a = pr[rr.run.edgeIdx[0]], b = pr[(rr.run.edgeIdx[rr.run.edgeIdx.length - 1] + 1) % n];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const s = rr.width.wideningShiftIntoPlot_m;
        const inward: XY = [(-(b[1] - a[1]) / l) * s, ((b[0] - a[0]) / l) * s];
        const line: XY[] = [[a[0] + inward[0], a[1] + inward[1]], [b[0] + inward[0], b[1] + inward[1]]];
        this.ds.entities.add({
          id: `planned:${rr.road.id}`,
          polyline: { positions: line.map((p) => xyToC3(p, baseH + 0.7)), width: 3, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.fromCssColorString('#ff9f0a'), dashLength: 12 }) },
        });
      }
    });
  }
}
