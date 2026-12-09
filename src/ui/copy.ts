/** Plain-English copy: road names, road questions (spec 6.3) and scorecard sentences (spec 6.9). */
import type { ResolvedRoad } from '../engine/site/site';
import { LEGAL_ROW_THRESHOLDS_M, NEAR_THRESHOLD_M } from '../engine/rules/rubric';
import { fmt, m } from './format';

const WORDS: [RegExp, string][] = [
  [/^ถนน/, ''], [/^ซอย/, 'Soi '], [/สุขุมวิท/g, 'Sukhumvit'], [/ทองหล่อ/g, 'Thong Lo'], [/เอกมัย/g, 'Ekkamai'],
  [/ปรีดี ?พนมยงค์/g, 'Pridi Banomyong'], [/เจริญใจ/g, 'Charoen Chai'], [/เจริญมิตร/g, 'Charoen Mit'], [/เจริญสุข/g, 'Charoen Suk'],
  [/พึ่งสุข/g, 'Phueng Suk'], [/ปานตา/g, 'Panta'], [/แยก/g, 'Yaek'], [/กล้วยน้ำไท/g, 'Kluai Nam Thai'], [/ไปดีมาดี/g, 'Pai Di Ma Di'],
];

/** "Soi Ekkamai 6 (ซอยเอกมัย 6)" where the name transliterates cleanly, else the Thai name. */
export function roadName(thai: string): string {
  if (!/[ก-๙]/.test(thai)) return thai;
  const main = thai.replace(/\s*\(.*\)\s*$/, '');
  let en = main;
  for (const [re, s] of WORDS) en = en.replace(re, s);
  en = en.replace(/\s+/g, ' ').trim();
  if (/[ก-๙]/.test(en) || en === '') return thai;
  if (/^Sukhumvit \d/.test(en) && !main.startsWith('ซอย')) en = `Sukhumvit ${en.slice(10)}`;
  return `${en} (${thai})`;
}

export function roadChipText(rr: ResolvedRoad): string {
  const w = rr.width.rowForGates_m;
  const src = rr.answer.kind === 'survey' ? 'survey' : rr.answer.kind === 'public' ? 'your width' : rr.answer.kind === 'unsure' ? 'not sure' : rr.answer.kind === 'notPublic' ? 'not public' : 'BMA register';
  const warn = rr.width.warnings.length > 0 || rr.answer.kind === 'unsure' ? ' · check width' : '';
  const short = roadName(rr.road.name).replace(/\s*\(.*\)$/, '');
  return `${short} · ${w === null ? '? m' : m(w)} · ${src}${warn}`;
}

/** The legal threshold within the survey margin, most consequential first (the 10 m tower line leads). */
const PRIORITY = [10, 18, 12, 16, 30, 6, 20];
export function nearThreshold(w: number): number | null {
  for (const t of PRIORITY) if ((LEGAL_ROW_THRESHOLDS_M as readonly number[]).includes(t) && Math.abs(w - t) <= NEAR_THRESHOLD_M + 1e-9) return t;
  return null;
}

const WHY: Record<number, string> = {
  6: 'below 6 m every building keeps 3 m from the road centre, and taller buildings 6 m.',
  10: 'at 10 m or more you may build a tower; below 10 m, only up to about 8 floors.',
  12: 'at 12 m or more a hotel may have over 80 rooms and offices may exceed 10,000 m².',
  16: 'at 16 m or more commercial space may exceed 10,000 m².',
  18: 'at 18 m or more a tower may exceed 30,000 m²; below 18 m it is capped there.',
  20: 'above 20 m the building line is a fixed 2 m from the road edge.',
  30: 'at 30 m or more a supermarket of 300–1,000 m² may be allowed.',
};

export interface RoadQuestion { lead: string; recorded: string; why: string | null; caution: string | null }

export function roadQuestion(rr: ResolvedRoad): RoadQuestion {
  const w = rr.road.registerRowM;
  const lead = `Your plot's ${m(rr.run.lengthM, 0)} front edge faces ${roadName(rr.road.name)}.`;
  const recorded = w === null ? 'The city has no recorded width for it.' : `The city records it as ${m(w)} wide.`;
  const t = w === null ? 10 : nearThreshold(w);
  const why = t !== null ? `Why it matters: ${WHY[t] ?? ''}` : null;
  const paved = rr.road.surfaceM !== null && w !== null && Math.abs(rr.road.surfaceM - w) < 1e-6;
  const caution = t !== null ? `This road is close to that line${paved ? ", and the city's figure may be just the paved part" : ''}.` : paved ? "The city's figure may be just the paved part." : null;
  return { lead, recorded, why, caution };
}

export function plannedNote(rr: ResolvedRoad): string | null {
  if (!rr.road.planAnnexRowM || rr.width.wideningShiftIntoPlot_m <= 0) return null;
  return `The 2013 plan widens this road to ${m(rr.road.planAnnexRowM, 0)}. Setbacks and the height plane are measured from the planned edge, about ${m(rr.width.wideningShiftIntoPlot_m)} inside your boundary (dashed orange line).`;
}

export const pct = (a: number, b: number): string => (b > 0 ? `${a >= b ? '+' : ''}${fmt(((a - b) / b) * 100, 0)}%` : '–');
