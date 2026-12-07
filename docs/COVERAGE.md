# Course coverage

Every course item from tech doc §7.7, the components that demonstrate it, and where to see them on the demo site (`index.html`). All 41 components are built, so every item has code that covers it.

- **Ticked** = checked in a browser: the demo works from `file://` and over HTTPS, the console is clean, and the item is visible in the demo.

## Confirmed items

- [ ] **Semantic HTML5**: all components; `index.html` uses `header`, `main`, `section`, `article`, one `<h1>` per route; `rs-navbar` (`<nav>`), `rs-card` (`<article>`). All routes.
- [ ] **Canvas**: `rs-chart-canvas`, `rs-chart-worker`. `#/components/data`
- [ ] **Drag&Drop**: `rs-sortable` and `rs-dropzone` (HTML5 drag and drop), `rs-window` (pointer drag). `#/components/interaction`, `#/components/layout`
- [ ] **JS + HTML5 + CSS3 together**: `rs-theme-switch`, `rs-window`, `rs-modal`. `#/components/layout`
- [ ] **New HTML5 form elements**: `rs-input`, `rs-slider`, `rs-select` (`datalist`), `rs-date-picker` (`date`), `rs-color-picker` (`color`), `rs-textarea`, `rs-checkbox`, `rs-radio`. `#/components/buttons`
- [ ] **Editable elements**: `rs-editable` (`contenteditable`, view and edit modes), `rs-terminal`. `#/components/interaction`
- [ ] **History API**: `rs-router` (hash routes, back button), `rs-navbar`. Every route.
- [ ] **Audio and video**: `rs-media-player`, with our own recordings `assets/audio/clip.ogg` and `assets/video/clip.webm`; `rs-toast` (sound once the team adds the `.wav` files). `#/components/interaction`
- [ ] **Web storage and sessions**: `localStorage` in `rs-switch`, `rs-theme-switch`, `rs-sortable`, `rs-editable`; `sessionStorage` in `rs-tabs`. `#/components/buttons`, `#/components/layout`, `#/components/interaction`
- [ ] **SVG basics**: `rs-icon-button`, `rs-progress-ring`, `rs-card`. `#/components/buttons`, `#/components/feedback`, `#/components/layout`
- [ ] **Advanced SVG**: `rs-icon` (`<symbol>`/`<use>` sprite), `rs-card` (gradient, clip path, filter), `rs-checkbox` (clip path), `rs-gauge` (transforms). `#/components/layout`, `#/components/buttons`, `#/components/data`
- [ ] **SVG inline in HTML5**: `rs-icon-button`, `rs-gauge`. `#/components/buttons`, `#/components/data`
- [ ] **Animated SVG**: `rs-icon-button`, `rs-switch`, `rs-gauge`, `rs-spinner`, `rs-location-card`. `#/components/buttons`, `#/components/data`, `#/components/feedback`, `#/components/interaction`
- [ ] **Geolocation**: `rs-location-card`. `#/components/interaction` (needs HTTPS; from `file://` it shows the hosted-version hint)
- [ ] **Web workers**: `rs-chart-worker` (worker from an inline `Blob`). `#/components/data`
- [ ] **Server-sent events**: `rs-live-feed` (`EventSource`, simulated events without `src`). `#/components/data`

## Guessed items

- [ ] **SVG animation methods (SMIL, CSS, rAF)**: `rs-spinner` (all three builds), `rs-icon-button`. `#/components/feedback`, `#/components/buttons`
- [ ] **createElementNS**: `rs-icon-button`, `rs-gauge`, `rs-chart-svg`. `#/components/buttons`, `#/components/data`
- [ ] **SVG interactivity**: `rs-button` (click ripple), `rs-rating`, `rs-tooltip`, `rs-draggable-svg`, `rs-chart-svg`. `#/components/buttons`, `#/components/layout`, `#/components/interaction`, `#/components/data`
- [ ] **Data-driven SVG**: `rs-gauge`, `rs-chart-svg`. `#/components/data`
- [ ] **fetch + JSON**: `rs-table` (`fetch` + `response.json()`, inline JSON fallback on `file://`), `rs-terminal` (`fetch <https url>`, pretty-prints JSON). `#/components/data`, `#/components/interaction`
- [ ] **Timers and Date**: `rs-clock`, `rs-taskbar` (clock), `rs-live-feed`. `#/components/data`, `#/components/layout`
- [ ] **Modern ES6**: all 41 components (classes, arrow functions, template literals, `const`/`let`). All routes.
