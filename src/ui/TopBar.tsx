import { useApp } from '../state/store';
import { appStore } from '../state/store';
import type { Strategy } from '../engine/designs/strategy';
import { Exports } from './Exports';

export const STRATEGY_LABEL: Record<Strategy, string> = {
  'tower-podium': 'Tower on podium',
  'lowrise-podium': 'Low-rise',
  'lowrise-basement': 'Low-rise + basement',
};

export function TopBar({ readOnly = false }: { readOnly?: boolean }) {
  const e = useApp((s) => s.evaluation);
  const view = useApp((s) => s.state.view.design);
  const ok = !!e && e.site.issues.length === 0 && e.site.plot[0]?.length >= 3;
  const setView = (design: 'A' | 'B' | 'compare'): void => appStore.getState().set((s) => ({ view: { ...s.view, design } }));
  return (
    <header className="topbar">
      <div className="brand">
        <strong>Plot check</strong> · Thong Lo–Ekkamai <span className="zone">(ย.10-8)</span>
      </div>
      <nav className="pills" aria-label="Designs">
        {(['A', 'B'] as const).map((id, i) => (
          <button key={id} type="button" className={`pill${view === id ? ' on' : ''}`} disabled={!ok} onClick={() => setView(id)} data-testid={`pill-${id}`}>
            {id} · {e ? STRATEGY_LABEL[e.designs[i].strategy] : '…'}
          </button>
        ))}
        <button type="button" className={`pill${view === 'compare' ? ' on' : ''}`} disabled={!ok} onClick={() => setView('compare')} data-testid="pill-compare">
          Compare
        </button>
      </nav>
      {!readOnly && <Exports disabled={!ok} />}
    </header>
  );
}
