/**
 * Top-down plot drawing. Clicks are projected onto the ground plane at the plot's base height (never
 * onto the photoreal surface, so a click on a roof lands where it looks). Click to add a corner;
 * double-click or click the first corner to close. With a plot, drag a corner to move it and
 * right-click a corner to delete it. The draft lives in the UI store; closing commits the plot.
 */
import * as Cesium from 'cesium';
import type { LonLat } from '../engine/types';
import { llToC3, pickGround } from './toCesium';
import { setUi, uiStore } from '../ui/uiStore';
import { appStore } from '../state/store';
import { cameraPreset } from './camera';

const SNAP_PX = 12;

export class DrawTool {
  private ds = new Cesium.CustomDataSource('draw');
  private handler: Cesium.ScreenSpaceEventHandler | null = null;
  private pts: LonLat[] = [];
  private closed = false;
  private hoverPt: LonLat | null = null;
  private dragIdx = -1;
  private baseH = 0;

  constructor(private viewer: Cesium.Viewer) {
    viewer.dataSources.add(this.ds);
  }

  start(existing: LonLat[] | null, baseH: number): void {
    this.stop();
    this.baseH = baseH;
    this.pts = existing ? existing.map((p) => [p[0], p[1]] as LonLat) : [];
    this.closed = !!existing && existing.length >= 3;
    cameraPreset(this.viewer, 'overhead', existing, baseH, 0.8);
    const h = new Cesium.ScreenSpaceEventHandler(this.viewer.scene.canvas);
    this.handler = h;
    h.setInputAction((ev: Cesium.ScreenSpaceEventHandler.PositionedEvent) => this.click(ev.position), Cesium.ScreenSpaceEventType.LEFT_CLICK);
    h.setInputAction(() => { if (!this.closed && this.pts.length >= 3) this.close(); }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
    h.setInputAction((ev: Cesium.ScreenSpaceEventHandler.MotionEvent) => this.move(ev.endPosition), Cesium.ScreenSpaceEventType.MOUSE_MOVE);
    h.setInputAction((ev: Cesium.ScreenSpaceEventHandler.PositionedEvent) => this.down(ev.position), Cesium.ScreenSpaceEventType.LEFT_DOWN);
    h.setInputAction(() => this.up(), Cesium.ScreenSpaceEventType.LEFT_UP);
    h.setInputAction((ev: Cesium.ScreenSpaceEventHandler.PositionedEvent) => this.remove(ev.position), Cesium.ScreenSpaceEventType.RIGHT_CLICK);
    this.publish();
  }

  stop(): void {
    this.handler?.destroy();
    this.handler = null;
    this.ds.entities.removeAll();
    this.viewer.scene.screenSpaceCameraController.enableInputs = true;
    this.viewer.scene.requestRender();
  }

  /** Programmatic input (tests and keyboard users): add a corner at lon/lat. */
  addPoint(p: LonLat): void {
    if (this.closed) return;
    this.pts.push(p);
    this.publish();
  }

  private screenOf(p: LonLat): Cesium.Cartesian2 | undefined {
    return this.viewer.scene.cartesianToCanvasCoordinates(llToC3(p, this.baseH), new Cesium.Cartesian2());
  }

  private vertexAt(pos: Cesium.Cartesian2): number {
    for (let i = 0; i < this.pts.length; i++) {
      const s = this.screenOf(this.pts[i]);
      if (s && Math.hypot(s.x - pos.x, s.y - pos.y) <= SNAP_PX) return i;
    }
    return -1;
  }

  private click(pos: Cesium.Cartesian2): void {
    if (this.closed) return;
    const v = this.vertexAt(pos);
    if (v === 0 && this.pts.length >= 3) { this.close(); return; }
    const p = pickGround(this.viewer, pos, this.baseH);
    if (!p) return;
    const last = this.pts[this.pts.length - 1];
    if (last && Math.abs(last[0] - p[0]) < 1e-9 && Math.abs(last[1] - p[1]) < 1e-9) return;
    this.pts.push(p);
    this.publish();
  }

  private close(): void {
    this.closed = true;
    this.commit();
    setUi({ drawing: false, draft: null });
  }

  private commit(): void {
    if (this.pts.length < 3) return;
    const prev = appStore.getState().state.plot;
    appStore.getState().set({ plot: { lonlat: this.pts.map((p) => [p[0], p[1]] as LonLat), ...(prev?.deedAreaM2 ? { deedAreaM2: prev.deedAreaM2 } : {}) } });
  }

  private down(pos: Cesium.Cartesian2): void {
    if (!this.closed) return;
    const v = this.vertexAt(pos);
    if (v < 0) return;
    this.dragIdx = v;
    this.viewer.scene.screenSpaceCameraController.enableInputs = false;
  }

  private up(): void {
    if (this.dragIdx < 0) return;
    this.dragIdx = -1;
    this.viewer.scene.screenSpaceCameraController.enableInputs = true;
    this.commit();
  }

  private move(pos: Cesium.Cartesian2): void {
    const p = pickGround(this.viewer, pos, this.baseH);
    if (this.dragIdx >= 0 && p) {
      this.pts[this.dragIdx] = p;
      this.publish();
      return;
    }
    if (!this.closed) {
      this.hoverPt = p;
      this.render();
    }
  }

  private remove(pos: Cesium.Cartesian2): void {
    const v = this.vertexAt(pos);
    if (v < 0) return;
    if (this.closed && this.pts.length <= 3) return;
    this.pts.splice(v, 1);
    if (this.closed) this.commit();
    this.publish();
  }

  private publish(): void {
    setUi({ draft: [...this.pts] });
    this.render();
  }

  private render(): void {
    this.ds.entities.removeAll();
    const h = this.baseH + 0.5;
    const line = [...this.pts, ...(this.closed ? [this.pts[0]] : this.hoverPt ? [this.hoverPt] : [])];
    if (line.length >= 2) {
      const ink = Cesium.Color.fromCssColorString('#14181f');
      this.ds.entities.add({ polyline: { positions: line.map((p) => llToC3(p, h)), width: 3, material: new Cesium.PolylineOutlineMaterialProperty({ color: ink, outlineColor: Cesium.Color.WHITE, outlineWidth: 1.5 }), depthFailMaterial: ink.withAlpha(0.6) } });
    }
    if (this.pts.length >= 3) {
      this.ds.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(this.pts.map((p) => llToC3(p, h))), height: h, material: Cesium.Color.fromCssColorString('#14181f').withAlpha(0.12) } });
    }
    this.pts.forEach((p, i) => {
      this.ds.entities.add({
        id: `vertex:${i}`, position: llToC3(p, h),
        point: { pixelSize: i === 0 && !this.closed ? 13 : 10, color: Cesium.Color.WHITE, outlineColor: Cesium.Color.fromCssColorString('#14181f'), outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY },
      });
    });
    this.viewer.scene.requestRender();
  }
}

/** For keyboard/test input of corners while drawing. */
export function isDrawing(): boolean {
  return uiStore.getState().drawing;
}
