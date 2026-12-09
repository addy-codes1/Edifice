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
| Banner appears | Panel: rise and fade. Dismissal is instant | `Banners` |
| Play-through panel opens; step changes | Panel; the step text fades (state flip) | `Playthrough` |
| Print preview, share link copy | None | `Exports` |
| Headline figures | Change in place, instantly; the over-limit and "not sure" lines fade in | `Headline` |

Cesium owns the camera: presets and the plot fit fly with Cesium's own easing, and no CSS or code
animates the camera for a UI transition.
