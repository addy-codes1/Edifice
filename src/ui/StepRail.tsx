import type { ReactNode } from 'react';
import { appStore, useApp } from '../state/store';
import { StepPlot } from './StepPlot';
import { StepRoads } from './StepRoads';
import { StepBuilding } from './StepBuilding';
import { StepShape } from './StepShape';
import { m2, m } from './format';
import { STRATEGY_LABEL } from './TopBar';
import { roadName } from './copy';

const TYPE_LABEL = { condo: 'Condo / Apartment', apartment: 'Condo / Apartment', hotel: 'Hotel', office: 'Office' } as const;

export function StepRail() {
  const step = useApp((s) => s.state.view.step);
  const e = useApp((s) => s.evaluation);
  const st = useApp((s) => s.state);
  const valid = !!e && !!st.plot && e.site.issues.length === 0;
  const go = (n: 1 | 2 | 3 | 4): void => appStore.getState().set((s) => ({ view: { ...s.view, step: n } }));
  const summaries: Record<number, string> = {
    1: st.plot && e ? (e.site.issues.length ? 'Plot needs fixing' : `${m2(e.site.areaM2)}${st.plot.deedAreaM2 ? ` · deed ${m2(st.plot.deedAreaM2)}` : ''}`) : 'Not drawn yet',
    2: valid ? (e.site.roads.length ? e.site.roads.map((r) => `${roadName(r.road.name).replace(/\s*\(.*\)$/, '')} ${r.width.rowForGates_m === null ? '?' : m(r.width.rowForGates_m)}`).join(' · ') : 'No register road') : '',
    3: valid ? TYPE_LABEL[st.type] : '',
    4: valid ? e.designs.map((d) => `${d.id}: ${STRATEGY_LABEL[d.strategy]}, ${d.controls.floors} floors`).join(' · ') : '',
  };
  const steps: [1 | 2 | 3 | 4, string, ReactNode][] = [
    [1, 'Plot', <StepPlot key="p" />],
    [2, 'Roads', <StepRoads key="r" />],
    [3, 'Building', <StepBuilding key="b" />],
    [4, 'Shape', <StepShape key="s" />],
  ];
  return (
    <aside className="rail" aria-label="Steps">
      {steps.map(([n, title, body]) => {
        const disabled = n > 1 && !valid;
        const done = n === 1 ? valid : valid && n < step;
        return (
          <section key={n} className={`step${step === n ? ' open' : ''}${done ? ' done' : ''}${disabled ? ' disabled' : ''}`}>
            <button type="button" className="step-head" disabled={disabled} onClick={() => go(n)} aria-expanded={step === n} data-testid={`step-${n}`}>
              <span className="step-num">{n}</span>
              <span className="step-title">{title}</span>
              {step !== n && <span className="step-sum">{summaries[n]}</span>}
            </button>
            {step === n && !disabled && <div className="step-body m-panel">{body}</div>}
          </section>
        );
      })}
    </aside>
  );
}
