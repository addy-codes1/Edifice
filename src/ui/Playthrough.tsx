import { useEffect, useState } from 'react';
import { appStore, useApp } from '../state/store';
import { m2 } from './format';

export const STEP_MS = 2500;

const setStep = (n: number | undefined): void => appStore.getState().set((s) => ({ view: { ...s.view, playthrough: n } }));

/** "How we got here": the allowed space carved rule by rule in the fixed spec 6.10 order. */
export function Playthrough() {
  const e = useApp((s) => s.evaluation);
  const step = useApp((s) => s.state.view.playthrough);
  const [playing, setPlaying] = useState(false);
  const steps = e?.playthrough ?? [];
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      const cur = appStore.getState().state.view.playthrough ?? -1;
      if (cur + 1 >= steps.length) { setPlaying(false); return; }
      setStep(cur + 1);
    }, STEP_MS);
    return () => clearInterval(t);
  }, [playing, steps.length]);
  if (!e || steps.length === 0) return null;
  if (step === undefined) {
    return <button type="button" className="play-open" onClick={() => setStep(0)} data-testid="playthrough-open">How we got here</button>;
  }
  const s = steps[Math.min(step, steps.length - 1)];
  return (
    <div className="playthrough m-panel" data-testid="playthrough">
      <div className="pt-head">
        <strong>How we got here</strong> <span>step {step + 1} of {steps.length + 1}</span>
        <button type="button" className="x" onClick={() => { setPlaying(false); setStep(undefined); }}>Close</button>
      </div>
      <div key={step} className="m-flip">
        <h5 data-testid="pt-title">{step + 1}. {s.title}</h5>
        {s.quoteTh && <p lang="th" className="th">“{s.quoteTh}”</p>}
        <p>{s.plainEn}</p>
        <p className="removed" data-testid="pt-removed">Removes {m2(s.removedM2)}, summed over all floors</p>
        {step === steps.length - 1 && e.headline && <p className="final">= allowed: {m2(e.headline.maxGrossM2)}</p>}
      </div>
      <div className="row">
        <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} data-testid="pt-back">Back</button>
        <button type="button" disabled={step >= steps.length - 1} onClick={() => setStep(step + 1)} data-testid="pt-next">Next</button>
        <button type="button" onClick={() => setPlaying(!playing)} data-testid="pt-play">{playing ? 'Pause' : 'Play'}</button>
      </div>
    </div>
  );
}
