import { appStore, useApp } from '../state/store';
import { defaultsFor } from '../state/defaults';
import type { BuildingUse } from '../engine/rules/rubric';
import type { TypeInputs } from '../engine/designs/types';

const TYPES: { use: BuildingUse; label: string; blurb: string }[] = [
  { use: 'condo', label: 'Condo / Apartment', blurb: 'อาคารอยู่อาศัยรวม: 30% open space, units' },
  { use: 'hotel', label: 'Hotel', blurb: 'A public building: 10% open space, rooms' },
  { use: 'office', label: 'Office', blurb: '10% open space, net office area' },
];

type NumKey = 'unitSizeM2' | 'lobbyM2' | 'shopsM2' | 'supermarketM2' | 'm2PerSpace';

function setInputs(patch: Partial<TypeInputs>): void {
  appStore.getState().set((s) => ({ inputs: { ...s.inputs, ...patch } }));
}

function Num({ label, value, onChange, step = 1, min = 0, max, unit, testid }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string; testid?: string }) {
  return (
    <label className="num">
      <span>{label}</span>
      <span className="inp">
        <input type="number" value={Number.isFinite(value) ? value : ''} step={step} min={min} max={max} data-testid={testid}
          onChange={(ev) => { const v = Number(ev.target.value); if (ev.target.value !== '' && Number.isFinite(v) && v >= min && (max === undefined || v <= max)) onChange(v); }} />
        {unit && <em>{unit}</em>}
      </span>
    </label>
  );
}

export function StepBuilding() {
  const type = useApp((s) => s.state.type);
  const t = useApp((s) => s.state.inputs);
  const attest = useApp((s) => s.state.attest);
  const e = useApp((s) => s.evaluation);
  const front = Math.max(0, ...(e?.site.roads.filter((r) => r.isPublic).map((r) => r.width.rowForGates_m ?? 0) ?? [0]));
  const choose = (use: BuildingUse): void => {
    // switching keeps floors, positions and shared inputs; resets the type-specific ones
    appStore.getState().set((s) => ({ type: use, inputs: { ...s.inputs, use, ...defaultsFor(use), heights: { ...s.inputs.heights, typicalM: defaultsFor(use).heights.typicalM } } }));
  };
  const num = (k: NumKey) => (v: number) => setInputs({ [k]: v } as Partial<TypeInputs>);
  const g4 = e?.checks.flatMap((c) => c.gates).find((r) => r.id === 'G-4');
  return (
    <div className="step-building">
      <div className="types" role="radiogroup" aria-label="Building type">
        {TYPES.map((x) => (
          <button key={x.use} type="button" role="radio" aria-checked={type === x.use || (x.use === 'condo' && type === 'apartment')} className={`type${type === x.use ? ' on' : ''}`} onClick={() => choose(x.use)} data-testid={`type-${x.use}`}>
            <strong>{x.label}</strong>
            <span>{x.blurb}</span>
          </button>
        ))}
      </div>
      <div className="inputs">
        {type !== 'office' && <Num label={type === 'hotel' ? 'Average room size (gross)' : 'Average unit size (gross)'} value={t.unitSizeM2} onChange={num('unitSizeM2')} unit="m²" min={20} testid="unit-size" />}
        <Num label={type === 'office' ? 'Net office share of each floor' : type === 'hotel' ? 'Room share of each floor' : 'Sellable share of each floor'} value={Math.round(t.sellableShare * 100)} onChange={(v) => setInputs({ sellableShare: v / 100 })} unit="%" min={10} max={100} testid="share" />
        {type === 'hotel' && <Num label="Lobby (hotel parking rule)" value={t.lobbyM2} onChange={num('lobbyM2')} unit="m²" />}
        <Num label="Typical floor-to-floor" value={t.heights.typicalM} step={0.05} min={2.4} max={6} onChange={(v) => setInputs({ heights: { ...t.heights, typicalM: v } })} unit="m" />
        <Num label="Ground floor (low-rise)" value={t.heights.groundM} step={0.05} min={2.4} max={8} onChange={(v) => setInputs({ heights: { ...t.heights, groundM: v } })} unit="m" />
        <Num label="Ground floor (tower)" value={t.towerGroundM ?? 4.5} step={0.05} min={2.4} max={8} onChange={(v) => setInputs({ towerGroundM: v })} unit="m" />
        <Num label="Parking floor" value={t.heights.parkingM} step={0.05} min={2.2} max={5} onChange={(v) => setInputs({ heights: { ...t.heights, parkingM: v } })} unit="m" />
        <Num label="Parapet" value={t.heights.parapetM} step={0.1} min={0} max={3} onChange={(v) => setInputs({ heights: { ...t.heights, parapetM: v } })} unit="m" />
        <Num label="Gross area per parking space (assumption)" value={t.m2PerSpace} onChange={num('m2PerSpace')} unit="m²" min={12} />
        <Num label="Ground-floor shops / F&B" value={t.shopsM2} onChange={num('shopsM2')} unit="m²" />
        <Num label="Daily-goods supermarket" value={t.supermarketM2} onChange={num('supermarketM2')} unit="m²" testid="supermarket" />
      </div>
      <details className="bonuses" data-testid="bonuses">
        <summary>FAR bonuses (optional)</summary>
        <Num label="Rainwater storage" value={t.bonuses.rainwaterM3} onChange={(v) => setInputs({ bonuses: { ...t.bonuses, rainwaterM3: v } })} unit="m³" testid="rainwater" />
        <Num label="Green-building level (0–4)" value={t.bonuses.greenLevel} min={0} max={4} onChange={(v) => setInputs({ bonuses: { ...t.bonuses, greenLevel: Math.round(v) as 0 | 1 | 2 | 3 | 4 } })} />
        <Num label="Affordable-housing area" value={t.bonuses.affordableM2} onChange={(v) => setInputs({ bonuses: { ...t.bonuses, affordableM2: v } })} unit="m²" />
        {type === 'hotel' && <Num label="Public open space (hotels only)" value={t.bonuses.publicOpenSpaceM2} onChange={(v) => setInputs({ bonuses: { ...t.bonuses, publicOpenSpaceM2: v } })} unit="m²" />}
      </details>
      <details className="advanced">
        <summary>Advanced</summary>
        <label className="check">
          <input type="checkbox" checked={t.fireLanePermeable} onChange={(ev) => setInputs({ fireLanePermeable: ev.target.checked })} data-testid="fire-lane-permeable" />
          Fire lane uses grass-block paving (count it as permeable). Off by default (research I-15): on, towers can cover more of the plot.
        </label>
      </details>
      {t.supermarketM2 > 0 && (
        <div className="retail m-flip" data-testid="retail">
          {front < 30 ? (
            <p className="error" data-testid="g4-fail">Supermarket: {g4?.note ?? 'needs a 30 m public road (BMA retail ordinance 2548, Area 3).'} This plot's widest road is {front.toFixed(1)} m.</p>
          ) : (
            <>
              <p>Supermarket conditions (BMA retail ordinance 2548, Area 3): confirm each.</p>
              {[
                ['retail1', 'The road joins a public road at least as wide (1)'],
                ['retail2', 'The driveway is at least 200 m from a junction of roads ≥ 12 m (2)'],
                ['retail3', 'Front setback of at least 50 m (3)'],
                ['retail4', 'Side and rear setbacks of at least 6 m (4)'],
                ['retail5', 'Open space ≥ 30% of the plot, half of it planted (5)'],
                ['retail6', 'At least 500 m from temples, schools, hospitals and monuments (6)'],
              ].map(([k, label]) => (
                <label key={k} className="check" data-testid={`cond-${k}`}>
                  <input type="checkbox" checked={!!attest[k]} onChange={(ev) => appStore.getState().set((s) => ({ attest: { ...s.attest, [k]: ev.target.checked } }))} />
                  {label}
                </label>
              ))}
            </>
          )}
        </div>
      )}
      <button type="button" className="primary next" onClick={() => appStore.getState().set((s) => ({ view: { ...s.view, step: 4 } }))} data-testid="next-shape">Next: shape</button>
    </div>
  );
}
