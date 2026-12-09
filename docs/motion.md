# Motion

Every movement in the app explains a change the user caused. Nothing moves on load, nothing loops,
numbers never count up, and tables never slide.

## Tokens (`src/ui/styles.css`, `:root`)

| Token | Value | Used for |
|---|---|---|
| `--dur-flip` | 120 ms | A state flip: something appears or changes in place |
| `--dur-panel` | 200 ms | A panel opens |
| `--dur-view` | 260 ms | The view changes |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | The only curve |

Classes: `m-flip` (fade, 120 ms), `m-panel` (4 px rise and fade, 200 ms), `m-panel-fade` (fade, 200 ms),
`m-view` (rise and fade, 260 ms). Transform and opacity only. They apply only under `.motion-ready`,
which the app adds to `<html>` at the user's first click or key press, so a first render or an
opened link never animates. With `prefers-reduced-motion: reduce`, every animation and transition is
removed and Cesium camera flights become instant.

## Scope: what moves and what doesn't

| State change | Motion | Owner |
|---|---|---|
| Step advance (a rail step opens) | Panel: body rises and fades in | `StepRail` |
| Plot vertex added or moved | None: the point sits under the cursor at once (Cesium canvas) | `map/drawTool` |
| Plot validation error | State flip: fade | `StepPlot` |
| Road confirmed (question becomes chip) or reopened | State flip: fade | `StepRoads` |
| Building type switch | None (a border change, not transform or opacity) | `StepBuilding` |
| Floors slider, tower position, depth, podium | Values, table and 3D change instantly; the legal-maximum mark glides (panel, transform) when the legal range moves | `StepShape` |
| Drawer tab switch (Floors, Rules) | State flip: the new pane fades in; rows never move | `Drawer` |
| Drawer opened | Panel fade of the content; the height snaps | `Drawer` |
| Single design and Compare | View change: rise and fade | `Drawer` |
| Design pill selection | None: numbers and floors change in place | `TopBar`, `StepShape` |
| Compare swap | None: solid and outline swap instantly in 3D | `Compare` |
| 3D floor hover | Floor turns yellow at once (Cesium); the HTML callout fades in (opacity only, since it is positioned with transform) | `map/floorsLayer`, `Callout` |
| 3D floor select | None (yellow, instant) | `map/floorsLayer` |
| Banner appears | Panel: rise, slight scale and fade (transitions.dev toast, below). Leaving or dismissing: state flip, then it unmounts | `Banners` |
| Play-through panel opens; step changes | Panel; the step text fades (state flip) | `Playthrough` |
| Print preview, share link copy | None | `Exports` |
| Headline figures | Change in place, instantly; the over-limit and "not sure" lines fade in | `Headline` |

Cesium owns the camera: presets and the plot fit fly with Cesium's own easing, and no CSS or code
animates the camera for a UI transition.

## Library pass (transitions.dev)

Four places were allowed a library transition. Each was compared with what was already there.

| Place | Candidate | Verdict |
|---|---|---|
| Drawer open/close | `panel-reveal` | Rejected: blur filter, 400/350 ms off the token scale, and an exit would delay the map getting its space back |
| Compare A/B swap | `text-states-swap` | Rejected: it would animate the button label, not the swap, which happens in the 3D canvas |
| Design pill selection | `tabs-sliding` | Rejected: it animates `width` (a layout property); our pills differ in width |
| Banner appear | `toast` | **Adopted, adapted**: see below |

`toast` was adopted because it adds what the hand-written rise lacked: an exit and an open/close
asymmetry. Adaptations: durations from the tokens (open `--dur-panel`, close `--dur-flip`), 4 px travel,
blur removed, gated by `.motion-ready`. Banners are keyed by kind, so a banner whose text follows the
data (for example the roof height while dragging floors) updates in place instead of re-animating.
A leaving banner keeps its place while it closes, and if it held keyboard focus, focus moves to the
main area.

Verified (`scripts/check-banner-motion.mjs` (run against `npm run dev`), transitions stepped at exact 30 fps):
appear 200 ms and leave 120 ms, both `opacity` and `transform` only; the Floors and Rules row boxes do
not change in any frame; with reduced motion no transition runs and leaving banners go at once; focus
stays on the floors slider when a banner appears and moves to the main area after a keyboard dismiss.
Build delta against the previous pass: +0.13 kB gzip CSS, +0.55 kB gzip JS, +0.68 kB total.
Licence: see `THIRD_PARTY_NOTICES.md`.
