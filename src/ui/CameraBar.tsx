import { setUi } from './uiStore';

export function CameraBar() {
  const go = (preset: 'overhead' | 'street' | 'fit'): void => setUi({ camera: { preset, nonce: Math.random() } });
  return (
    <div className="camera-bar" role="group" aria-label="Camera">
      <button type="button" onClick={() => go('overhead')}>Overhead</button>
      <button type="button" onClick={() => go('street')}>Street</button>
      <button type="button" onClick={() => go('fit')}>Fit plot</button>
    </div>
  );
}
