import { useApp } from '../state/store';
import { m2, fmt, m } from './format';
import type { Evaluation } from '../engine/evaluate';

function line(e: Omit<Evaluation, 'alt'>): string {
  const h = e.headline;
  if (!h) return 'No legal design';
  const count = h.countLabel === 'net m²' ? `${m2(h.count)} net` : `~${fmt(h.count)} ${h.countLabel}`;
  return `Up to ${m2(h.maxGrossM2)} · ${count}`;
}

export function Headline() {
  const e = useApp((s) => s.evaluation);
  const st = useApp((s) => s.state);
  if (!e || !st.plot) {
    return (
      <div className="headline muted" data-testid="headline">
        <div className="hl-main">Draw a plot to start</div>
        <div className="hl-sub">Plots inside the dashed ย.10-8 boundary only.</div>
      </div>
    );
  }
  if (e.site.issues.length) {
    return (
      <div className="headline bad" data-testid="headline">
        <div className="hl-main">This plot can't be checked yet</div>
        <div className="hl-sub">{e.site.issues[0].message}</div>
      </div>
    );
  }
  const h = e.headline;
  const over = e.designs.map((d) => ({ d, n: d.storeys.filter((s) => s.status === 'over').length })).filter((x) => x.n > 0);
  const unsure = e.alt;
  const w0 = e.site.roads.find((r) => r.answer.kind === 'unsure');
  const w1 = unsure?.site.roads.find((r) => r.road.id === w0?.road.id);
  return (
    <div className="headline" data-testid="headline">
      <div className="hl-main" data-testid="headline-main">
        {unsure && w0?.width.rowForGates_m != null ? `${m(w0.width.rowForGates_m)}: ` : ''}
        {h ? line(e) : e.designs.some((d) => d.storeys.length > 0) ? 'No design passes every rule' : 'Nothing buildable on this plot'}
      </div>
      {!h && e.designs.some((d) => d.storeys.length > 0) && (
        <div className="hl-sub">Open the Rules tab to see which rule fails.</div>
      )}
      {unsure && w1?.width.rowForGates_m != null && (
        <div className="hl-alt m-flip" data-testid="headline-alt">If {m(w1.width.rowForGates_m)} or less: {line(unsure)} <span className="badge">survey required</span></div>
      )}
      {h && <div className="hl-sub">Design {h.designId} · stopped by: {h.bindingText}</div>}
      {over.map(({ d, n }) => (
        <div key={d.id} className="hl-over m-flip" data-testid={`over-${d.id}`}>
          <span className="tag over">Over</span> Design {d.id} is over the limit by {n} floor{n > 1 ? 's' : ''} ({d.storeys.find((s) => s.status === 'over')?.overRule}). The legal best stays in the scorecard.
        </div>
      ))}
    </div>
  );
}
