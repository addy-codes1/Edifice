import type { BuildingUse } from '../engine/rules/rubric';
import type { TypeInputs } from '../engine/designs/types';
import type { AppState } from './schema';

/** Type-specific defaults (spec 6.4, Global Constraints). */
export function defaultsFor(use: BuildingUse): Pick<TypeInputs, 'unitSizeM2' | 'sellableShare' | 'lobbyM2' | 'heights'> {
  const base = { groundM: 3.5, parkingM: 2.85, parapetM: 1.2 };
  switch (use) {
    case 'hotel':
      return { unitSizeM2: 35, sellableShare: 0.65, lobbyM2: 200, heights: { ...base, typicalM: 3.1 } };
    case 'office':
      return { unitSizeM2: 0, sellableShare: 0.8, lobbyM2: 0, heights: { ...base, typicalM: 3.8 } };
    default:
      return { unitSizeM2: 45, sellableShare: 0.75, lobbyM2: 0, heights: { ...base, typicalM: 2.85 } };
  }
}

export function defaultInputs(use: BuildingUse): TypeInputs {
  return {
    use,
    ...defaultsFor(use),
    towerGroundM: 4.5,
    shopsM2: 0,
    supermarketM2: 0,
    m2PerSpace: 30,
    parkingPlacement: 'podium',
    fireLanePermeable: false,
    bonuses: { rainwaterM3: 0, greenLevel: 0, affordableM2: 0, publicOpenSpaceM2: 0 },
  };
}

export const defaultState: AppState = {
  v: 1,
  plot: null,
  roads: {},
  type: 'condo',
  inputs: defaultInputs('condo'),
  controls: { A: {}, B: {} },
  attest: {},
  view: { design: 'A', drawer: 'floors', step: 1 },
};
