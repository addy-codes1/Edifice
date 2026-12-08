import type { MultiPolygon } from '../types';
import type { BuildingUse } from '../rules/rubric';
import type { AllowedStorey, HeightInputs, Regime, StoreySpec } from '../envelope/allowed';

export type StoreyUse = 'lobby' | 'shops' | 'parking' | 'residential' | 'hotel' | 'office' | 'basement-parking';

export interface DesignStorey {
  storey: StoreySpec;
  use: StoreyUse;
  plate: MultiPolygon;
  grossM2: number;
  /** Sellable (residential), room (hotel) or net office area. */
  sellableM2: number;
  /** Units, rooms, or 0 for offices. */
  units: number;
  /** Parking area and spaces on this storey (a ground storey can mix lobby and parking). */
  parkingM2: number;
  spaces: number;
  /** Rule id that cost this storey the most area, e.g. 'E-4', 'A-5', 'A-1'. */
  limitedBy: string;
  status: 'ok' | 'over';
  overRule?: string;
}

export interface DesignTotals {
  grossM2: number;
  sellableM2: number;
  units: number;
  parkingSpaces: number;
  parkingRequired: number;
  roofDeckM: number;
  topM: number;
  footprintM2: number;
  openSpaceM2: number;
  permeableNeededM2: number;
  /** Non-permeable fire lane inside the open space (high-rise). */
  fireLaneM2: number;
}

export interface TypeInputs {
  use: BuildingUse;
  unitSizeM2: number;
  sellableShare: number;
  lobbyM2: number;
  shopsM2: number;
  supermarketM2: number;
  m2PerSpace: number;
  parkingPlacement: 'podium' | 'basement';
  heights: HeightInputs;
  /** Ground storey height for tower designs (default 4.5 m); `heights.groundM` is the low-rise one. */
  towerGroundM?: number;
  fireLanePermeable: boolean;
  bonuses: { rainwaterM3: number; greenLevel: 0 | 1 | 2 | 3 | 4; affordableM2: number; publicOpenSpaceM2: number };
}

export interface GeneratedDesign {
  regime: Regime;
  storeys: DesignStorey[];
  basement: DesignStorey[];
  totals: DesignTotals;
  /** Allowed plates for this design's storeys (glass layer, attribution). */
  envelope: AllowedStorey[];
  /** Whole-building cap that bound the best design, if any (rule id). */
  capRule: string | null;
  capM2: number;
  notes: string[];
}

/** Low-rise limit: roof deck < 23 m and total < 10,000 m² (BCA ม.4, MR33 ข้อ 1). */
export const LOW_RISE_ROOF_M = 23;
/** "Below 10,000 m²", landed on a whole m² so it never displays as 10,000. */
export const LOW_RISE_CAP_M2 = 9_999;
