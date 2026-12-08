import type { Evaluation } from '../engine/evaluate';

export const CSV_HEADER = 'design,floor,use,gross_m2,sellable_m2,units,top_m,limited_by,status';

const q = (s: string): string => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** One row per storey per design (basements included), unrounded to 0.01. */
export function toCSV(e: Evaluation): string {
  const rows = [CSV_HEADER];
  for (const d of e.designs) {
    for (const s of [...[...d.basement].reverse(), ...d.storeys]) {
      rows.push([d.id, String(s.storey.index), s.use, s.grossM2.toFixed(2), s.sellableM2.toFixed(2), String(s.units), s.storey.topM.toFixed(2), q(s.limitedBy), s.status === 'over' ? `over (${s.overRule ?? ''})` : 'ok'].join(','));
    }
  }
  return rows.join('\n') + '\n';
}
