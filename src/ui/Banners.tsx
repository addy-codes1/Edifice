import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { appStore, useApp } from '../state/store';
import { useUi } from './uiStore';

type Tone = 'warn' | 'info' | 'bad';
interface Item { key: string; kind: string; text: string; tone: Tone }
interface Shown extends Item { open: boolean; leaving: boolean }

const LABEL = { bad: 'Not allowed.', warn: 'Check.', info: 'Note.' } as const;

/** Motion runs only after the user's first click or key press, and never with reduced motion. */
function motionOn(): boolean {
  return document.documentElement.classList.contains('motion-ready') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** The close duration comes from the motion tokens, never from this component. */
function closeMs(): number {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--dur-flip').trim();
  return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : 0;
}

export function Banners() {
  const e = useApp((s) => s.evaluation);
  const notice = useApp((s) => s.notice);
  const tiles = useUi((s) => s.tiles);
  const why = useUi((s) => s.tilesWhy);

  // banners are keyed by kind (and occurrence), so a banner whose text follows the data updates in
  // place instead of re-animating on every slider tick
  const items: Item[] = [];
  const seen = new Map<string, number>();
  const push = (kind: string, text: string, tone: Tone): void => {
    const n = seen.get(kind) ?? 0;
    seen.set(kind, n + 1);
    items.push({ key: `${kind}:${n}`, kind, text, tone });
  };
  if (notice) push('notice', notice, 'info');
  if (tiles === 'fallback') push('tiles', `Photorealistic city unavailable; showing city building data.${why ? ` (${why})` : ''}`, 'info');
  for (const b of e?.banners ?? []) push(b.kind, b.text, b.kind === 'outside-zone' || b.kind === 'nothing-buildable' ? 'bad' : 'warn');

  // presence: new banners mount closed and open on the next frame; removed ones close, then unmount
  const [shown, setShown] = useState<Shown[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const itemsKey = items.map((i) => `${i.key}\u0000${i.text}\u0000${i.tone}`).join('\u0001');
  useEffect(() => {
    const animate = motionOn();
    setShown((prev) => {
      // keep every banner in its place while it closes: order follows the previous list, new ones last
      const byKey = new Map(items.map((i) => [i.key, i]));
      const next: Shown[] = [];
      for (const p of prev) {
        const i = byKey.get(p.key);
        if (i) {
          const t = timers.current.get(p.key);
          if (t) { clearTimeout(t); timers.current.delete(p.key); }
          next.push({ ...i, open: p.leaving ? !animate : p.open || !animate, leaving: false });
          byKey.delete(p.key);
        } else if (p.leaving) {
          next.push(p);
        } else if (animate) {
          next.push({ ...p, open: false, leaving: true });
          timers.current.set(p.key, setTimeout(() => {
            timers.current.delete(p.key);
            setShown((cur) => cur.filter((c) => !(c.key === p.key && c.leaving)));
          }, closeMs()));
        }
      }
      for (const i of byKey.values()) next.push({ ...i, open: !animate, leaving: false });
      return next;
    });
  }, [itemsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // open freshly mounted banners on the next frame so the transition has a closed state to start from
  useEffect(() => {
    if (!shown.some((s) => !s.open && !s.leaving)) return;
    const id = requestAnimationFrame(() => setShown((cur) => cur.map((s) => (s.leaving ? s : { ...s, open: true }))));
    return () => cancelAnimationFrame(id);
  }, [shown]);

  useEffect(() => () => { for (const t of timers.current.values()) clearTimeout(t); }, []);

  const dismiss = (ev: MouseEvent<HTMLButtonElement>): void => {
    // keep keyboard focus in the page: the button is about to leave, so hand focus to the main area
    const hadFocus = document.activeElement === ev.currentTarget;
    appStore.getState().setNotice(undefined);
    if (hadFocus) document.querySelector<HTMLElement>('main.main')?.focus({ preventScroll: true });
  };

  if (shown.length === 0) return null;
  return (
    <div className="banners" role="status">
      {shown.map((b) => (
        <div key={b.key} className={`banner ${b.tone} t-toast${b.open ? ' is-open' : ''}`} data-testid={`banner-${b.kind}`} aria-hidden={b.leaving || undefined}>
          <span><span className="label">{LABEL[b.tone]}</span> {b.text}</span>
          {b.kind === 'notice' && !b.leaving && (
            <button type="button" className="x" onClick={dismiss}>Dismiss</button>
          )}
        </div>
      ))}
    </div>
  );
}
