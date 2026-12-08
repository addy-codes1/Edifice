import type { LonLat } from '../engine/types';
import type { BuildingUse } from '../engine/rules/rubric';
import type { RoadAnswer } from '../engine/site/roads';
import type { TypeInputs } from '../engine/designs/types';
import type { DesignControls } from '../engine/designs/best';

export interface AppState {
  v: 1;
  plot: { lonlat: LonLat[]; deedAreaM2?: number } | null;
  roads: Record<string, RoadAnswer>;
  type: BuildingUse;
  inputs: TypeInputs;
  controls: { A: DesignControls; B: DesignControls };
  /** User-attested facts, e.g. 'roadContinues' (G-3) and the retail ordinance conditions (G-4). */
  attest: Record<string, boolean>;
  view: { design: 'A' | 'B' | 'compare'; drawer: 'floors' | 'rules'; step: 1 | 2 | 3 | 4; playthrough?: number };
}
