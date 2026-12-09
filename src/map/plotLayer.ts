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

/** Map ink: roads are told apart by number, not colour (colour in the 3D layer means over, hover or glass). */
const INK = Cesium.Color.fromCssColorString('#14181f');
const PAPER = Cesium.Color.fromCssColorString('#ffffff');
const LABEL_FONT = '500 12px Inter, system-ui, sans-serif';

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
        material: this.tileset ? Cesium.Color.fromCssColorString('#c9ced5') : INK.withAlpha(0.1),
      },
    });
    this.ds.entities.add({
      id: 'plot-outline',
      polyline: { positions: ring.map((p) => llToC3(p, baseH + 0.4)), width: 3, material: new Cesium.PolylineOutlineMaterialProperty({ color: PAPER, outlineColor: INK, outlineWidth: 1 }), depthFailMaterial: PAPER.withAlpha(0.6) },
    });
    if (!e) return;
    const site = e.site;
    // issue markers
    for (const [i, iss] of site.issues.entries()) {
      if (!iss.at) continue;
      this.ds.entities.add({
        id: `issue:${i}`,
        position: xyToC3(iss.at, baseH + 2),
        point: { pixelSize: 12, color: INK, outlineColor: PAPER, outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY },
        label: { text: iss.name ?? iss.code, font: LABEL_FONT, fillColor: PAPER, showBackground: true, backgroundColor: INK.withAlpha(0.9), pixelOffset: new Cesium.Cartesian2(0, -20), disableDepthTestDistance: Number.POSITIVE_INFINITY },
      });
    }
    if (site.issues.length) return;
    const pr = site.plot[0];
    const n = pr.length;
    site.roads.forEach((rr, k) => {
      const edge = rr.isPublic ? INK : INK.withAlpha(0.35);
      for (const run of rr.allRuns) {
        const pts: XY[] = [pr[run.edgeIdx[0]], ...run.edgeIdx.map((i) => pr[(i + 1) % n])];
        this.ds.entities.add({ polyline: { positions: pts.map((p) => xyToC3(p, baseH + 0.6)), width: 6, material: new Cesium.PolylineOutlineMaterialProperty({ color: edge, outlineColor: PAPER, outlineWidth: 1.5 }), depthFailMaterial: INK.withAlpha(0.5) } });
      }
      const e0 = rr.run.edgeIdx[Math.floor(rr.run.edgeIdx.length / 2)];
      const mid: XY = [(pr[e0][0] + pr[(e0 + 1) % n][0]) / 2, (pr[e0][1] + pr[(e0 + 1) % n][1]) / 2];
      this.ds.entities.add({
        id: `chip:${rr.road.id}`,
        position: xyToC3(mid, baseH + 3),
        label: {
          text: `${k + 1}  ${roadChipText(rr)}`, font: LABEL_FONT, fillColor: PAPER, showBackground: true,
          backgroundColor: INK.withAlpha(0.9), backgroundPadding: new Cesium.Cartesian2(8, 5),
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
          polyline: { positions: line.map((p) => xyToC3(p, baseH + 0.7)), width: 3, material: new Cesium.PolylineDashMaterialProperty({ color: INK, gapColor: PAPER.withAlpha(0.9), dashLength: 8 }) },
        });
      }
    });
  }
}
