import { useState } from 'react';
import { appStore } from '../state/store';
import { encodeState } from '../state/url';
import { toCSV } from '../state/csv';
import { mapRef } from './MapView';
import { setPrintSnapshot } from './PrintSummary';

export function shareUrl(): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#${encodeState(appStore.getState().state)}`;
}

export function Exports({ disabled }: { disabled: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async (): Promise<void> => {
    const url = shareUrl();
    history.replaceState(null, '', url);
    try { await navigator.clipboard.writeText(url); } catch { /* clipboard blocked: the URL bar already holds the link */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const csv = (): void => {
    const e = appStore.getState().evaluation;
    if (!e) return;
    const blob = new Blob([toCSV(e)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'plot-check-floors.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const print = (): void => {
    const v = mapRef.current?.viewer;
    if (v) { v.scene.render(); setPrintSnapshot(v.canvas.toDataURL('image/png')); }
    window.dispatchEvent(new Event('beforeprint'));
    setTimeout(() => window.print(), 120);
  };
  return (
    <div className="exports">
      <button type="button" disabled={disabled} onClick={print} title="Print a one-page summary" data-testid="print">⤓ Print</button>
      <button type="button" disabled={disabled} onClick={csv} title="Download the floor table as CSV" data-testid="csv">⤓ CSV</button>
      <button type="button" onClick={() => void copy()} title="Copy a link to exactly this state" data-testid="copy-link">{copied ? 'Link copied' : '⧉ Copy link'}</button>
    </div>
  );
}
