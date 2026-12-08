import { toRaiNganWah } from '../engine/rules/rubric';

export const fmt = (n: number, d = 0): string => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const m2 = (n: number): string => `${fmt(Math.round(n))} m²`;
export const m = (n: number, d = 1): string => `${fmt(n, d)} m`;
export function rai(areaM2: number): string {
  const r = toRaiNganWah(areaM2);
  return `${r.rai} rai ${r.ngan} ngan ${fmt(r.wah, 1)} sq wah`;
}
