import type { Design } from '../designs/strategy';
import type { TypeInputs } from '../designs/types';
import type { Site } from '../site/site';
import { highRiseAvailability } from '../envelope/allowed';
import { rulesFor } from '../rules/rubric';
import { ruleText } from '../rules/ruleText';
import type { CheckGroups } from './checkDesign';

export interface Headline { maxGrossM2: number; count: number; countLabel: 'units' | 'rooms' | 'net m²'; bindingRuleId: string; bindingText: string; designId: 'A' | 'B' }

/** A design is legal when no storey is over a limit and no gate or total fails. */
export function isLegal(d: Design, c: CheckGroups): boolean {
  if (d.storeys.length === 0) return false;
  if (d.storeys.some((s) => s.status === 'over')) return false;
  return ![...c.gates, ...c.totals].some((r) => r.status === 'FAIL');
}

/** What stopped this design growing: its cap, else the low-rise ceiling, else the height-vs-road rule. */
export function bindingRule(d: Design, site: Site): string {
  if (d.capRule) return d.capRule;
  if (d.regime === 'low-rise') return highRiseAvailability(site).ok ? 'LR' : 'G-3';
  return 'E-4';
}

/** The better legal design (most gross area; ties go to A). Null when neither is legal. */
export function headlineFor(designs: [Design, Design], checks: [CheckGroups, CheckGroups], site: Site, t: TypeInputs): Headline | null {
  const legal = designs.map((d, i) => (isLegal(d, checks[i]) ? d : null));
  let best: Design | null = null;
  for (const d of legal) if (d && (best === null || d.totals.grossM2 > best.totals.grossM2 + 1e-6)) best = d;
  if (!best) return null;
  const label = rulesFor(t.use).unitLabel;
  const id = bindingRule(best, site);
  return {
    maxGrossM2: best.totals.grossM2,
    count: label === 'net m²' ? best.totals.sellableM2 : best.totals.units,
    countLabel: label,
    bindingRuleId: id,
    bindingText: `${ruleText[id]?.plainEn ?? id} (${ruleText[id]?.clause ?? ''})`,
    designId: best.id,
  };
}
