import type { Site } from '../site/site';
import type { Design } from '../designs/strategy';
import { highRiseAvailability } from '../envelope/allowed';

export type BannerKind = 'regime-change' | 'no-tower-road' | 'nothing-buildable' | 'split-plate' | 'access-strip' | 'tower-clamped' | 'survey-required' | 'outside-zone';
export interface Banner { kind: BannerKind; text: string }

const m = (v: number): string => `${v.toFixed(1)} m`;

/** Banner texts follow spec 6.11. */
export function bannersFor(site: Site, designs: Design[], surveyRequired: boolean): Banner[] {
  const out: Banner[] = [];
  const outside = site.issues.find((i) => i.code === 'outside-zone');
  if (outside) out.push({ kind: 'outside-zone', text: outside.message });
  if (site.issues.length > 0) return out;

  for (const d of designs) {
    if (d.notes.includes('regime-change')) {
      out.push({ kind: 'regime-change', text: `Design ${d.id} is now a high-rise (roof at ${m(d.totals.roofDeckM)} ≥ 23 m or ${Math.round(d.totals.grossM2).toLocaleString('en-US')} m² ≥ 10,000 m²). Every floor now needs 6 m setbacks, a fire lane and 12 m frontage.` });
    }
    if (d.notes.includes('tower-clamped')) out.push({ kind: 'tower-clamped', text: `The tower does not fit at that position; Design ${d.id} uses the nearest position that fits.` });
  }

  const av = highRiseAvailability(site);
  const pub = site.roads.filter((r) => r.isPublic && r.width.rowForGates_m !== null);
  const widest = pub.reduce((mx, r) => Math.max(mx, r.width.rowForGates_m as number), 0);
  if (!av.ok) {
    if (pub.length > 0 && widest < 10) {
      out.push({ kind: 'no-tower-road', text: `A tower needs a 10 m road (MR33 ข้อ 2). This road is ${m(widest)}, or enter a survey.` });
    } else if (pub.some((r) => (r.width.rowForGates_m as number) >= 10 && r.run.lengthM >= 12)) {
      out.push({ kind: 'access-strip', text: 'A tower needs a 12 m-wide way from the road to the building (MR33 ข้อ 2).' });
    } else if (pub.length > 0) {
      out.push({ kind: 'no-tower-road', text: 'A tower needs a plot side of at least 12 m on a 10 m public road (MR33 ข้อ 2).' });
    }
  }
  const ground = designs.find((d) => d.envelope.length > 0)?.envelope[0];
  if (designs.every((d) => d.storeys.length === 0 || d.totals.grossM2 < 1)) {
    out.push({ kind: 'nothing-buildable', text: 'Setbacks leave no buildable area. The rule overlays show which rule removed what.' });
  } else if (ground && ground.plate.length > 1) {
    out.push({ kind: 'split-plate', text: 'The allowed area splits into separate pieces; the designs use the largest.' });
  }
  if (surveyRequired) out.push({ kind: 'survey-required', text: 'Survey required: a road width is uncertain, so results are shown at the recorded width and 2 m narrower. The checklist uses the narrower result.' });
  return out;
}
