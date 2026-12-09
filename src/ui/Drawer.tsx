import { useState } from 'react';
import { appStore, useApp } from '../state/store';
import { setUi, useUi } from './uiStore';
import { FloorsTable } from './FloorsTable';
import { RulesList } from './RulesList';
import { Compare } from './Compare';
import { Playthrough } from './Playthrough';

export function Drawer() {
  const e = useApp((s) => s.evaluation);
  const st = useApp((s) => s.state);
  const open = useUi((s) => s.drawerOpen);
  const swap = useUi((s) => s.compareSwap);
  const [expanded, setExpanded] = useState(false);
  const tab = st.view.drawer;
  const setTab = (drawer: 'floors' | 'rules'): void => appStore.getState().set((s) => ({ view: { ...s.view, drawer } }));
  const ready = !!e && !!st.plot && e.site.issues.length === 0;
  const idx = st.view.design === 'B' || (st.view.design === 'compare' && swap) ? 1 : 0;
  // the outer pane remounts only when the view mode changes (view change, 260 ms); the inner pane only
  // when the tab changes (state flip, 120 ms). Data updates re-render in place and never move.
  const mode = st.view.design === 'compare' ? 'compare' : 'single';
  return (
    <section className={`drawer${open ? ' open' : ''}${expanded ? ' expanded' : ''}`} aria-label="Results">
      <div className="drawer-bar">
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'floors'} className={tab === 'floors' ? 'on' : ''} onClick={() => setTab('floors')} data-testid="tab-floors">Floors</button>
          <button type="button" role="tab" aria-selected={tab === 'rules'} className={tab === 'rules' ? 'on' : ''} onClick={() => setTab('rules')} data-testid="tab-rules">Rules</button>
        </div>
        {ready && <Playthrough />}
        <div className="drawer-tools">
          <button type="button" onClick={() => setExpanded(!expanded)} data-testid="expand">{expanded ? 'Show less' : 'Expand'}</button>
          <button type="button" onClick={() => setUi({ drawerOpen: !open })} >{open ? 'Hide results' : 'Show results'}</button>
        </div>
      </div>
      {open && (
        <div className="drawer-body m-panel-fade">
          <div key={mode} className="m-view"><div key={tab} className="m-flip">
          {!ready ? (
            <p className="hint">Results appear here once a valid plot is drawn.</p>
          ) : st.view.design === 'compare' ? (
            <div className="compare-wrap">
              <Compare e={e} />
              {tab === 'floors' ? <FloorsTable d={e.designs[idx]} countLabel={e.headline?.countLabel ?? 'units'} compact /> : <RulesList checks={e.checks[idx]} expanded={expanded} />}
            </div>
          ) : tab === 'floors' ? (
            <FloorsTable d={e.designs[idx]} countLabel={e.headline?.countLabel ?? 'units'} />
          ) : (
            <RulesList checks={e.checks[idx]} expanded={expanded} />
          )}
          </div></div>
        </div>
      )}
    </section>
  );
}
