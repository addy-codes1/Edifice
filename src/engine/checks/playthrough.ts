import type { MultiPolygon } from '../types';
import type { Design } from '../designs/strategy';
import type { Site } from '../site/site';
import { CUT_ORDER, type Cut } from '../envelope/allowed';
import { difference } from '../geometry/clip';
import { ruleText } from '../rules/ruleText';

export interface PlayStep { cut: Cut | 'A-3/A-5' | 'TOTALS'; title: string; quoteTh: string; plainEn: string; removedM2: number; removed: { storeyIndex: number; poly: MultiPolygon }[] }

/**
 * "How we got here" for one design, in the fixed spec 6.10 order: E-1, E-2, E-3 and chamfers, E-4,
 * slivers, then the open-space coverage cut and the totals caps. Envelope steps sum to
 * plot × storeys − allowed.
 */
export function playthroughFor(site: Site, d: Design): PlayStep[] {
  const steps: PlayStep[] = [];
  const env = d.envelope;
  for (const c of CUT_ORDER) {
    const removed = env.map((e) => ({ storeyIndex: e.storey.index, poly: e.removed[c] })).filter((x) => x.poly.length > 0);
    const removedM2 = env.reduce((a, e) => a + e.removedM2[c], 0);
    const always = c === 'E-1' || c === 'E-2' || c === 'E-4';
    if (!always && removedM2 < 0.01) continue;
    const t = ruleText[c];
    steps.push({ cut: c, title: `${t.plainEn} (${t.clause})`, quoteTh: t.quoteTh, plainEn: t.glossEn, removedM2, removed });
  }
  // coverage and totals: allowed plate minus the storey actually built
  const cov: { storeyIndex: number; poly: MultiPolygon }[] = [];
  const caps: { storeyIndex: number; poly: MultiPolygon }[] = [];
  let covM2 = 0;
  let capM2 = 0;
  d.storeys.forEach((s, i) => {
    const e = env[i];
    if (!e) return;
    const lost = Math.max(0, e.areaM2 - s.grossM2);
    if (lost < 0.01) return;
    const poly = difference(e.plate, s.plate);
    if (s.limitedBy === d.capRule && d.capRule) { capM2 += lost; caps.push({ storeyIndex: s.storey.index, poly }); }
    else { covM2 += lost; cov.push({ storeyIndex: s.storey.index, poly }); }
  });
  const a5 = ruleText['A-5'];
  steps.push({ cut: 'A-3/A-5', title: `Open space and coverage (${a5.clause}; ${ruleText['A-3'].clause})`, quoteTh: ruleText['A-3'].quoteTh, plainEn: `${a5.glossEn} ${ruleText['A-3'].glossEn}`, removedM2: covM2, removed: cov });
  const capRule = d.capRule ?? 'A-1';
  const ct = ruleText[capRule] ?? ruleText['A-1'];
  steps.push({ cut: 'TOTALS', title: `Whole-building limits: ${ct.plainEn} (${ct.clause})`, quoteTh: ct.quoteTh, plainEn: ct.glossEn, removedM2: capM2, removed: caps });
  return steps;
}
