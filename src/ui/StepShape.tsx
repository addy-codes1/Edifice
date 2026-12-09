import { appStore, useApp } from '../state/store';
import { useUi } from './uiStore';
import type { DesignControls } from '../engine/designs/strategy';
import { STRATEGY_LABEL } from './TopBar';
import { ruleText } from '../engine/rules/ruleText';

type Key = keyof DesignControls;

function Slider({ label, k, id, value, min, max, step, legalMax, fmtV, testid }: { label: string; k: Key; id: 'A' | 'B'; value: number; min: number; max: number; step: number; legalMax?: number; fmtV: (v: number) => string; testid: string }) {
  const set = (v: number): void => appStore.getState().set((s) => ({ controls: { ...s.controls, [id]: { ...s.controls[id], [k]: v } } }));
  const pct = (v: number): number => (max > min ? ((v - min) / (max - min)) * 100 : 0);
  return (
    <label className="slider">
      <span className="lbl">{label} <strong data-testid={`${testid}-value`}>{fmtV(value)}</strong></span>
      <span className="track">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(ev) => set(Number(ev.target.value))} data-testid={testid} />
        {legalMax !== undefined && (
          // a full-width carrier moved with transform: the mark glides when the legal range changes
          <span className="legal-mark" style={{ transform: `translateX(calc(${pct(legalMax)}% + ${(0.5 - pct(legalMax) / 100) * 16}px))` }} title={`Legal maximum: ${fmtV(legalMax)}`} data-testid={`${testid}-legal`}>
            <span className="line" />
            <em style={{ transform: `translateX(${pct(legalMax) > 72 ? -100 : pct(legalMax) < 18 ? 0 : -50}%)` }}>max {fmtV(legalMax)}</em>
          </span>
        )}
      </span>
    </label>
  );
}

export function StepShape() {
  const e = useApp((s) => s.evaluation);
  const view = useApp((s) => s.state.view.design);
  const swap = useUi((s) => s.compareSwap);
  if (!e) return null;
  const id: 'A' | 'B' = view === 'B' || (view === 'compare' && swap) ? 'B' : 'A';
  const d = e.designs[id === 'A' ? 0 : 1];
  const c = d.controls;
  const legal = d.legalRange.floors[1];
  const over = d.storeys.filter((s) => s.status === 'over');
  const reset = (): void => appStore.getState().set((s) => ({ controls: { ...s.controls, [id]: {} } }));
  const pick = (x: 'A' | 'B'): void => appStore.getState().set((s) => ({ view: { ...s.view, design: x } }));
  return (
    <div className="step-shape">
      <div className="seg" role="tablist">
        {(['A', 'B'] as const).map((x, i) => (
          <button key={x} type="button" role="tab" aria-selected={id === x} className={id === x ? 'on' : ''} onClick={() => pick(x)}>
            {x} · {STRATEGY_LABEL[e.designs[i].strategy]}
          </button>
        ))}
      </div>
      {d.storeys.length === 0 ? (
        <p className="hint">Nothing can be built for this design on this plot.</p>
      ) : (
        <>
          <Slider label="Floors" k="floors" id={id} value={c.floors} min={1} max={legal + 5} step={1} legalMax={legal} fmtV={(v) => `${v} floor${v === 1 ? '' : 's'}`} testid="floors" />
          {d.strategy === 'tower-podium' && (
            <>
              <Slider label="Tower position (back ↔ front)" k="towerPos" id={id} value={c.towerPos} min={0} max={1} step={0.05} fmtV={(v) => (v === 0 ? 'back' : v === 1 ? 'front' : `${Math.round(v * 100)}%`)} testid="pos" />
              <Slider label="Tower depth" k="towerDepthM" id={id} value={c.towerDepthM} min={12} max={30} step={1} fmtV={(v) => `${v} m`} testid="depth" />
              <Slider label="Podium floors" k="podiumFloors" id={id} value={c.podiumFloors} min={0} max={c.floors} step={1} fmtV={(v) => `${v} floor${v === 1 ? '' : 's'}`} testid="podium" />
            </>
          )}
          {over.length > 0 && (
            <p className="error m-flip" data-testid="over-msg">
              Design {id} is over the limit by {over.length} floor{over.length > 1 ? 's' : ''} ({ruleText[over[0].overRule ?? '']?.plainEn ?? over[0].overRule}, {ruleText[over[0].overRule ?? '']?.clause ?? ''}).
            </p>
          )}
          {d.notes.includes('tower-clamped') && <p className="hint m-flip">The tower does not fit at that position; it sits at the nearest position that fits.</p>}
          <button type="button" onClick={reset} data-testid="reset-best">Reset to best</button>
        </>
      )}
    </div>
  );
}
