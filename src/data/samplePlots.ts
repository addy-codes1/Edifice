import type { LonLat } from '../engine/types';

/**
 * Sample plots chosen from the BMA snapshot to the spec 6.2 criteria (positions computed from the
 * register centrelines; see src/data/samplePlots.test.ts for what each must show).
 */
export interface SamplePlot { id: 'narrow-soi' | 'thonglor-corner' | 'flag-lot'; label: string; blurb: string; lonlat: LonLat[]; deedAreaM2?: number }

export const samplePlots: SamplePlot[] = [
  {
    id: 'narrow-soi',
    label: 'Narrow soi',
    blurb: '1 rai on Soi Ekkamai 10 (7.0 m): no tower allowed, low-rise vs basement.',
    lonlat: [[100.5884127, 13.7289555], [100.5887824, 13.7289461], [100.588792, 13.7293075], [100.5884223, 13.729317]],
  },
  {
    id: 'thonglor-corner',
    label: 'Corner on Thong Lo',
    blurb: 'About 2 rai at Thong Lo (24 m) and Thong Lo 2 (11 m): tower vs low-rise, corner height rule.',
    lonlat: [[100.5801632, 13.7263366], [100.5806701, 13.7262973], [100.580947, 13.7267463], [100.58044, 13.7267856]],
  },
  {
    id: 'flag-lot',
    label: 'Flag lot',
    blurb: 'A 14 m frontage on Soi Ekkamai 6 (12 m) narrowing to a 10 m neck: fails the 12 m tower access strip.',
    lonlat: [[100.5869677, 13.7262914], [100.5868386, 13.7262831], [100.5868422, 13.726229], [100.5868606, 13.7262301], [100.5868727, 13.7260498], [100.5866144, 13.7260332], [100.5866386, 13.7256724], [100.5870538, 13.725699], [100.5870296, 13.7260598], [100.586965, 13.7260557], [100.5869529, 13.7262361], [100.5869713, 13.7262372]],
  },
];
