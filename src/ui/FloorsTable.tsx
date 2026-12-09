import { Fragment } from 'react';
import type { Design } from '../engine/designs/strategy';
import type { DesignStorey, StoreyUse } from '../engine/designs/types';
import { ruleText } from '../engine/rules/ruleText';
import { setUi, useUi } from './uiStore';
import { fmt, m2 } from './format';

const USE_LABEL: Record<StoreyUse, string> = {
  lobby: 'Lobby', shops: 'Shops', parking: 'Parking', residential: 'Residential', hotel: 'Hotel rooms', office: 'Office', 'basement-parking': 'Basement parking',
};
export const useLabel = (u: StoreyUse): string => USE_LABEL[u];
export const limitedText = (id: string): string => (ruleText[id] ? `${ruleText[id].plainEn} (${ruleText[id].clause})` : id === 'none' ? '–' : id);

interface Group { from: DesignStorey; to: DesignStorey; rows: DesignStorey[] }

/** Identical consecutive floors collapse into one row ("4–10 · Residential · 784 m² each"). */
export function groupStoreys(list: DesignStorey[]): Group[] {
  const out: Group[] = [];
  for (const s of list) {
    const g = out[out.length - 1];
    const same = g && g.to.use === s.use && Math.abs(g.to.grossM2 - s.grossM2) < 0.5 && g.to.status === s.status && g.to.limitedBy === s.limitedBy && g.to.units === s.units && g.to.spaces === s.spaces;
    if (same) { g.to = s; g.rows.push(s); } else out.push({ from: s, to: s, rows: [s] });
  }
  return out;
}

export function FloorsTable({ d, countLabel, compact = false }: { d: Design; countLabel: string; compact?: boolean }) {
  const hover = useUi((s) => s.hover);
  const selected = useUi((s) => s.selected);
  // top floor first, basements last: reads like a building section
  const groups = groupStoreys([...d.basement].concat(d.storeys)).reverse();
  const unit = countLabel === 'rooms' ? 'Rooms' : countLabel === 'net m²' ? 'Units' : 'Units';
  const t = d.totals;
  return (
    <table className="floors" data-testid={`floors-${d.id}`}>
      <thead>
        <tr><th>Floor</th><th>Use</th><th className="n">Gross</th><th className="n">{countLabel === 'net m²' ? 'Net' : 'Sellable'}</th><th className="n">{unit}</th><th className="n">Top</th><th>Limited by</th></tr>
      </thead>
      <tbody>
        {groups.map((g) => {
          const idxs = g.rows.map((r) => r.storey.index);
          const on = (r: { design: string; index: number } | null): boolean => !!r && r.design === d.id && idxs.includes(r.index);
          const label = g.rows.length > 1 ? `${Math.min(g.from.storey.index, g.to.storey.index)}–${Math.max(g.from.storey.index, g.to.storey.index)}` : String(g.from.storey.index);
          const s = g.to;
          return (
            <Fragment key={`${d.id}-${label}`}>
              <tr
                className={`${s.status === 'over' ? 'over' : ''}${on(hover) || on(selected) ? ' hl' : ''}`}
                onMouseEnter={() => setUi({ hover: { design: d.id, index: g.to.storey.index } })}
                onMouseLeave={() => setUi({ hover: null })}
                onClick={() => setUi({ selected: { design: d.id, index: g.to.storey.index } })}
                data-testid={`row-${d.id}-${label}`}
              >
                <td>{label}</td>
                <td>{USE_LABEL[s.use]}{g.rows.length > 1 ? ', each' : ''}</td>
                <td className="n">{m2(s.grossM2)}</td>
                <td className="n">{s.sellableM2 > 0 ? m2(s.sellableM2) : '–'}</td>
                <td className="n">{countLabel !== 'net m²' && s.units > 0 ? `${fmt(s.units)} ${countLabel === 'rooms' ? 'rooms' : 'units'}` : s.spaces > 0 ? `${s.spaces} cars` : '–'}</td>
                <td className="n">{fmt(s.storey.topM, 2)} m</td>
                <td className="lim">{s.status === 'over' ? <><span className="tag over">Over</span> {limitedText(s.overRule ?? '')}</> : limitedText(s.limitedBy)}</td>
              </tr>
            </Fragment>
          );
        })}
      </tbody>
      <tfoot>
        <tr data-testid={`totals-${d.id}`}>
          <td colSpan={2}>Total, {d.storeys.length} floors{d.basement.length ? ` + ${d.basement.length} basement` : ''}</td>
          <td className="n" data-testid={`total-gross-${d.id}`}>{m2(t.grossM2)}</td>
          <td className="n">{m2(t.sellableM2)}</td>
          <td className="n">{countLabel === 'net m²' ? '–' : `${fmt(t.units)} ${countLabel === 'rooms' ? 'rooms' : 'units'}`}</td>
          <td className="n">{fmt(t.topM, 2)} m</td>
          <td>Parking: {t.parkingSpaces} spaces, {t.parkingRequired} required</td>
        </tr>
      </tfoot>
    </table>
  );
}
