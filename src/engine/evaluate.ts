/**
 * The engine's single entry point: evaluate(state, cityData) → Evaluation. Pure and deterministic:
 * no clock, randomness, DOM or network.
 *
 * buildSite → pickStrategies → designs (state controls, or best) → checks → headline → banners →
 * play-through. When any road is answered "not sure", the whole evaluation runs again with that
 * road 2 m narrower (`alt`), and the more restrictive run drives the checklist.
 */
import type { AppState } from '../state/schema';
import type { CityData } from './data/cityData';
import { buildSite, type Site } from './site/site';
import { designFor, pickStrategies, type Design } from './designs/strategy';
import type { AllowedStorey } from './envelope/allowed';
import { checkDesign, type CheckGroups } from './checks/checkDesign';
import { headlineFor, type Headline } from './checks/headline';
import { bannersFor, type Banner } from './checks/banners';
import { playthroughFor, type PlayStep } from './checks/playthrough';
import { NEAR_THRESHOLD_M } from './rules/rubric';
import type { TypeInputs } from './designs/types';

export { ruleText } from './rules/ruleText';
export type { CheckGroups, Headline, Banner, PlayStep, Design, Site };

export interface Evaluation {
  site: Site;
  designs: [Design, Design];
  /** Allowed plates per design's storeys (the glass layer). */
  envelopes: [AllowedStorey[], AllowedStorey[]];
  checks: [CheckGroups, CheckGroups];
  headline: Headline | null;
  banners: Banner[];
  playthrough: PlayStep[];
  /** The "not sure" run at W − 2 m. */
  alt?: Omit<Evaluation, 'alt'>;
}

const EMPTY_PLOT: [number, number][] = [];

function core(state: AppState, data: CityData, rowOffsetM: number): Omit<Evaluation, 'alt'> {
  const plot = state.plot;
  const site = buildSite(plot?.lonlat ?? EMPTY_PLOT, plot?.deedAreaM2, state.roads, data, rowOffsetM);
  const t: TypeInputs = { ...state.inputs, use: state.type };
  const [sa, sb] = pickStrategies(site);
  const A = designFor(site, sa, t, state.controls.A, 'A');
  const B = designFor(site, sb, t, state.controls.B, 'B');
  const checks: [CheckGroups, CheckGroups] = [checkDesign(A, site, t, state.attest), checkDesign(B, site, t, state.attest)];
  const headline = site.issues.length ? null : headlineFor([A, B], checks, site, t);
  const unsure = Object.values(state.roads).some((a) => a.kind === 'unsure');
  const banners = bannersFor(site, [A, B], unsure);
  const shown = headline?.designId === 'B' ? B : A;
  return { site, designs: [A, B], envelopes: [A.envelope, B.envelope], checks, headline, banners, playthrough: site.issues.length ? [] : playthroughFor(site, shown) };
}

export function evaluate(state: AppState, data: CityData): Evaluation {
  const main = core(state, data, 0);
  const unsure = Object.values(state.roads).some((a) => a.kind === 'unsure');
  if (!unsure || main.site.issues.length > 0) return main;
  const alt = core(state, data, -NEAR_THRESHOLD_M);
  // the restrictive run drives the checklist
  return { ...main, checks: alt.checks, alt };
}
