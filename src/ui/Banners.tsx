import { appStore, useApp } from '../state/store';
import { useUi } from './uiStore';

export function Banners() {
  const e = useApp((s) => s.evaluation);
  const notice = useApp((s) => s.notice);
  const tiles = useUi((s) => s.tiles);
  const why = useUi((s) => s.tilesWhy);
  const items: { kind: string; text: string; tone: 'warn' | 'info' | 'bad' }[] = [];
  const LABEL = { bad: 'Not allowed.', warn: 'Check.', info: 'Note.' } as const;
  if (notice) items.push({ kind: 'notice', text: notice, tone: 'info' });
  if (tiles === 'fallback') items.push({ kind: 'tiles', text: `Photorealistic city unavailable; showing city building data.${why ? ` (${why})` : ''}`, tone: 'info' });
  for (const b of e?.banners ?? []) items.push({ kind: b.kind, text: b.text, tone: b.kind === 'outside-zone' || b.kind === 'nothing-buildable' ? 'bad' : 'warn' });
  if (items.length === 0) return null;
  return (
    <div className="banners" role="status">
      {items.map((b) => (
        <div key={b.kind + b.text} className={`banner ${b.tone} m-panel`} data-testid={`banner-${b.kind}`}>
          <span><span className="label">{LABEL[b.tone]}</span> {b.text}</span>
          {b.kind === 'notice' && (
            <button type="button" className="x" onClick={() => appStore.getState().setNotice(undefined)}>Dismiss</button>
          )}
        </div>
      ))}
    </div>
  );
}
