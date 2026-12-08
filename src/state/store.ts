/**
 * App store: the state, the latest evaluation, and the city data. `set` merges a patch; evaluation is
 * scheduled once per animation frame, so a burst of slider moves costs one evaluate with the latest
 * state.
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import { useStore as useZustand } from 'zustand';
import type { AppState } from './schema';
import { defaultState } from './defaults';
import type { CityData } from '../engine/data/cityData';
import { evaluate as engineEvaluate, type Evaluation } from '../engine/evaluate';

export interface AppStore {
  state: AppState;
  evaluation: Evaluation | null;
  data: CityData | null;
  notice?: string;
  set(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)): void;
  setData(data: CityData): void;
  setNotice(n?: string): void;
}

export interface StoreDeps {
  evaluate: (s: AppState, d: CityData) => Evaluation;
  raf: (cb: () => void) => void;
  initial?: AppState;
}

export function createAppStore(deps: StoreDeps): StoreApi<AppStore> {
  let scheduled = false;
  const store = createStore<AppStore>((setS, get) => {
    const schedule = (): void => {
      if (scheduled) return;
      scheduled = true;
      deps.raf(() => {
        scheduled = false;
        const { state, data } = get();
        if (!data) return;
        setS({ evaluation: deps.evaluate(state, data) });
      });
    };
    return {
      state: deps.initial ?? defaultState,
      evaluation: null,
      data: null,
      set(patch) {
        const p = typeof patch === 'function' ? patch(get().state) : patch;
        setS({ state: { ...get().state, ...p } });
        schedule();
      },
      setData(data) {
        setS({ data });
        schedule();
      },
      setNotice(n) {
        setS({ notice: n });
      },
    };
  });
  return store;
}

const raf = (cb: () => void): void => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => cb());
  else setTimeout(cb, 0);
};

export const appStore = createAppStore({ evaluate: engineEvaluate, raf });

export function useApp<T>(selector: (s: AppStore) => T): T {
  return useZustand(appStore, selector);
}
