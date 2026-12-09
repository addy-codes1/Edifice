import { useEffect, useState } from 'react';
import { appStore } from '../state/store';
import { decodeState, encodeState } from '../state/url';
import { loadCity } from '../state/loadData';
import { TopBar } from './TopBar';
import { StepRail } from './StepRail';
import { MapView } from './MapView';
import { Banners } from './Banners';
import { Headline } from './Headline';
import { Drawer } from './Drawer';
import { CameraBar } from './CameraBar';
import { Callout } from './Callout';
import { PrintSummary } from './PrintSummary';
import './styles.css';

function useIsPhone(): boolean {
  const q = '(max-width: 767px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = (): void => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

let started = false;
function start(): void {
  if (started) return;
  started = true;
  // motion is earned: nothing animates until the user's first click or key press (no load-time motion)
  const ready = (): void => {
    document.documentElement.classList.add('motion-ready');
    window.removeEventListener('pointerdown', ready, true);
    window.removeEventListener('keydown', ready, true);
  };
  window.addEventListener('pointerdown', ready, true);
  window.addEventListener('keydown', ready, true);
  const { state, notice } = decodeState(window.location.hash);
  appStore.getState().set(state);
  if (notice) appStore.getState().setNotice(notice);
  loadCity()
    .then((d) => appStore.getState().setData(d))
    .catch((e) => appStore.getState().setNotice(`City data failed to load (${e instanceof Error ? e.message : String(e)}). Reload to try again.`));
  // keep the URL hash in step with the state (debounced)
  let t: ReturnType<typeof setTimeout> | undefined;
  appStore.subscribe((s, prev) => {
    if (s.state === prev.state) return;
    clearTimeout(t);
    t = setTimeout(() => history.replaceState(null, '', `#${encodeState(s.state)}`), 250);
  });
}

export function App() {
  const phone = useIsPhone();
  useEffect(start, []);
  return (
    <>
    <div className={`app${phone ? ' phone' : ''}`}>
      <TopBar readOnly={phone} />
      {phone && (
        <div className="phone-notice" role="status">
          Best on a laptop. On a phone this tool is read-only: open it on a laptop to draw a plot and shape designs.
        </div>
      )}
      <div className="body">
        {!phone && <StepRail />}
        <main className="main" tabIndex={-1}>
          <div className="map-wrap">
            <MapView />
            <Banners />
            <Headline />
            <CameraBar />
            <Callout />
            <div className="bma-credit" data-testid="bma-credit">
              City data: Bangkok Metropolitan Administration, Dept. of City Planning and Urban Development (BMA CPUD)
            </div>
          </div>
          <Drawer />
        </main>
      </div>
    </div>
    <PrintSummary />
    </>
  );
}
