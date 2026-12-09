import type { Evaluation } from '../engine/evaluate';
import type { Design } from '../engine/designs/strategy';
import { STRATEGY_LABEL } from './TopBar';
import { setUi, useUi } from './uiStore';
import { fmt, m2, m } from './format';
import { pct } from './copy';
import { limitedText } from './FloorsTable';
import { bindingRule } from '../engine/checks/headline';

/** The scorecard sentence (spec 6.9), chosen by the strategy pair. */
export function scorecardSentence(e: Evaluation): string {
  const [A, B] = e.designs;
  const label = e.headline?.countLabel ?? 'units';
  if (A.strategy === 'tower-podium') {
    const dg = A.totals.grossM2 - B.totals.grossM2;
    const du = A.totals.units - B.totals.units;
    return `Going high-rise gets you ${dg >= 0 ? '+' : '−'}${m2(Math.abs(dg))} (${pct(A.totals.grossM2, B.totals.grossM2)})${label !== 'net m²' ? ` and ${du >= 0 ? '+' : '−'}${fmt(Math.abs(du))} ${label}` : ''}, and brings: 6 m setbacks all round, a fire lane, 12 m frontage, taller-building systems.`;
  }
  const resA = A.storeys.reduce((a, s) => a + s.grossM2 - s.parkingM2, 0);
  const resB = B.storeys.reduce((a, s) => a + s.grossM2 - s.parkingM2, 0);
  const dig = B.basement.reduce((a, s) => a + s.grossM2, 0);
  const d = resB - resA;
  return `A basement gets you ${d >= 0 ? '+' : '−'}${m2(Math.abs(d))} (${pct(resB, resA)}) residential, in exchange for digging about ${m2(dig)} of basement.`;
}

function parkingWhere(d: Design): string {
  if (d.basement.length) return `${d.basement.length} basement level${d.basement.length > 1 ? 's' : ''}`;
  const n = d.storeys.filter((s) => s.parkingM2 > 0).length;
  return n ? `${n} floor${n > 1 ? 's' : ''} in the building` : 'none needed';
}

function checksLine(e: Evaluation, i: number): string {
  const c = e.checks[i];
  const all = [...c.gates, ...c.shape, ...c.totals];
  const pass = all.filter((r) => r.status === 'PASS').length;
  const fail = all.filter((r) => r.status === 'FAIL').length;
  const warn = c.headsUp.filter((r) => r.status === 'FLAG' || r.status === 'NEEDS_INPUT').length + all.filter((r) => r.status === 'NEEDS_INPUT').length;
  return `${pass} pass · ${fail} fail · ${warn} to check`;
}

export function Compare({ e }: { e: Evaluation }) {
  const swap = useUi((s) => s.compareSwap);
  const [A, B] = e.designs;
  const rows: [string, (d: Design, i: number) => string][] = [
    ['Gross floor area · FAR', (d) => `${m2(d.totals.grossM2)} · FAR ${fmt(d.totals.grossM2 / e.site.areaForFarM2, 2)}`],
    [e.headline?.countLabel === 'net m²' ? 'Net office area' : `Sellable · ${e.headline?.countLabel ?? 'units'}`, (d) => (e.headline?.countLabel === 'net m²' ? m2(d.totals.sellableM2) : `${m2(d.totals.sellableM2)} · ${fmt(d.totals.units)}`)],
    ['Floors · height', (d) => `${d.storeys.length} floors · ${m(d.totals.topM)}`],
    ['Parking', (d) => `${d.totals.parkingSpaces} spaces · ${parkingWhere(d)}`],
    ['What stopped it', (d) => limitedText(bindingRule(d, e.site))],
    ['Checks', (_d, i) => checksLine(e, i)],
  ];
  return (
    <div className="compare" data-testid="compare">
      <p className="sentence" data-testid="scorecard-sentence">{scorecardSentence(e)}</p>
      <table className="scorecard">
        <thead><tr><th /><th>A · {STRATEGY_LABEL[A.strategy]}</th><th>B · {STRATEGY_LABEL[B.strategy]}</th></tr></thead>
        <tbody>
          {rows.map(([label, f]) => (
            <tr key={label}><th>{label}</th><td>{f(A, 0)}</td><td>{f(B, 1)}</td></tr>
          ))}
        </tbody>
      </table>
      <button type="button" onClick={() => setUi({ compareSwap: !swap })} data-testid="swap">
        3D: {swap ? 'B solid, A outline' : 'A solid, B outline'}. Swap
      </button>
    </div>
  );
}
