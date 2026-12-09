/**
 * Design floors as extruded bands (one entity per storey), the allowed space as glass, the other
 * design as a dashed outline in Compare, and a red label over floors past a limit. Storeys are picked
 * on hover/click and linked both ways with the Floors table through the UI store.
 */
import * as Cesium from 'cesium';
import type { Evaluation } from '../engine/evaluate';
import type { AppState } from '../state/schema';
import type { Design } from '../engine/designs/strategy';
import type { StoreyUse } from '../engine/designs/types';
import { hierarchies, xyToC3 } from './toCesium';
import { setUi, uiStore, type UiState } from '../ui/uiStore';
import { ruleText } from '../engine/rules/ruleText';

/** Floor bands by use, in neutral greys: colour in the 3D layer is kept for over (red) and hover (yellow). */
const USE_COLOUR: Record<StoreyUse, string> = {
  residential: '#eef0f3', hotel: '#eef0f3', office: '#eef0f3', lobby: '#c9ced5', shops: '#c9ced5', parking: '#8a929e', 'basement-parking': '#5a6472',
};
const HOVER = Cesium.Color.fromCssColorString('#ffd60a');
const OVER = Cesium.Color.fromCssColorString('#e5484d');

export function activeDesigns(e: Evaluation, s: AppState, u: Pick<UiState, 'compareSwap'>): { solid: Design; outline: Design | null } {
  const [A, B] = e.designs;
  if (s.view.design === 'B') return { solid: B, outline: null };
  if (s.view.design === 'compare') return u.compareSwap ? { solid: B, outline: A } : { solid: A, outline: B };
  return { solid: A, outline: null };
}

export class FloorsLayer {
  private ds = new Cesium.CustomDataSource('floors');
  private handler: Cesium.ScreenSpaceEventHandler;
  private builtFor: unknown[] = [];
  private storeyEntities = new Map<string, { entity: Cesium.Entity; base: Cesium.Color }>();

  constructor(private viewer: Cesium.Viewer) {
    viewer.dataSources.add(this.ds);
    this.handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    const idAt = (pos: Cesium.Cartesian2): { design: 'A' | 'B'; index: number } | null => {
      const picked = viewer.scene.pick(pos);
      const id = picked?.id instanceof Cesium.Entity ? picked.id.id : '';
      const m = typeof id === 'string' ? /^storey:(A|B):(-?\d+)$/.exec(id) : null;
      return m ? { design: m[1] as 'A' | 'B', index: Number(m[2]) } : null;
    };
    this.handler.setInputAction((ev: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
      if (uiStore.getState().drawing) return;
      const ref = idAt(ev.endPosition);
      const cur = uiStore.getState().hover;
      if (ref?.design !== cur?.design || ref?.index !== cur?.index) setUi({ hover: ref });
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
    this.handler.setInputAction((ev: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      if (uiStore.getState().drawing) return;
      const ref = idAt(ev.position);
      if (ref) setUi({ selected: ref });
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  }

  render(e: Evaluation | null, s: AppState, u: UiState): void {
    if (!e || e.site.issues.length) {
      if (this.builtFor.length) { this.ds.entities.removeAll(); this.storeyEntities.clear(); this.builtFor = []; }
      return;
    }
    const { solid, outline } = activeDesigns(e, s, u);
    const key = [solid, outline, u.baseHeightM];
    if (key.some((k, i) => k !== this.builtFor[i])) {
      this.build(solid, outline, u.baseHeightM);
      this.builtFor = key;
    }
    // hover / selection colours only
    for (const [id, { entity, base }] of this.storeyEntities) {
      const [, d, idx] = id.split(':');
      const on = (u.hover && u.hover.design === d && u.hover.index === Number(idx)) || (u.selected && u.selected.design === d && u.selected.index === Number(idx));
      const c = on ? HOVER : base;
      if (entity.polygon) entity.polygon.material = new Cesium.ColorMaterialProperty(c);
    }
  }

  private build(d: Design, outline: Design | null, base: number): void {
    this.ds.entities.removeAll();
    this.storeyEntities.clear();
    // glass: the allowed space for each storey of the active design
    for (const env of d.envelope) {
      for (const h of hierarchies(env.plate, base)) {
        this.ds.entities.add({ polygon: { hierarchy: h, height: base + env.storey.bottomM, extrudedHeight: base + env.storey.topM, material: Cesium.Color.WHITE.withAlpha(0.15), outline: false } });
      }
    }
    for (const st of [...d.basement, ...d.storeys]) {
      const c = st.status === 'over' ? OVER : Cesium.Color.fromCssColorString(USE_COLOUR[st.use]);
      const hs = hierarchies(st.plate, base);
      hs.forEach((h, j) => {
        const entity = this.ds.entities.add({
          id: j === 0 ? `storey:${d.id}:${st.storey.index}` : undefined,
          polygon: {
            hierarchy: h, height: base + st.storey.bottomM, extrudedHeight: base + st.storey.topM - 0.15,
            material: c, outline: true, outlineColor: Cesium.Color.fromCssColorString('#14181f').withAlpha(0.55),
          },
        });
        if (j === 0) this.storeyEntities.set(`storey:${d.id}:${st.storey.index}`, { entity, base: c });
      });
    }
    const over = d.storeys.filter((s) => s.status === 'over');
    if (over.length) {
      const top = over[over.length - 1];
      const ring = top.plate[0]?.[0] ?? d.storeys[0].plate[0][0];
      const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cy = ring.reduce((a, p) => a + p[1], 0) / ring.length;
      const rule = over[0].overRule ?? '';
      this.ds.entities.add({
        id: 'over-label',
        position: xyToC3([cx, cy], base + top.storey.topM + 4),
        label: {
          text: `Floors ${over[0].storey.index}–${top.storey.index} over limit (${ruleText[rule]?.clause ?? rule})`,
          font: '600 13px Inter, system-ui, sans-serif', fillColor: Cesium.Color.WHITE, showBackground: true, backgroundColor: OVER,
          disableDepthTestDistance: Number.POSITIVE_INFINITY, verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        },
      });
    }
    if (outline) {
      for (const st of outline.storeys) {
        for (const poly of st.plate) {
          const r = poly[0];
          if (!r || r.length < 3) continue;
          for (const z of [st.storey.bottomM, st.storey.topM]) {
            this.ds.entities.add({ polyline: { positions: [...r, r[0]].map((p) => xyToC3(p, base + z)), width: 1.5, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.fromCssColorString('#14181f').withAlpha(0.85), dashLength: 10 }) } });
          }
        }
      }
    }
  }

  /** Screen position of a storey's top centre, for the HTML callout. */
  anchor(e: Evaluation, ref: { design: 'A' | 'B'; index: number }, base: number): Cesium.Cartesian2 | undefined {
    const d = e.designs.find((x) => x.id === ref.design);
    const st = d && [...d.basement, ...d.storeys].find((s) => s.storey.index === ref.index);
    const r = st?.plate[0]?.[0];
    if (!st || !r) return undefined;
    const cx = r.reduce((a, p) => a + p[0], 0) / r.length, cy = r.reduce((a, p) => a + p[1], 0) / r.length;
    return this.viewer.scene.cartesianToCanvasCoordinates(xyToC3([cx, cy], base + st.storey.topM), new Cesium.Cartesian2());
  }
}
