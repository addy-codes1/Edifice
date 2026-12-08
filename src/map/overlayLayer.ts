/**
 * Rule geometry, drawn while a rule row is hovered or a play-through step is shown: removed volumes in
 * red, the height-vs-road plane, the fire-lane ring, the access corridor and the open space.
 */
import * as Cesium from 'cesium';
import type { Evaluation } from '../engine/evaluate';
import type { AppState } from '../state/schema';
import type { MultiPolygon, XY } from '../engine/types';
import { CUT_ORDER, farEdge, HIGH_RISE_RING_M, type Cut } from '../engine/envelope/allowed';
import { difference, intersection, offset } from '../engine/geometry/clip';
import { hierarchies, xyToC3 } from './toCesium';
import { activeDesigns } from './floorsLayer';
import type { UiState } from '../ui/uiStore';
import type { Design } from '../engine/designs/strategy';

const RED = Cesium.Color.fromCssColorString('#e5484d').withAlpha(0.38);

export class OverlayLayer {
  private ds = new Cesium.CustomDataSource('overlay');
  private key: unknown[] = [];

  constructor(viewer: Cesium.Viewer) {
    viewer.dataSources.add(this.ds);
  }

  /** Number of overlay shapes drawn (for tests). */
  count(): number {
    return this.ds.entities.values.length;
  }

  render(e: Evaluation | null, s: AppState, u: UiState): void {
    const step = s.view.playthrough;
    const key = [e, u.ruleHover, step, u.baseHeightM, s.view.design, u.compareSwap];
    if (key.every((k, i) => k === this.key[i])) return;
    this.key = key;
    this.ds.entities.removeAll();
    if (!e || e.site.issues.length) return;
    const base = u.baseHeightM;
    const { solid } = activeDesigns(e, s, u);
    if (step !== undefined && e.playthrough[step]) {
      const st = e.playthrough[step];
      const heights = storeyHeights(solid);
      for (const r of st.removed) this.volume(r.poly, heights.get(r.storeyIndex), base, RED);
      if (st.cut === 'E-4') this.plane(e, solid, base);
      return;
    }
    const id = u.ruleHover;
    if (!id) return;
    if ((CUT_ORDER as string[]).includes(id)) {
      const heights = storeyHeights(solid);
      for (const env of solid.envelope) this.volume(env.removed[id as Cut], heights.get(env.storey.index), base, RED);
      if (id === 'E-4') this.plane(e, solid, base);
      return;
    }
    const fp = solid.storeys[0]?.plate ?? [];
    const plot: MultiPolygon = [e.site.plot];
    if (id === 'E-5') this.flat(difference(intersection(offset(fp, HIGH_RISE_RING_M), plot), fp), base, Cesium.Color.fromCssColorString('#ff9f0a').withAlpha(0.7));
    else if (id === 'G-3' || id === 'G-3-ROAD') this.flat(offset(plot, -6), base, Cesium.Color.fromCssColorString('#0a84ff').withAlpha(0.45));
    else if (id.startsWith('A-3') || id.startsWith('A-4') || id.startsWith('A-5')) this.flat(difference(plot, fp), base, Cesium.Color.fromCssColorString('#30d158').withAlpha(0.55));
  }

  private volume(mp: MultiPolygon, h: [number, number] | undefined, base: number, colour: Cesium.Color): void {
    if (!h || mp.length === 0) return;
    for (const hy of hierarchies(mp, base)) this.ds.entities.add({ polygon: { hierarchy: hy, height: base + h[0], extrudedHeight: base + h[1], material: colour } });
  }

  private flat(mp: MultiPolygon, base: number, colour: Cesium.Color): void {
    for (const hy of hierarchies(mp, base + 0.3)) this.ds.entities.add({ polygon: { hierarchy: hy, height: base + 0.3, material: colour } });
  }

  /** The 2:1 plane rising from the governing road's far edge over the plot. */
  private plane(e: Evaluation, d: Design, base: number): void {
    const fe = farEdge(e.site);
    if (!fe) return;
    const ring = e.site.plot[0];
    const line = fe.line;
    // the far-edge segment nearest the plot, and the direction toward the plot
    let best = 0, bd = Infinity;
    const c: XY = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length];
    for (let i = 0; i + 1 < line.length; i++) {
      const m: XY = [(line[i][0] + line[i + 1][0]) / 2, (line[i][1] + line[i + 1][1]) / 2];
      const dd = Math.hypot(m[0] - c[0], m[1] - c[1]);
      if (dd < bd) { bd = dd; best = i; }
    }
    const a = line[best], b = line[best + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const u: XY = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    let n: XY = [-u[1], u[0]];
    if ((c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1] < 0) n = [-n[0], -n[1]];
    let depth = 0, sMin = Infinity, sMax = -Infinity;
    for (const p of ring) {
      depth = Math.max(depth, (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1]);
      const sv = (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
      sMin = Math.min(sMin, sv); sMax = Math.max(sMax, sv);
    }
    const top = Math.min(depth, (d.totals.topM || 60) / 2 + 10);
    const P = (sv: number, dv: number): XY => [a[0] + u[0] * sv + n[0] * dv, a[1] + u[1] * sv + n[1] * dv];
    const pts = [
      xyToC3(P(sMin - 5, 0), base), xyToC3(P(sMax + 5, 0), base),
      xyToC3(P(sMax + 5, top), base + 2 * top), xyToC3(P(sMin - 5, top), base + 2 * top),
    ];
    this.ds.entities.add({ polygon: { hierarchy: new Cesium.PolygonHierarchy(pts), perPositionHeight: true, material: Cesium.Color.fromCssColorString('#ff9f0a').withAlpha(0.28), outline: true, outlineColor: Cesium.Color.fromCssColorString('#ff9f0a') } });
  }
}

function storeyHeights(d: Design): Map<number, [number, number]> {
  const m = new Map<number, [number, number]>();
  for (const env of d.envelope) m.set(env.storey.index, [env.storey.bottomM, env.storey.topM]);
  for (const s of [...d.basement, ...d.storeys]) m.set(s.storey.index, [s.storey.bottomM, s.storey.topM]);
  return m;
}
