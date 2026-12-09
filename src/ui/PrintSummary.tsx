import { useEffect, useState } from 'react';
import { useApp } from '../state/store';
import { FloorsTable } from './FloorsTable';
import { RulesList } from './RulesList';
import { Compare } from './Compare';
import { STRATEGY_LABEL } from './TopBar';
import { m2, rai, m, fmt } from './format';
import { roadName } from './copy';
import { loadMeta } from '../state/loadData';
import { mapRef } from './MapView';

let snapshot = '';
const listeners = new Set<(s: string) => void>();
export function setPrintSnapshot(s: string): void {
  snapshot = s;
  for (const l of listeners) l(s);
}

/** Grab the current 3D view for the summary (the viewer keeps its drawing buffer for this). */
export function captureSnapshot(): void {
  const v = mapRef.current?.viewer;
  if (!v) return;
  try { v.scene.render(); setPrintSnapshot(v.canvas.toDataURL('image/png')); } catch { /* a blank snapshot is acceptable */ }
}

/** True while printing (print media or the print dialog): the summary renders only then. */
function usePrinting(): boolean {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia('print').matches);
  useEffect(() => {
    const mq = window.matchMedia('print');
    const sync = (): void => setOn(mq.matches);
    // the browser's own print dialog fires beforeprint too, so the snapshot is never stale
    const before = (): void => { captureSnapshot(); setOn(true); };
    const after = (): void => setOn(mq.matches);
    mq.addEventListener('change', sync);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => { mq.removeEventListener('change', sync); window.removeEventListener('beforeprint', before); window.removeEventListener('afterprint', after); };
  }, []);
  return on;
}

export function PrintSummary() {
  const printing = usePrinting();
  return printing ? <PrintBody /> : <div className="print-only" />;
}

function PrintBody() {
  const e = useApp((s) => s.evaluation);
  const st = useApp((s) => s.state);
  const [img, setImg] = useState(snapshot);
  const [meta, setMeta] = useState<string>('');
  useEffect(() => {
    listeners.add(setImg);
    void loadMeta().then((x) => setMeta(x?.queriedAt.slice(0, 10) ?? ''));
    return () => { listeners.delete(setImg); };
  }, []);
  if (!e || !st.plot || e.site.issues.length) return <div className="print-only print-summary" data-testid="print-summary"><p>No valid plot to summarise.</p></div>;
  const h = e.headline;
  const t = st.inputs;
  return (
    <div className="print-only print-summary" data-testid="print-summary">
      <h1>Plot check · Thong Lo–Ekkamai (ย.10-8)</h1>
      <p className="ps-sub">Plot {m2(e.site.areaM2)} ({rai(e.site.areaM2)}){st.plot.deedAreaM2 ? ` · deed ${m2(st.plot.deedAreaM2)} used for FAR` : ''} · {st.type === 'condo' ? 'Condo / Apartment' : st.type === 'hotel' ? 'Hotel' : 'Office'}</p>
      {h && (
        <div className="ps-headline" data-testid="print-headline">
          <span className="fig">Up to {m2(h.maxGrossM2)} · {h.countLabel === 'net m²' ? `${m2(h.count)} net` : `about ${fmt(h.count)} ${h.countLabel}`}</span>
          Design {h.designId}, {STRATEGY_LABEL[e.designs.find((d) => d.id === h.designId)!.strategy].toLowerCase()}. Stopped by: {h.bindingText}.
        </div>
      )}
      {img && (
        <>
          <img className="ps-snap" src={img} alt="3D view of the designs" />
          <p className="ps-snap-note">3D view as shown on screen when printed. City data: BMA CPUD. 3D city: Google.</p>
        </>
      )}
      <h2>Scorecard</h2>
      <Compare e={e} />
      {e.designs.map((d, i) => (
        <section key={d.id} className="ps-section ps-design">
          <h2>Design {d.id} · {STRATEGY_LABEL[d.strategy]}</h2>
          <FloorsTable d={d} countLabel={h?.countLabel ?? 'units'} compact />
          <h3>Rules checklist, Design {d.id}</h3>
          <RulesList checks={e.checks[i]} expanded />
        </section>
      ))}
      <footer className="ps-section ps-footer" data-testid="print-footer">
        <h2>Data and assumptions</h2>
        <ul>
          {e.site.roads.map((r) => (
            <li key={r.road.id}>{roadName(r.road.name)}: {r.width.rowForGates_m === null ? 'no width' : m(r.width.rowForGates_m)} ({r.answer.kind === 'survey' ? 'your survey' : r.answer.kind === 'public' ? 'your width' : 'BMA road register'}{r.answer.kind === 'unsure' ? ', not sure: also checked 2 m narrower' : ''}){r.width.warnings.length ? `. ${r.width.warnings.join(' ')}` : ''}</li>
          ))}
          <li>Unit/room size {t.unitSizeM2} m², sellable share {Math.round(t.sellableShare * 100)}%, typical floor {t.heights.typicalM} m, ground {t.heights.groundM} m (low-rise) or {t.towerGroundM ?? 4.5} m (tower), parapet {t.heights.parapetM} m, {t.m2PerSpace} m² per parking space. Parking counts towards FAR (research I-4). Fire lane {t.fireLanePermeable ? 'counted' : 'not counted'} as permeable (I-15).</li>
          <li>City data: Bangkok Metropolitan Administration, Department of City Planning and Urban Development (BMA CPUD), open GIS snapshot{meta ? ` of ${meta}` : ''} (zoning, road register, buildings, water). 3D city: Google Photorealistic 3D Tiles where available; fallback basemap © OpenStreetMap contributors.</li>
          <li>Rules: research/bangkok-condo-rules.md and the tested rubric (src/engine/rules/rubric.ts). A planning tool, not a permit: confirm with the district office (สำนักงานเขต).</li>
        </ul>
      </footer>
    </div>
  );
}
