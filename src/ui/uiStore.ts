/** Ephemeral UI state (not in the URL): tiles status, hover/selection links, drawing, overlays. */
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import type { LonLat } from '../engine/types';
import type { TilesMode } from '../map/viewer';

export interface StoreyRef { design: 'A' | 'B'; index: number }
export interface UiState {
  tiles: 'loading' | TilesMode;
  tilesWhy?: string;
  baseHeightM: number;
  hover: StoreyRef | null;
  selected: StoreyRef | null;
  ruleHover: string | null;
  drawing: boolean;
  draft: LonLat[] | null;
  roadQuestion: string | null;
  compareSwap: boolean;
  drawerOpen: boolean;
  camera: { preset: 'overhead' | 'street' | 'fit'; nonce: number } | null;
}

export const uiStore = createStore<UiState>(() => ({
  tiles: 'loading', baseHeightM: 0, hover: null, selected: null, ruleHover: null, drawing: false, draft: null,
  roadQuestion: null, compareSwap: false, drawerOpen: true, camera: null,
}));

export const setUi = (p: Partial<UiState>): void => uiStore.setState(p);
export function useUi<T>(sel: (s: UiState) => T): T {
  return useStore(uiStore, sel);
}
