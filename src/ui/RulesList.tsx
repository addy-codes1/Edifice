import { useState } from 'react';
import type { CheckGroups } from '../engine/checks/checkDesign';
import type { RuleResult } from '../engine/rules/rubric';
import { ruleText } from '../engine/rules/ruleText';
import { setUi } from './uiStore';
import { fmt } from './format';

/** Status in words; weight and an outline carry emphasis, never colour. */
const STATUS: Record<RuleResult['status'], { word: string; cls: string }> = {
  PASS: { word: 'Pass', cls: 'pass' }, FAIL: { word: 'Fail', cls: 'fail' }, 'N/A': { word: 'N/A', cls: 'na' },
  NEEDS_INPUT: { word: 'Input', cls: 'check' }, FLAG: { word: 'Check', cls: 'check' },
};
const GROUPS: [keyof CheckGroups, string][] = [['gates', 'Can you build here'], ['shape', 'Shape'], ['totals', 'Totals'], ['headsUp', 'Heads-up']];

function valueText(r: RuleResult): string {
  if (r.value === undefined) return '';
  const v = r.unit === 'ratio' ? `${fmt(r.value * 100, 1)}%` : `${fmt(r.value, r.value < 100 && r.value % 1 ? 1 : 0)}${r.unit && r.unit !== 'ratio' ? ` ${r.unit}` : ''}`;
  if (r.unit === 'm² removed') return `removes ${fmt(r.value)} m² (all floors)`;
  if (r.limit === undefined) return v;
  const l = r.unit === 'ratio' ? `${fmt(r.limit * 100, 1)}%` : `${fmt(r.limit, r.limit < 100 && r.limit % 1 ? 1 : 0)}${r.unit ? ` ${r.unit}` : ''}`;
  return `${v} vs ${l}`;
}

function Row({ r }: { r: RuleResult }) {
  const [open, setOpen] = useState(false);
  const t = ruleText[r.id];
  return (
    <li className={`rule ${STATUS[r.status].cls}`} onMouseEnter={() => setUi({ ruleHover: r.id })} onMouseLeave={() => setUi({ ruleHover: null })} data-testid={`rule-${r.id}`}>
      <button type="button" className="rule-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className={`tag ${STATUS[r.status].cls}`}>{STATUS[r.status].word}</span>
        <span className="plain">{t?.plainEn ?? r.title} <span className="clause">({t?.clause ?? r.source})</span></span>
        <span className="val" data-testid={`rule-value-${r.id}`}>{valueText(r)}</span>
      </button>
      {r.note && <div className="note">{r.note}</div>}
      {open && t && (
        <div className="quote">
          {t.quoteTh && <p lang="th" className="th">“{t.quoteTh}”</p>}
          <p>{t.glossEn}</p>
        </div>
      )}
    </li>
  );
}

export function RulesList({ checks, expanded }: { checks: CheckGroups; expanded: boolean }) {
  return (
    <div className="rules" data-testid="rules">
      {GROUPS.map(([k, title]) => {
        const rows = checks[k].filter((r) => expanded || r.status !== 'N/A');
        if (rows.length === 0) return null;
        return (
          <section key={k} data-testid={`group-${k}`}>
            <h4>{title}</h4>
            <ul>{rows.map((r, i) => <Row key={r.id + i} r={r} />)}</ul>
          </section>
        );
      })}
    </div>
  );
}
