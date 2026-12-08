import { useEffect, useRef } from 'react';
import type { MapController } from '../map/controller';

/** The live controller, for components that need the viewer (callout, print snapshot). */
export const mapRef: { current: MapController | null } = { current: null };

export function MapView() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let ctrl: MapController | null = null;
    let cancelled = false;
    void import('../map/controller').then(({ MapController }) => {
      if (cancelled || !el.current) return;
      ctrl = new MapController(el.current);
      mapRef.current = ctrl;
      (window as unknown as { __map?: MapController }).__map = ctrl;
      void ctrl.start(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || undefined);
    });
    return () => {
      cancelled = true;
      ctrl?.destroy();
      mapRef.current = null;
    };
  }, []);
  return <div ref={el} className="map" data-testid="map" />;
}
