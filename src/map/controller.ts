/**
 * Owns the Cesium viewer and its layers, and redraws them from the store. Loaded lazily so the app
 * shell renders before Cesium arrives.
 */
import * as Cesium from 'cesium';
import { appStore, type AppStore } from '../state/store';
import { uiStore, setUi, type UiState } from '../ui/uiStore';
import { createViewer, hideBuildingsOnPlot, loadGoogleTiles, showFallback } from './viewer';
import { cameraPreset } from './camera';
import { ringToC3 } from './toCesium';
import { loadBuildings } from '../state/loadData';
import { toLonLat } from '../engine/geometry/frames';
import type { LonLat } from '../engine/types';
import { PlotLayer } from './plotLayer';
import { FloorsLayer } from './floorsLayer';
import { OverlayLayer } from './overlayLayer';
import { DrawTool } from './drawTool';

export class MapController {
  readonly viewer: Cesium.Viewer;
  private tileset: Cesium.Cesium3DTileset | undefined;
  private zoneDS = new Cesium.CustomDataSource('zone');
  readonly plot: PlotLayer;
  readonly floors: FloorsLayer;
  readonly overlay: OverlayLayer;
  readonly draw: DrawTool;
  private unsub: (() => void)[] = [];
  private zoneDrawn = false;
  private lastPlotKey = '';
  private destroyed = false;
  private fitPending = false;

  private designHeight(s: AppStore): number {
    return Math.max(0, ...(s.evaluation?.designs.map((d) => d.totals.topM) ?? [0]));
  }

  constructor(el: HTMLElement) {
    this.viewer = createViewer(el);
    this.viewer.dataSources.add(this.zoneDS);
    this.plot = new PlotLayer(this.viewer);
    this.floors = new FloorsLayer(this.viewer);
    this.overlay = new OverlayLayer(this.viewer);
    this.draw = new DrawTool(this.viewer);
    cameraPreset(this.viewer, 'fit', null, 0, 0);
  }

  async start(key: string | undefined): Promise<void> {
    const res = await loadGoogleTiles(this.viewer, key, (why) => this.toFallback(why));
    if (this.destroyed) return;
    if (res.mode === 'google') {
      this.tileset = res.tileset;
      setUi({ tiles: 'google' });
      this.plot.setTileset(this.tileset);
    } else {
      await this.toFallback(res.why ?? 'Google tiles unavailable.');
    }
    this.unsub.push(appStore.subscribe((s, prev) => this.onApp(s, prev)));
    this.unsub.push(uiStore.subscribe((s, prev) => this.onUi(s, prev)));
    this.onApp(appStore.getState(), null);
    this.onUi(uiStore.getState(), null);
  }

  private async toFallback(why: string): Promise<void> {
    if (this.tileset) {
      this.viewer.scene.primitives.remove(this.tileset);
      this.tileset = undefined;
      this.plot.setTileset(undefined);
    }
    setUi({ tiles: 'fallback', tilesWhy: why, baseHeightM: 0 });
    showFallback(this.viewer, null);
    const b = await loadBuildings();
    if (!this.destroyed) showFallback(this.viewer, b);
  }

  /** Ground height at a point: sampled from the photoreal tiles (with clipping off), 0 in fallback. */
  async sampleBase(at: LonLat): Promise<number> {
    if (!this.tileset) return 0;
    const clip = this.tileset.clippingPolygons;
    const was = clip ? clip.enabled : false;
    if (clip) clip.enabled = false;
    try {
      const [c] = await this.viewer.scene.sampleHeightMostDetailed([Cesium.Cartographic.fromDegrees(at[0], at[1])], [], 1);
      return c && Number.isFinite(c.height) ? c.height : 0;
    } catch {
      return 0;
    } finally {
      if (clip) clip.enabled = was;
    }
  }

  private onApp(s: AppStore, prev: AppStore | null): void {
    const ui = uiStore.getState();
    if (s.data && !this.zoneDrawn) {
      this.zoneDrawn = true;
      this.drawZone(s, ui.baseHeightM);
      if (this.tileset && !s.state.plot) {
        // before any plot exists, take the ground height at the zone centre (spec call 14)
        const r = s.data.zone[0];
        const c = toLonLat([r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]);
        void this.sampleBase(c).then((h) => { if (!this.destroyed && !appStore.getState().state.plot) setUi({ baseHeightM: h }); });
      }
    }
    const plotKey = JSON.stringify(s.state.plot?.lonlat ?? null);
    if (plotKey !== this.lastPlotKey) {
      this.lastPlotKey = plotKey;
      const lonlat = s.state.plot?.lonlat ?? null;
      hideBuildingsOnPlot(lonlat);
      if (lonlat && lonlat.length >= 3) {
        const c: LonLat = [lonlat.reduce((a, p) => a + p[0], 0) / lonlat.length, lonlat.reduce((a, p) => a + p[1], 0) / lonlat.length];
        void this.sampleBase(c).then((h) => { if (!this.destroyed) setUi({ baseHeightM: h }); });
        this.fitPending = true;
      }
    }
    // frame a new plot once its designs exist, so the fit includes the building's height
    if (this.fitPending && s.evaluation && s.evaluation !== prev?.evaluation && !ui.drawing) {
      this.fitPending = false;
      cameraPreset(this.viewer, 'fit', s.state.plot?.lonlat ?? null, ui.baseHeightM, 1.2, this.designHeight(s));
    }
    if (s.evaluation !== prev?.evaluation || s.state !== prev?.state) this.redraw(s, ui);
  }

  /** The ย.10-8 boundary as a raised dashed line that shows through buildings (photoreal or fallback). */
  private drawZone(s: AppStore, baseH: number): void {
    if (!s.data) return;
    this.zoneDS.entities.removeAll();
    const ring = s.data.zone[0];
    const colour = Cesium.Color.fromCssColorString('#7a5cff');
    this.zoneDS.entities.add({
      id: 'zone-boundary',
      polyline: {
        positions: ringToC3([...ring, ring[0]], baseH + 1.5),
        width: 3,
        material: new Cesium.PolylineDashMaterialProperty({ color: colour, dashLength: 18 }),
        depthFailMaterial: new Cesium.PolylineDashMaterialProperty({ color: colour.withAlpha(0.55), dashLength: 18 }),
      },
    });
  }

  private onUi(u: UiState, prev: UiState | null): void {
    const s = appStore.getState();
    if (u.baseHeightM !== prev?.baseHeightM && this.zoneDrawn) this.drawZone(s, u.baseHeightM);
    if (u.camera && u.camera !== prev?.camera) cameraPreset(this.viewer, u.camera.preset, s.state.plot?.lonlat ?? null, u.baseHeightM, 1.2, this.designHeight(s));
    if (u.drawing !== prev?.drawing) {
      if (u.drawing) this.draw.start(s.state.plot?.lonlat ?? null, u.baseHeightM);
      else this.draw.stop();
    }
    if (u.baseHeightM !== prev?.baseHeightM || u.hover !== prev?.hover || u.selected !== prev?.selected || u.ruleHover !== prev?.ruleHover || u.compareSwap !== prev?.compareSwap || u.drawing !== prev?.drawing) this.redraw(s, u);
  }

  private redraw(s: AppStore, u: UiState): void {
    const e = s.evaluation;
    const plotLL = s.state.plot?.lonlat ?? null;
    this.plot.render(plotLL && !u.drawing ? plotLL : null, e, u.baseHeightM);
    this.floors.render(u.drawing ? null : e, s.state, u);
    this.overlay.render(u.drawing ? null : e, s.state, u);
    this.viewer.scene.requestRender();
  }

  /** Centroid of the plot in lon/lat, for tests and callouts. */
  static centroid(e: { site: { plot: [number, number][][] } }): LonLat | null {
    const r = e.site.plot[0];
    if (!r || r.length < 3) return null;
    return toLonLat([r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]);
  }

  destroy(): void {
    this.destroyed = true;
    for (const u of this.unsub) u();
    this.draw.stop();
    this.viewer.destroy();
  }
}
