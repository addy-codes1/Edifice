import { useMemo, useState } from 'react';
import { appStore, useApp } from '../state/store';
import { setUi, useUi } from './uiStore';
import { samplePlots } from '../data/samplePlots';
import { area } from '../engine/geometry/measure';
import { fromIndian1975UTM, toLonLat } from '../engine/geometry/frames';
import { plotRing } from '../engine/site/site';
import type { LonLat, XY } from '../engine/types';
import { m2, rai, fmt } from './format';

function draftArea(lonlat: LonLat[] | null): number {
  if (!lonlat || lonlat.length < 3) return 0;
  return area([plotRing(lonlat)]);
}

/** Parse "E N" lines (UTM 47N metres, either datum) into WGS84 lon/lat. */
export function parseDeedCoords(text: string, datum: 'wgs84' | 'indian1975'): { lonlat: LonLat[]; error?: string } {
  const pts: XY[] = [];
  for (const [i, line] of text.split(/\r?\n/).entries()) {
    const t = line.trim();
    if (!t) continue;
    const nums = t.split(/[\s,;]+/).map(Number);
    if (nums.length < 2 || nums.some((x) => !Number.isFinite(x))) return { lonlat: [], error: `Line ${i + 1} is not "E N".` };
    const [e, n] = nums;
    if (e < 600_000 || e > 750_000 || n < 1_450_000 || n > 1_600_000) return { lonlat: [], error: `Line ${i + 1} (${e}, ${n}) is not a UTM 47N position in Bangkok.` };
    pts.push([e, n]);
  }
  if (pts.length < 3) return { lonlat: [], error: 'Enter at least 3 corners.' };
  const wgs = datum === 'indian1975' ? pts.map(fromIndian1975UTM) : pts;
  return { lonlat: wgs.map((p) => toLonLat(p)) };
}

function DeedArea() {
  const plot = useApp((s) => s.state.plot);
  const e = useApp((s) => s.evaluation);
  const deed = plot?.deedAreaM2;
  const [r, setR] = useState(() => (deed ? Math.floor(deed / 1600) : ''));
  const [n, setN] = useState(() => (deed ? Math.floor((deed % 1600) / 400) : ''));
  const [w, setW] = useState(() => (deed ? +(((deed % 400) / 4).toFixed(1)) : ''));
  const apply = (rv: string | number, nv: string | number, wv: string | number): void => {
    const total = Number(rv || 0) * 1600 + Number(nv || 0) * 400 + Number(wv || 0) * 4;
    appStore.getState().set((s) => (s.plot ? { plot: { lonlat: s.plot.lonlat, ...(total > 0 ? { deedAreaM2: total } : {}) } } : {}));
  };
  const drawn = e?.site.areaM2 ?? 0;
  return (
    <fieldset className="deed">
      <legend>Deed area (optional)</legend>
      <div className="row3">
        <label>rai<input type="number" min={0} value={r} onChange={(ev) => { setR(ev.target.value); apply(ev.target.value, n, w); }} data-testid="deed-rai" /></label>
        <label>ngan<input type="number" min={0} max={3} value={n} onChange={(ev) => { setN(ev.target.value); apply(r, ev.target.value, w); }} /></label>
        <label>sq wah<input type="number" min={0} max={99.9} step={0.1} value={w} onChange={(ev) => { setW(ev.target.value); apply(r, n, ev.target.value); }} /></label>
      </div>
      {deed ? (
        <p className="hint">FAR uses the deed area {m2(deed)} ({deed >= drawn ? '+' : ''}{fmt(deed - drawn)} m² vs the drawn {m2(drawn)}).</p>
      ) : (
        <p className="hint">If filled, the deed area is used for FAR instead of the drawn area.</p>
      )}
    </fieldset>
  );
}

function PasteCoords() {
  const [text, setText] = useState('');
  const [datum, setDatum] = useState<'wgs84' | 'indian1975'>('indian1975');
  const [preview, setPreview] = useState<{ lonlat: LonLat[]; error?: string } | null>(null);
  const a = preview && !preview.error ? draftArea(preview.lonlat) : 0;
  return (
    <details className="paste" data-testid="paste">
      <summary>Paste deed coordinates</summary>
      <p className="hint">One corner per line as <code>E N</code> in UTM zone 47N (metres).</p>
      <textarea rows={5} value={text} onChange={(ev) => { setText(ev.target.value); setPreview(null); }} placeholder={'671560.2 1517977.3\n671601.2 1517980.1\n…'} data-testid="paste-text" />
      <label className="inline">Datum
        <select value={datum} onChange={(ev) => { setDatum(ev.target.value as 'wgs84' | 'indian1975'); setPreview(null); }} data-testid="paste-datum">
          <option value="indian1975">Indian 1975 (EPSG:24047, most Thai deeds)</option>
          <option value="wgs84">WGS 84 (EPSG:32647)</option>
        </select>
      </label>
      <button type="button" onClick={() => setPreview(parseDeedCoords(text, datum))} data-testid="paste-preview">Preview</button>
      {preview?.error && <p className="error m-flip">{preview.error}</p>}
      {preview && !preview.error && (
        <div className="preview m-flip" data-testid="paste-result">
          <p>{preview.lonlat.length} corners, {m2(a)}{datum === 'indian1975' ? ' after converting from Indian 1975' : ''}. First corner: {preview.lonlat[0][1].toFixed(6)}°N {preview.lonlat[0][0].toFixed(6)}°E.</p>
          <button type="button" className="primary" onClick={() => { appStore.getState().set({ plot: { lonlat: preview.lonlat }, roads: {} }); setUi({ drawing: false }); }} data-testid="paste-use">Use these coordinates</button>
        </div>
      )}
    </details>
  );
}

export function StepPlot() {
  const plot = useApp((s) => s.state.plot);
  const e = useApp((s) => s.evaluation);
  const drawing = useUi((s) => s.drawing);
  const draft = useUi((s) => s.draft);
  const live = useMemo(() => draftArea(draft), [draft]);
  const startDraw = (): void => setUi({ drawing: true, draft: plot?.lonlat ?? [] });
  const useSample = (id: string): void => {
    const p = samplePlots.find((x) => x.id === id)!;
    setUi({ drawing: false });
    appStore.getState().set((s) => ({ plot: { lonlat: p.lonlat }, roads: {}, controls: { A: {}, B: {} }, view: { ...s.view, design: 'A' } }));
  };
  const finish = (): void => {
    const d = draft ?? [];
    if (d.length >= 3) appStore.getState().set((s) => ({ plot: { lonlat: d, ...(s.plot?.deedAreaM2 ? { deedAreaM2: s.plot.deedAreaM2 } : {}) } }));
    setUi({ drawing: false, draft: null });
  };
  const site = e?.site;
  const valid = !!plot && !!site && site.issues.length === 0;
  return (
    <div className="step-plot">
      {drawing ? (
        <div className="drawing m-flip" data-testid="drawing">
          <p>{plot ? 'Drag a corner to move it; right-click a corner to delete it.' : 'Click to add corners. Double-click, or click the first corner, to finish.'}</p>
          <p className="big">{draft && draft.length >= 3 ? `${m2(live)} · ${rai(live)}` : `${draft?.length ?? 0} corners`}</p>
          <div className="row">
            <button type="button" className="primary" disabled={(draft?.length ?? 0) < 3} onClick={finish}>Done</button>
            <button type="button" onClick={() => setUi({ drawing: false, draft: null })}>Cancel</button>
          </div>
        </div>
      ) : !plot ? (
        <>
          <p>Draw your plot inside the outlined area, or pick a sample plot.</p>
          <button type="button" className="primary" onClick={startDraw} data-testid="draw">Draw plot</button>
        </>
      ) : (
        <>
          {site && <p className="big" data-testid="plot-area">{m2(site.areaM2)} · {rai(site.areaM2)}</p>}
          {site?.issues.map((i) => (
            <p key={i.code + i.message} className="error m-flip" data-testid={`issue-${i.code}`}>{i.message}</p>
          ))}
          <div className="row">
            <button type="button" onClick={startDraw}>Edit corners</button>
            <button type="button" onClick={() => { appStore.getState().set({ plot: null, roads: {}, controls: { A: {}, B: {} } }); }}>Clear plot</button>
          </div>
          <DeedArea key={JSON.stringify(plot.lonlat)} />
          {valid && (
            <button type="button" className="primary next" onClick={() => appStore.getState().set((s) => ({ view: { ...s.view, step: 2 } }))} data-testid="next-roads">Next: roads</button>
          )}
        </>
      )}
      {!drawing && (
        <div className="samples">
          <h4>Sample plots</h4>
          {samplePlots.map((p) => (
            <button key={p.id} type="button" className="sample" onClick={() => useSample(p.id)} data-testid={`sample-${p.id}`}>
              <strong>{p.label}</strong>
              <span>{p.blurb}</span>
            </button>
          ))}
        </div>
      )}
      {!drawing && <PasteCoords />}
    </div>
  );
}

