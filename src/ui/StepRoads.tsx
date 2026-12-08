import { useState } from 'react';
import { appStore, useApp } from '../state/store';
import { setUi, useUi } from './uiStore';
import type { ResolvedRoad } from '../engine/site/site';
import type { RoadAnswer } from '../engine/site/roads';
import { edgeKey } from '../engine/site/roads';
import { plannedNote, roadChipText, roadQuestion } from './copy';
import { ROAD_COLOURS } from '../map/plotLayer';
import { m } from './format';

const answer = (id: string, a: RoadAnswer | null): void =>
  appStore.getState().set((s) => {
    const roads = { ...s.roads };
    if (a) roads[id] = a; else delete roads[id];
    return { roads };
  });

function Question({ rr, colour }: { rr: ResolvedRoad; colour: string }) {
  const q = roadQuestion(rr);
  const [survey, setSurvey] = useState(rr.answer.kind === 'survey' ? String(rr.answer.rowM) : '');
  const w = rr.road.registerRowM;
  const note = plannedNote(rr);
  const done = (a: RoadAnswer): void => { answer(rr.road.id, a); setUi({ roadQuestion: null }); };
  return (
    <div className="question" style={{ borderLeftColor: colour }} data-testid={`question-${rr.road.id}`}>
      <p>{q.lead} <strong>{q.recorded}</strong></p>
      {q.why && <p className="why" data-testid="why">{q.why}</p>}
      {q.caution && <p className="hint">{q.caution}</p>}
      {note && <p className="hint" data-testid="planned-note">{note}</p>}
      <div className="answers">
        {w !== null && <button type="button" className={rr.answer.kind === 'register' && rr.road.id in appStore.getState().state.roads ? 'primary' : ''} onClick={() => done({ kind: 'register' })} data-testid="use-register">Use {m(w)}</button>}
        <span className="survey">
          <input type="number" min={1} step={0.1} placeholder="m" value={survey} onChange={(ev) => setSurvey(ev.target.value)} aria-label="Surveyed width in metres" data-testid="survey-input" />
          <button type="button" disabled={!(Number(survey) > 0)} onClick={() => done({ kind: 'survey', rowM: Number(survey) })} data-testid="use-survey">I have a survey</button>
        </span>
        {w !== null && <button type="button" onClick={() => done({ kind: 'unsure' })} data-testid="use-unsure">Not sure: show both results</button>}
        <button type="button" className="link" onClick={() => done({ kind: 'notPublic' })}>Not a public road</button>
      </div>
    </div>
  );
}

function Edge({ i, len }: { i: number; len: number }) {
  const a = useApp((s) => s.state.roads[edgeKey(i)]);
  const [w, setW] = useState(a?.kind === 'public' ? String(a.rowM) : '');
  return (
    <div className="edge" data-testid={`edge-${i}`}>
      <p>Edge {i + 1} ({m(len, 0)}): Is this a public road? It isn't in the city's road list.</p>
      <div className="answers">
        <button type="button" className={a?.kind !== 'public' ? 'primary' : ''} onClick={() => answer(edgeKey(i), null)}>No / not sure</button>
        <span className="survey">
          <input type="number" min={1} step={0.1} placeholder="width m" value={w} onChange={(ev) => setW(ev.target.value)} aria-label={`Width of the road at edge ${i + 1}`} />
          <button type="button" disabled={!(Number(w) > 0)} className={a?.kind === 'public' ? 'primary' : ''} onClick={() => answer(edgeKey(i), { kind: 'public', rowM: Number(w) })}>Yes, public</button>
        </span>
      </div>
    </div>
  );
}

export function StepRoads() {
  const e = useApp((s) => s.evaluation);
  const answers = useApp((s) => s.state.roads);
  const attest = useApp((s) => s.state.attest);
  const open = useUi((s) => s.roadQuestion);
  if (!e) return null;
  const site = e.site;
  const ring = site.plot[0];
  const register = site.roads.filter((r) => !r.road.id.startsWith('edge:'));
  return (
    <div className="step-roads">
      {register.length === 0 && <p>No road in the city's register touches this plot. If an edge faces a public road, mark it below.</p>}
      {register.map((rr) => {
        const k = site.roads.indexOf(rr);
        const colour = ROAD_COLOURS[k % ROAD_COLOURS.length];
        const answered = rr.road.id in answers;
        return answered && open !== rr.road.id ? (
          <button key={rr.road.id} type="button" className="chip" style={{ background: colour }} onClick={() => setUi({ roadQuestion: rr.road.id })} data-testid={`chip-${rr.road.id}`}>
            {roadChipText(rr)} <span className="edit">change</span>
          </button>
        ) : (
          <Question key={rr.road.id} rr={rr} colour={colour} />
        );
      })}
      {site.unregisteredEdges.length > 0 && (
        <details className="edges" open={site.unregisteredEdges.some((i) => answers[edgeKey(i)]?.kind === 'public')}>
          <summary>Other edges ({site.unregisteredEdges.length}): not in the city's road list</summary>
          {site.unregisteredEdges.map((i) => (
            <Edge key={i} i={i} len={Math.hypot(ring[(i + 1) % ring.length][0] - ring[i][0], ring[(i + 1) % ring.length][1] - ring[i][1])} />
          ))}
        </details>
      )}
      <label className="check">
        <input type="checkbox" checked={!!attest.roadContinues} onChange={(ev) => appStore.getState().set((s) => ({ attest: { ...s.attest, roadContinues: ev.target.checked } }))} />
        The frontage road runs on to another public road at least as wide (needed for a tower, MR33 ข้อ 2).
      </label>
      <button type="button" className="primary next" onClick={() => appStore.getState().set((s) => ({ view: { ...s.view, step: 3 } }))} data-testid="next-building">Next: building</button>
    </div>
  );
}
