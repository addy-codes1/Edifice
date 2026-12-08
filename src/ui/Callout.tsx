import { useEffect, useState } from 'react';
import { useApp } from '../state/store';
import { useUi } from './uiStore';
import { mapRef } from './MapView';
import { m2, fmt, m } from './format';
import { limitedText, useLabel } from './FloorsTable';

/** HTML callout pinned to the hovered or selected storey in 3D. */
export function Callout() {
  const e = useApp((s) => s.evaluation);
  const hover = useUi((s) => s.hover);
  const selected = useUi((s) => s.selected);
  const base = useUi((s) => s.baseHeightM);
  const ref = hover ?? selected;
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const ctrl = mapRef.current;
    if (!ctrl || !e || !ref) { setPos(null); return; }
    const update = (): void => {
      const p = ctrl.floors.anchor(e, ref, base);
      setPos(p ? { x: p.x, y: p.y } : null);
    };
    update();
    const remove = ctrl.viewer.scene.postRender.addEventListener(update);
    ctrl.viewer.scene.requestRender();
    return () => remove();
  }, [e, ref?.design, ref?.index, base]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!e || !ref || !pos) return null;
  const d = e.designs.find((x) => x.id === ref.design);
  const s = d && [...d.basement, ...d.storeys].find((x) => x.storey.index === ref.index);
  if (!s || !d) return null;
  return (
    <div className={`callout${s.status === 'over' ? ' over' : ''}`} style={{ left: pos.x, top: pos.y }} data-testid="callout">
      <div className="co-title">Design {d.id} · floor {s.storey.index} · {useLabel(s.use)}</div>
      <div>Gross {m2(s.grossM2)}{s.sellableM2 > 0 ? ` · sellable ${m2(s.sellableM2)}` : ''}{s.units > 0 ? ` · ${fmt(s.units)} ${e.headline?.countLabel === 'rooms' ? 'rooms' : 'units'}` : ''}{s.spaces > 0 ? ` · ${s.spaces} parking` : ''}</div>
      <div>Top {m(s.storey.topM)} · limited by {limitedText(s.limitedBy)}</div>
      {s.status === 'over' && <div className="co-over">Over the limit: {limitedText(s.overRule ?? '')}</div>}
    </div>
  );
}
