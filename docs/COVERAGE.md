# Course coverage

Every course item from tech doc §7.7, the built component that demonstrates it, and where to see it on the demo site (`index.html`).

- **Ticked** = checked in a browser: the demo works from `file://` and over HTTPS, the console is clean, and the item is visible in the demo.
- **Status** = what the code covers today. **Built**: a built component fully demonstrates the item. **Partly**: a planned Phase 2 component is still needed. **Not yet**: nothing built.

## Confirmed items

- [ ] **Semantic HTML5**: all components; `index.html` uses `header`, `nav`, `main`, `section`, `article`, one `<h1>` per route. Partly (`rs-navbar`, `rs-card` planned). All routes.
- [ ] **Canvas**: `rs-chart-canvas`, `rs-chart-worker`. Built. `#/components/data`
- [ ] **Drag&Drop**: `rs-sortable` (HTML5 drag and drop), `rs-window` (pointer drag). Built. `#/components/interaction`, `#/components/layout`
- [ ] **JS + HTML5 + CSS3 together**: `rs-theme-switch`, `rs-window`. Built. `#/components/layout`
- [ ] **New HTML5 form elements**: `rs-input`, `rs-slider`. Built. `#/components/buttons`
- [ ] **Editable elements**: `rs-editable` (`contenteditable`, view and edit modes). Built. `#/components/interaction`
- [ ] **History API**: `rs-router` (hash routes, back button). Built. Every route.
- [ ] **Audio and video**: `rs-media-player`. Partly: the audio uses our recording `assets/audio/clip.ogg`; the video `assets/video/clip.webm` is not added yet. `#/components/interaction`
- [ ] **Web storage and sessions**: `rs-switch`, `rs-theme-switch`, `rs-sortable`, `rs-editable` (`localStorage`). Partly (`sessionStorage` comes with `rs-tabs`). `#/components/buttons`, `#/components/interaction`
- [ ] **SVG basics**: `rs-icon-button`, `rs-progress-ring`. Built. `#/components/buttons`, `#/components/feedback`
- [ ] **Advanced SVG**: `rs-icon` (`<symbol>`/`<use>` sprite). Partly (clip paths, masks, filters come with `rs-checkbox`). `#/components/layout`
- [ ] **SVG inline in HTML5**: `rs-icon-button`, `rs-gauge`. Built. `#/components/buttons`, `#/components/data`
- [ ] **Animated SVG**: `rs-icon-button`, `rs-switch`, `rs-gauge`, `rs-location-card`. Built. `#/components/buttons`, `#/components/data`, `#/components/interaction`
- [ ] **Geolocation**: `rs-location-card`. Built. `#/components/interaction` (needs HTTPS; from `file://` it shows the hosted-version hint)
- [ ] **Web workers**: `rs-chart-worker` (worker from an inline `Blob`). Built. `#/components/data`
- [ ] **Server-sent events**: `rs-live-feed` (`EventSource`, simulated events without `src`). Built. `#/components/data`

## Guessed items

- [ ] **SVG animation methods (SMIL, CSS, rAF)**: `rs-icon-button`. Built. `#/components/buttons`
- [ ] **createElementNS**: `rs-icon-button`, `rs-gauge`. Built. `#/components/buttons`, `#/components/data`
- [ ] **SVG interactivity**: `rs-button` (click ripple). Partly (`rs-rating`, `rs-tooltip`, `rs-draggable-svg`, `rs-chart-svg` planned). `#/components/buttons`
- [ ] **Data-driven SVG**: `rs-gauge`. Built. `#/components/data`
- [ ] **fetch + JSON**: Not yet (`rs-table`, `rs-terminal` planned).
- [ ] **Timers and Date**: `rs-live-feed` (timestamps, simulated event timer). Partly (`rs-clock`, `rs-taskbar` planned). `#/components/data`
- [ ] **Modern ES6**: all 18 built components (classes, arrow functions, template literals, `const`/`let`). Built. All routes.
