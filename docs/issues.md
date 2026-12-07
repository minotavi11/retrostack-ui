# RetroStack — GitHub Issues

> **How to use this file.** Each section is one GitHub issue. Create them in batch order using `scripts/create-issues.sh` or by hand. Every issue references the spec sections it implements so the assignee reads those first. The **Visual reference** points to the matching area of `docs/design/preview.html` (open it in a browser) where every state of the component is already drawn with the real tokens. The **Checklist** at the bottom of each issue is the acceptance criteria; every box must be ticked before the PR is merged.
>
> **Labels used:** `foundation`, `core`, `phase-2`, `demo`, `asset`, `docs`, `component`, `bug`, `enhancement`.

---

## Table of Contents

- [Batch 0 — Foundation](#batch-0--foundation)
- [Batch 1 — Core: Buttons and Inputs](#batch-1--core-buttons-and-inputs)
- [Batch 2 — Core: Layout and System](#batch-2--core-layout-and-system)
- [Batch 3 — Core: Data and Graphics](#batch-3--core-data-and-graphics)
- [Batch 4 — Core: Feedback](#batch-4--core-feedback)
- [Batch 5 — Core: Interaction and Content](#batch-5--core-interaction-and-content)
- [Batch 6 — Phase 2: Forms](#batch-6--phase-2-forms)
- [Batch 7 — Phase 2: Layout and Navigation](#batch-7--phase-2-layout-and-navigation)
- [Batch 8 — Phase 2: Feedback](#batch-8--phase-2-feedback)
- [Batch 9 — Phase 2: Data and Graphics](#batch-9--phase-2-data-and-graphics)
- [Batch 10 — Phase 2: Interaction and Content](#batch-10--phase-2-interaction-and-content)
- [Batch 11 — Demo Site and Polish](#batch-11--demo-site-and-polish)

---

## Batch 0 — Foundation

These issues set up the repository, base styles, theme file, component template, and demo site shell. They must be completed before any component work begins.

**Milestone:** M0 Foundation (Sat 2026-12-05)

---

### Issue #1: Project setup — repository, base CSS, theme and component template

**Labels:** `foundation`

**Description**

Set up the RetroStack project structure, the global stylesheet `retrostack.css`, the win98 theme file `themes/win98.css`, and the component template `components/_template.js`. This is the foundation every component depends on.

**References:**
- `docs/technical-documentation.md` §2 (Tech Stack), §3 (Architecture & Folder Structure), §4 (Design System), §5 (Component Contract)
- `docs/design/design-system.md` §1 (Decisions at a glance), §2 (How theming works), §3 (Token reference), §4 (Theme: win98)
- `docs/design/preview.html` — the first `<style>` block is the exact copy of `win98.css`; the second block defines global tokens

**What to deliver:**

1. **`retrostack.css`** — the global stylesheet with:
   - A small CSS reset (`box-sizing: border-box`, margin reset)
   - Base styles driven by tokens (body background, colour, font from `--rs-bg`, `--rs-on-bg`, `--rs-font`, `--rs-text-md`, `--rs-leading`)
   - Global tokens: `--rs-space-1` through `--rs-space-6` (4, 8, 12, 16, 24, 32 px), `--rs-z-sticky` (10), `--rs-z-window` (100), `--rs-z-menu` (500), `--rs-z-modal` (1000), `--rs-z-toast` (1100), `--rs-z-tooltip` (1200)
   - A `prefers-reduced-motion: reduce` media query that shortens all CSS transitions and animations to near-zero

2. **`themes/win98.css`** — every token from design-system.md §3 under `[data-theme="win98"]`:
   - All colour tokens (bg, surface, fg, accent, select, title, status, line, grid, series-1 to series-6)
   - Frame tokens (frame-raised, frame-pressed, frame-inset, frame-flat, frame-window, shadow-float, frame-outset, border-width, radius)
   - Typography tokens (font, font-heading, font-mono, text-sm through text-2xl, leading, letter-spacing, heading-weight, heading-transform, text-shadow-disabled)
   - Focus tokens (focus-outline, focus-offset)
   - Size and motion tokens (control-h, duration-fast/normal/slow, ease)

3. **`components/_template.js`** — a working copy-paste template implementing the component contract (tech doc §5):
   - IIFE wrapper
   - Header comment with tag name, spec section, `Requires`, course topics
   - Double-define guard: `if (customElements.get("rs-example")) return;`
   - `const CSS` string with style injection into `document.head` as `<style id="rs-example-style">`
   - Class extending `HTMLElement` with `constructor`, `connectedCallback` (inject style, build once with `_built` guard), `attributeChangedCallback` (guard with `_built`), `disconnectedCallback`
   - `static observedAttributes` declaration
   - `customElements.define("rs-example", RsExample)`

4. **Folder structure:**
   ```
   retrostack/
     index.html          (placeholder)
     retrostack.css
     themes/
       win98.css
     components/
       _template.js
     assets/
       audio/
       video/
       data/
     server/
     docs/
     scripts/
   ```

5. **GitHub Pages** enabled, deploying from `main`.

**Visual reference**

Open `docs/design/preview.html` in a browser. The **Palette** section shows every colour token read live from the CSS. The **Type, spacing, size and motion** section shows the font stack at every size, the spacing bars, control height, and the motion demo. The **Frames** section shows all six frame tokens rendered as boxes. These are the visual targets the theme file must produce.

![Palette section of preview.html showing all colour tokens rendered as swatches with hex values read from the live CSS](docs/design/preview.html#palette)

![Frames section showing raised, pressed, inset, flat, window, and float frame tokens as rendered boxes](docs/design/preview.html#frames)

**Checklist**

- [ ] `retrostack.css` exists with reset, base styles, global tokens, and reduced-motion query
- [ ] `themes/win98.css` defines every token from design-system.md §3 under `[data-theme="win98"]`
- [ ] `components/_template.js` follows the component contract (tech doc §5) exactly
- [ ] Folder structure matches tech doc §3
- [ ] `index.html` loads `retrostack.css` and `themes/win98.css`, sets `data-theme="win98"` on `<html>`
- [ ] Opening `index.html` from `file://` shows the correct Teal background, Grey surface, Ink text
- [ ] GitHub Pages is on; the site is reachable over HTTPS
- [ ] Console is clean (no errors, no warnings)

---

### Issue #2: Asset creation — icon sprite, sound effects, music, video, sample data, favicon

**Labels:** `foundation`, `asset`

**Description**

Create all the media assets the framework needs. Every asset must be our own work: no third-party logos, icons, sounds, or artwork.

**References:**
- `docs/technical-documentation.md` §10 (Asset Inventory)
- `docs/design/design-system.md` §11 (Icons and graphics)
- `docs/design/preview.html` — the `<svg>` sprite block at the top of `<body>` and the **Icon sheet** section

**What to deliver:**

1. **Icon sprite** — 32 icons on a 16x16 grid, `shape-rendering="crispEdges"`, `currentColor` only, square corners (round shapes drawn as stepped octagons). Icons: `close`, `minimize`, `maximize`, `restore`, `menu`, `play`, `pause`, `stop`, `volume`, `mute`, `check`, `plus`, `minus`, `chevron-up`, `chevron-down`, `chevron-left`, `chevron-right`, `star`, `star-fill`, `pin`, `clock`, `folder`, `file`, `warning`, `info`, `error`, `success`, `search`, `gear`, `calendar`, `upload`, `grip`. The sprite will live as a JS string inside `rs-icon.js` (Issue #11), but the raw SVG symbols should be verified here.

2. **Sound effects** — click, success, error. Format: `.wav`, under 20 KB each. Recorded by us. Placed in `assets/audio/`.

3. **Audio clip** — about 20 seconds. Format: `.ogg`, `.mp3` or `.wav`. Recorded by us. Placed in `assets/audio/`.

4. **Video clip** — about 8 seconds, 320x240. Format: `.webm` or `.mp4`. Recorded by us (camera or screen recording). Placed in `assets/video/`.

5. **Sample JSON data** — for `rs-table` and `rs-terminal`. Placed in `assets/data/`. Must also have an inline `<script type="application/json">` copy for the `file://` fallback.

6. **Favicon** — an SVG favicon drawn by us.

**Visual reference**

Open `docs/design/preview.html` and scroll to the **Icon sheet** section. All 28+ icons are shown at 16px and 24px. Each icon is on a 16x16 grid with 2px strokes, `currentColor`, crisp edges, and square corners. Round shapes (clock, info, error, success, search, gear, pin) are drawn as stepped octagons.

![Icon sheet from preview.html showing all icons at 16px and 24px with their names](docs/design/preview.html#icons)

**Checklist**

- [ ] All 32 icons drawn on a 16x16 grid, `crispEdges`, `currentColor` only, square corners
- [ ] No third-party logos, no Microsoft or Nintendo artwork
- [ ] Sound effects are `.wav`, under 20 KB each, recorded by us
- [ ] Audio clip is about 20 s, recorded by us
- [ ] Video clip is about 8 s, 320x240, recorded by us
- [x] Sample JSON in `assets/data/` with both a file and an inline JSON variant
- [x] SVG favicon in the root
- [ ] All assets play/display correctly when `index.html` is opened from `file://`

---

## Batch 1 — Core: Buttons and Inputs

The five core form controls. These are the most visible components and set the visual standard for everything else.

**Milestone:** M1 Core (Tue 2026-12-08)

---

### Issue #3: `rs-button` — retro button with variants and SVG click ripple

**Labels:** `core`, `component`

**Covers:** SVG animated, SVG interactivity

**Description**

Implement the `rs-button` custom element: a retro-styled button with three variants (`default`, `primary`, `danger`) and an SVG click ripple animation. The inner element is a real `<button>` so keyboard, form submit, and focus work natively.

**References:**
- `docs/technical-documentation.md` §7.1.1 (`rs-button`)
- `docs/design/design-system.md` §9 (Frames and states) — state matrix: default (frame-raised), hover (no change for default; underline label for primary/danger), pressed (frame-pressed), focus-visible (dotted line inside), disabled (frame-flat, grey embossed text)
- `docs/design/design-system.md` §5 (Shadow and shape) — controls get the bevel only, no shadow
- `AGENTS.md` §4 (Component rules), §6 (Known pitfalls)

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `variant` | `default` \| `primary` \| `danger` | `default` | Visual variant |
| `disabled` | boolean | `false` | Disables the button |
| `type` | `button` \| `submit` \| `reset` | `button` | Form button type |
| `href` | string | — | Optional; renders as a link-styled button |

**Events:**

| Event | Detail |
|-------|--------|
| `click` | Native click, not re-dispatched |

**Behaviour details:**
- Inner element is a real `<button>` so keyboard, form submit and focus work natively.
- Content comes from the element's own children (slot-like: children are moved into the inner button once).
- Click ripple: an SVG `<circle>` created with `createElementNS` at the pointer position, animated with CSS (`r` and `opacity`), removed on `animationend`. No ripple under `prefers-reduced-motion: reduce`.
- Pressed look uses `--rs-frame-pressed` while `:active` or Space/Enter is held.
- Primary and danger variants underline their label on hover (design-system.md §9, §15 decision #4).
- Disabled: `--rs-frame-flat`, `--rs-fg-disabled` colour, `--rs-text-shadow-disabled` embossed text, no hover or press.

**Visual reference**

Open `docs/design/preview.html` → **Button and icon button** section. Shows all three variants (Default, Primary, Danger) in all five states (default, hover, pressed, focus-visible, disabled). Also shows buttons with icons.

![Button states from preview.html: default, hover, pressed, focus-visible, disabled for all three variants](docs/design/preview.html#buttons)

**Files to create/change:**
- `components/rs-button.js` (new)
- `index.html` (add to the demo page, Buttons and inputs section)

**Checklist**

- [x] File is `components/rs-button.js`, IIFE, header comment, double-define guard
- [ ] Three variants render correctly: `default`, `primary`, `danger`
- [x] Click ripple: SVG circle at pointer position, animates `r` and `opacity`, removed on `animationend`
- [x] No ripple under `prefers-reduced-motion: reduce`
- [x] Pressed state uses `--rs-frame-pressed`
- [x] Primary and danger underline label on hover; default button does not change on hover
- [x] Disabled: flat frame, grey embossed text, no interaction
- [ ] Real `<button>` inside; keyboard Enter/Space activates; focus-visible shows dotted ring
- [x] `type` attribute forwarded to the inner button
- [x] No hex colours in the file; tokens only
- [ ] Works from `file://` and HTTPS
- [ ] Console clean in all states
- [x] Added to demo page with live example, attribute table, and copyable code
- [ ] Owner can explain every line

---

### Issue #4: `rs-icon-button` — morphing SVG icon button (SMIL, CSS, JS)

**Labels:** `core`, `component`

**Covers:** SVG basics, SVG animated (SMIL, CSS, JS), inline SVG, `createElementNS`

**Description**

Implement the `rs-icon-button` custom element: a button whose inline SVG icon morphs on click between two shapes. This is a key component because it demonstrates all three SVG animation methods required by the course: SMIL (`<animate>`), CSS transitions, and JS `requestAnimationFrame`.

**References:**
- `docs/technical-documentation.md` §7.1.2 (`rs-icon-button`)
- `docs/design/design-system.md` §11 (Icons and graphics) — 16x16 grid, `crispEdges`, `currentColor`
- `docs/design/design-system.md` §9 (Frames and states) — same button states as `rs-button`
- `AGENTS.md` §6 (Known pitfalls) — SVG creation requires `createElementNS`

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `morph` | `menu-close` \| `play-pause` \| `plus-minus` | (required) | Which icon pair to morph between |
| `active` | boolean | `false` | Current toggled state |
| `label` | string | (required) | Accessible name (`aria-label`) |
| `size` | `16` \| `24` \| `32` | `24` | Icon size in px |
| `disabled` | boolean | `false` | Disables the button |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-toggle` | `{ active: boolean }` |

**Behaviour details:**
- The icon is built from JS with `createElementNS` (path or line elements), not from the sprite.
- Each `morph` value uses a different animation method:
  - `menu-close`: SMIL `<animate>` on `d`/`points`
  - `play-pause`: CSS transition on `transform`
  - `plus-minus`: JS `requestAnimationFrame` interpolating a path attribute
- `aria-pressed` mirrors `active`. Space and Enter toggle.
- Under reduced motion, the end state is set immediately (no animation).

**Visual reference**

Open `docs/design/preview.html` → **Button and icon button** section. Shows icon button in all five states at 16px and 24px sizes, plus the morph end-states (menu→close, play→pause, plus→minus) with `aria-pressed` indicators.

![Icon button states and morph end-states from preview.html](docs/design/preview.html#buttons)

**Files to create/change:**
- `components/rs-icon-button.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-icon-button.js`, IIFE, header, guard
- [x] Icon built with `createElementNS`, not from the sprite
- [x] `menu-close` morph uses SMIL `<animate>`
- [x] `play-pause` morph uses CSS transition on `transform`
- [x] `plus-minus` morph uses JS `requestAnimationFrame`
- [x] `aria-pressed` reflects `active` attribute
- [x] `rs-toggle` event fires with `{ active: boolean }`
- [ ] Space and Enter toggle the state
- [x] Reduced motion: end state shown immediately, no animation
- [ ] All five button states render correctly (default, hover, pressed, focus, disabled)
- [x] Sizes 16, 24, 32 work
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #5: `rs-switch` — on/off toggle with animated SVG knob and localStorage

**Labels:** `core`, `component`

**Covers:** SVG animated, localStorage

**Description**

Implement the `rs-switch` custom element: an on/off toggle switch with an animated SVG knob that slides between ON and OFF positions. The switch can optionally remember its state in `localStorage`.

**References:**
- `docs/technical-documentation.md` §7.1.3 (`rs-switch`), §5.6 (Storage keys: `rs:switch:<id>`)
- `docs/design/design-system.md` §9 (Frames and states) — the switch track is inset-framed; the knob is raised-framed; ON state fills the track with accent colour
- `AGENTS.md` §6 (Known pitfalls) — localStorage can throw, wrap in try/catch

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `label` | string | — | Visible text label |
| `checked` | boolean | `false` | Toggle state |
| `disabled` | boolean | `false` | Disables the switch |
| `name` | string | — | Form field name |
| `remember` | boolean | `false` | With an `id`, saves state to localStorage |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-change` | `{ checked: boolean }` |

**Storage:** localStorage key `rs:switch:<id>` = `"1"` or `"0"`

**Behaviour details:**
- Renders `role="switch"` with `aria-checked`. Space toggles, Enter does not (switch convention).
- Knob is an SVG `<rect>` moved with CSS `transform` using `--rs-duration-fast` and `--rs-ease`.
- ON state: track fills with `--rs-accent`, knob shows a check icon, text reads "ON".
- OFF state: track shows `--rs-surface-alt`, knob has no icon, text reads "OFF".
- If `remember` is set without an `id`, log one `console.warn` and do not save.
- Participates in forms through a hidden `<input type="checkbox">`.
- All `localStorage` access wrapped in `try/catch`.

**Visual reference**

Open `docs/design/preview.html` → **Switch, input and slider** section. Shows the switch in six states: off, on, hover, focus-visible, disabled off, disabled on. The ON state has the accent colour fill, check icon in the knob, and "ON" text. The OFF state has the white track and "OFF" text.

![Switch states from preview.html: off, on, hover, focus, disabled off, disabled on](docs/design/preview.html#inputs)

**Files to create/change:**
- `components/rs-switch.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-switch.js`, IIFE, header, guard
- [x] `role="switch"` with `aria-checked`; Space toggles, Enter does not
- [ ] Knob is SVG `<rect>`, animated with CSS transform and duration/ease tokens
- [ ] ON: accent fill, check icon, "ON" text. OFF: white track, "OFF" text
- [x] `rs-change` event fires with `{ checked: boolean }`
- [x] `remember` + `id` saves to `rs:switch:<id>` in localStorage (try/catch)
- [x] `remember` without `id` logs one `console.warn`, does not save
- [x] Hidden `<input type="checkbox">` for form participation
- [x] Disabled state: flat frame, grey embossed text, no hover/press
- [x] Hover state: knob background changes to `--rs-surface-hover`
- [x] Focus-visible: dotted ring on the track
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #6: `rs-input` — text input with label, hint and validation

**Labels:** `core`, `component`

**Covers:** New form elements, forms best practices

**Description**

Implement the `rs-input` custom element: a styled text input with a visible label, optional hint text, and inline validation messages. This demonstrates HTML5 form best practices including the Constraint Validation API, `aria-describedby`, and proper `<label for>` association.

**References:**
- `docs/technical-documentation.md` §7.1.6 (`rs-input`)
- `docs/design/design-system.md` §9 (Frames and states) — field state: inset frame, `surface-alt` background; invalid state: `danger` outline + icon + text message
- `AGENTS.md` §6 (Known pitfalls)

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `label` | string | (required) | Visible label text |
| `type` | `text` \| `email` \| `url` \| `tel` \| `search` \| `password` \| `number` | `text` | Input type |
| `name` | string | — | Form name |
| `value` | string | — | Input value |
| `placeholder` | string | — | Placeholder text |
| `required` | boolean | `false` | Required field |
| `pattern` | string | — | Validation regex |
| `minlength` / `maxlength` | number | — | Length constraints |
| `hint` | string | — | Helper text below the input |
| `autocomplete` | string | — | Native autocomplete values |
| `disabled` | boolean | `false` | Disables the input |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-input` | `{ value }` on every keystroke |
| `rs-change` | `{ value, valid }` on commit (blur) |

**Behaviour details:**
- Uses a real `<label for>` and `<input>`; message element linked with `aria-describedby`.
- Validation uses the Constraint Validation API (`input.validity`, `setCustomValidity`).
- Validation message shown after blur or submit, not while typing the first time; clears as soon as valid.
- Invalid state sets `aria-invalid="true"`, `--rs-danger` outline, and a text message with an error icon (never colour alone).
- `inputmode` is set to match `type` for mobile keyboards.

**Visual reference**

Open `docs/design/preview.html` → **Switch, input and slider** section → **Input** card. Shows the input in five states: default with hint, hover, focus-visible (with typed value), disabled, and invalid (with danger outline, error icon, and error text message).

![Input states from preview.html: default with hint, hover, focus, disabled, invalid with error message](docs/design/preview.html#inputs)

**Files to create/change:**
- `components/rs-input.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-input.js`, IIFE, header, guard
- [x] Real `<label for>` and `<input>` elements; `aria-describedby` links the message
- [x] Validation uses Constraint Validation API; message shown after blur, not while first typing
- [x] Invalid: `aria-invalid="true"`, danger outline, error icon, text message (never colour alone)
- [x] `rs-input` event fires on every keystroke; `rs-change` fires on commit with `{ value, valid }`
- [x] `inputmode` matches `type`
- [x] Hint text shown below input in muted colour
- [x] Placeholder shown in muted colour
- [ ] All states render: default, hover, focus-visible, disabled, invalid
- [x] Field uses `--rs-frame-inset` and `--rs-surface-alt`
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #7: `rs-slider` — range input with live value readout

**Labels:** `core`, `component`

**Covers:** New form elements (`range`, `output`)

**Description**

Implement the `rs-slider` custom element: a styled range input with a live value readout, optional unit suffix, and tick marks. This demonstrates the HTML5 `<input type="range">`, `<output>`, and `<datalist>` elements.

**References:**
- `docs/technical-documentation.md` §7.1.8 (`rs-slider`)
- `docs/design/design-system.md` §9 (Frames and states) — the track is inset-framed; the thumb is raised-framed; pressed thumb uses pressed-frame; disabled uses flat frame
- `AGENTS.md` §6 (Known pitfalls)

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `label` | string | (required) | Visible label |
| `min` / `max` / `step` / `value` | number | 0 / 100 / 1 / 50 | Range parameters |
| `unit` | string | — | Text appended to the readout |
| `disabled` | boolean | `false` | Disables the slider |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-input` | `{ value }` while dragging |
| `rs-change` | `{ value }` on release |

**Behaviour details:**
- Native `<input type="range">` styled with vendor pseudo-elements (`::-webkit-slider-thumb`, `::-moz-range-thumb`) using frame tokens.
- Readout is an `<output for="…">` element that updates live.
- Tick marks via `<datalist>` when `step` is larger than 1.
- Keyboard: arrows, Home, End, PageUp, PageDown work natively.
- The track fill (the portion left of the thumb) uses `--rs-accent`.

**Visual reference**

Open `docs/design/preview.html` → **Switch, input and slider** section → **Slider** card. Shows the slider in five states: default (value 40), hover, pressed/dragging (value 70), focus-visible, disabled. Each shows the track, thumb, fill, readout, and tick marks.

![Slider states from preview.html: default, hover, pressed, focus, disabled](docs/design/preview.html#inputs)

**Files to create/change:**
- `components/rs-slider.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-slider.js`, IIFE, header, guard
- [x] Native `<input type="range">` styled with vendor pseudo-elements and frame tokens
- [x] `<output for="…">` readout updates live with optional `unit` suffix
- [ ] `<datalist>` tick marks appear when `step > 1`
- [x] Track fill uses `--rs-accent`; thumb uses `--rs-frame-raised`
- [x] Pressed state: thumb uses `--rs-frame-pressed`
- [x] `rs-input` fires while dragging; `rs-change` fires on release
- [ ] Keyboard: arrows, Home, End, PageUp, PageDown all work
- [x] Disabled: flat frame, grey fill, grey embossed text
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

## Batch 2 — Core: Layout and System

The core layout components and system utilities. These define the desktop environment feel.

**Milestone:** M1 Core (Tue 2026-12-08)

---

### Issue #8: `rs-window` — draggable, resizable window with minimize, maximize and close

**Labels:** `core`, `component`

**Covers:** Drag&Drop, JS+HTML5+CSS3

**Description**

Implement the `rs-window` custom element: a draggable window with a title bar, minimize and close buttons, and content area. This is the centrepiece of the win98 desktop look. It uses Pointer Events for dragging (not HTML5 `draggable`) so touch works.

**References:**
- `docs/technical-documentation.md` §7.2.1 (`rs-window`), §5.7 (Cross-component events: `rs-window-focus`, `rs-window-minimize`, `rs-window-close`, `rs-window-move`)
- `docs/design/design-system.md` §5 (Shadow and shape) — `--rs-frame-window` includes the hard 2px shadow; §9 (Frames and states) — active vs inactive title bars
- `AGENTS.md` §6 (Known pitfalls) — Pointer Events need `setPointerCapture`; DnD needs keyboard alternative

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `title` | string | (required) | Window title |
| `x` / `y` | number | — | Initial position in px |
| `width` / `height` | number | — | Size in px |
| `closable` / `minimizable` / `maximizable` | boolean | `true` | Show close/minimize/maximize buttons (`"false"` hides them) |
| `resizable` | boolean | `true` | Show the resize grip (`"false"` turns resizing off) |
| `open` | boolean | `true` | Visibility state (`"false"` closes) |
| `minimized` | boolean | absent | Collapsed to the title bar |
| `maximized` | boolean | absent | Fills the viewport |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-window-focus` | `{ id }` |
| `rs-window-minimize` | `{ id, minimized }` |
| `rs-window-close` | `{ id }`, cancelable |
| `rs-window-move` | `{ id, x, y }` on drop |
| `rs-window-maximize` | `{ id, maximized }` |
| `rs-window-resize` | `{ id, width, height }` on release |

**Behaviour details:**
- Drag uses Pointer Events (`pointerdown`, `pointermove`, `pointerup`, `setPointerCapture`) on the title bar.
- Minimize collapses to the title bar; maximize fills the viewport; double-click on the title bar restores or toggles maximize.
- Resize grip in the bottom-right corner (Pointer Events); Shift+arrow keys resize by 8px.
- Keyboard move: with the title bar focused, arrow keys move by 8px.
- Clicking a window raises it: `z-index = var(--rs-z-window) + n`, n increments per focus.
- Position is clamped so the title bar can never leave the viewport.
- Active window: title bar uses `--rs-title-bg` gradient, raised buttons.
- Inactive window: title bar uses `--rs-title-bg-inactive`, flat buttons, "(inactive)" appended to title.
- Needs an `id` so `rs-taskbar` can list it.
- `rs-window-close` is cancelable with `preventDefault()`.

**Visual reference**

Open `docs/design/preview.html` → **Window and navbar area** section. Shows an active window (teal gradient title bar, raised min/close buttons, content with Cancel/OK buttons, 2px shadow) and an inactive window (grey gradient title bar, flat buttons, "(inactive)" label).

![Active and inactive window from preview.html](docs/design/preview.html#layout)

**Files to create/change:**
- `components/rs-window.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-window.js`, IIFE, header, guard
- [x] Drag uses Pointer Events with `setPointerCapture`, not HTML5 `draggable`
- [x] Keyboard: arrow keys move by 8px when title bar is focused
- [x] Clicking raises the window (z-index increments)
- [x] Position clamped so title bar never leaves viewport
- [x] Active: teal gradient title, raised buttons. Inactive: grey gradient, flat buttons, "(inactive)"
- [x] Minimize collapses to the title bar; maximize fills the viewport and restores the previous size; resize grip and Shift+arrows resize
- [x] `rs-window-focus`, `rs-window-minimize`, `rs-window-maximize`, `rs-window-resize`, `rs-window-close` (cancelable), `rs-window-move` events fire
- [x] `--rs-frame-window` (includes 2px shadow) used for the outer frame
- [x] Window buttons and resize grip draw their own inline SVG glyphs (only `rs-icon` owns the sprite, tech doc §3)
- [x] `disconnectedCallback` removes all listeners
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

**Size note:** `rs-window.js` is allowed to exceed 400 lines (tech doc §5.1): drag, resize, minimize, maximize and close states plus their CSS live in one file.

---

### Issue #9: `rs-router` — hash-based client-side routing with History API

**Labels:** `core`, `component`

**Covers:** History API

**Description**

Implement the `rs-router` custom element: a client-side router that uses hash-based paths (`#/about`) with `history.pushState` and `popstate`. Only the matching route section is visible.

**References:**
- `docs/technical-documentation.md` §7.2.2 (`rs-router`), §6.1 (Where things work: pushState with path change throws on `file://`)
- `docs/technical-documentation.md` §5.7 (Cross-component events: `rs-route-change` on `window`)
- `AGENTS.md` §6 (Known pitfalls) — Router: hash paths only, never push a path like `/about`

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `default` | string | `/` | Route to show when hash is empty |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-route-change` | `{ path, params }`, fired on `window` |

**Behaviour details:**
- Routes are `<section data-route="/about">` children. Only the matching one is visible (`hidden` attribute on the rest).
- Hash paths: URLs look like `index.html#/about`, changed with `history.pushState(null, '', '#/about')`.
- Links with `data-link` or inside `rs-navbar` are intercepted on click (`preventDefault` + `pushState`).
- Unknown path shows `[data-route="*"]` if present.
- On route change: focus moves to the route's heading and `document.title` is updated from `data-title`.
- Reads `location.hash` on initial load.

**Visual reference**

The router has no visible UI of its own; it manages visibility of child sections. The **Window and navbar area** section of `docs/design/preview.html` shows the navbar that works with the router (current page gets `aria-current="page"` and a pressed look with `>` prefix).

![Navbar showing current page indicator from preview.html](docs/design/preview.html#layout)

**Files to create/change:**
- `components/rs-router.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-router.js`, IIFE, header, guard
- [x] Hash-based paths only (`#/about`); never pushes a file path
- [x] `history.pushState` on navigation, `popstate` listener for back/forward
- [x] Only the matching `<section data-route>` is visible; rest have `hidden`
- [x] `rs-route-change` event fires on `window` with `{ path, params }`
- [x] Links with `data-link` are intercepted
- [x] Unknown path shows `[data-route="*"]`
- [x] Focus moves to route heading on change; `document.title` updated from `data-title`
- [ ] Works from `file://` (hash paths do not throw)
- [x] `disconnectedCallback` removes popstate listener
- [ ] Console clean
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #10: `rs-theme-switch` — theme selector with localStorage persistence

**Labels:** `core`, `component`

**Covers:** localStorage, CSS3+JS

**Description**

Implement the `rs-theme-switch` custom element: a theme selector that sets `data-theme` on the target element and saves the choice to `localStorage`. Only `win98` ships, so by default it lists one entry and changes nothing visible. It exists so a custom theme can be added later with one attribute.

**References:**
- `docs/technical-documentation.md` §7.6.1 (`rs-theme-switch`), §5.6 (Storage: `rs:theme`), §5.7 (Cross-component events: `rs-theme-change` on `document`)
- `docs/design/design-system.md` §15 (Decisions: theme switch is an empty placeholder)

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `themes` | string | `win98` | Comma-separated list of theme names |
| `target` | string | `html` | CSS selector of the element that gets `data-theme` |
| `variant` | `select` \| `buttons` | `select` | UI style |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-theme-change` | `{ theme }`, dispatched on `document` |

**Storage:** localStorage `rs:theme` = theme name

**Behaviour details:**
- Sets `data-theme` on the target; saves to `localStorage` key `rs:theme`; reads it on load.
- If nothing is saved, or the saved name is not in `themes`, uses the first entry.
- Supports `?theme=name` in the URL for demos (query beats storage); invalid name ignored with one `console.warn`.
- `prefers-color-scheme` is ignored while only one theme exists.

**Visual reference**

The theme switch is a standard select or button group styled with the win98 frame tokens. Since only one theme ships, it appears as a single-option select or a single pressed button. See `docs/design/preview.html` for the button and input styling it should follow.

**Files to create/change:**
- `components/rs-theme-switch.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-theme-switch.js`, IIFE, header, guard
- [x] Sets `data-theme` on the target element
- [x] Saves to and reads from `localStorage` key `rs:theme` (try/catch)
- [x] Falls back to first theme if saved name is not in list
- [x] Supports `?theme=name` URL parameter (query beats storage)
- [x] `rs-theme-change` event fires on `document` with `{ theme }`
- [x] Both `select` and `buttons` styles work
- [ ] With only "win98" in themes, the control is functional but changes nothing visible
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #11: `rs-icon` — SVG sprite icon referenced by name

**Labels:** `core`, `component`

**Covers:** `<use>`/`<symbol>`, advanced SVG

**Description**

Implement the `rs-icon` custom element: an icon component that renders an SVG icon from an inline sprite, referenced by name. The sprite is a JS string injected once as a hidden `<svg><symbol>` block at the start of `<body>`.

**References:**
- `docs/technical-documentation.md` §7.6.2 (`rs-icon`)
- `docs/design/design-system.md` §11 (Icons and graphics) — 16x16 grid, `crispEdges`, `currentColor`, square corners, 32 icon names
- `AGENTS.md` §6 (Known pitfalls) — `<use>` href="#id" only refers to an id in the same document; external `sprite.svg#id` fails on `file://`

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `name` | string | (required) | One of the 32 sprite names |
| `size` | `16` \| `24` \| `32` | `16` | Display size in px |
| `label` | string | — | If set: `role="img"` + `aria-label`; otherwise `aria-hidden="true"` |

**Behaviour details:**
- The sprite is a JS string inside `rs-icon.js` injected once as a hidden `<svg><symbol id="rs-i-…">` block at the start of `<body>`.
- Each icon renders `<svg><use href="#rs-i-name"/></svg>`.
- Every icon on a 16x16 `viewBox`, `shape-rendering="crispEdges"`, `currentColor` only.
- Unknown name renders a visible placeholder square and logs one `console.warn`.

**Visual reference**

Open `docs/design/preview.html` → **Icon sheet** section. All icons shown at 16px and 24px with their names. Icons use `crispEdges`, `currentColor`, and square corners (round shapes are stepped octagons).

![Icon sheet from preview.html](docs/design/preview.html#icons)

**Files to create/change:**
- `components/rs-icon.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-icon.js`, IIFE, header, guard
- [x] Sprite injected once as hidden `<svg>` block at `<body>` start
- [x] All 32 icons included in the sprite string
- [x] `<use href="#rs-i-name">` renders the icon
- [x] Sizes 16, 24, 32 work
- [x] With `label`: `role="img"` + `aria-label`. Without: `aria-hidden="true"`
- [x] Unknown name: visible placeholder square + one `console.warn`
- [x] `crispEdges`, `currentColor` only, no hex in the sprite
- [ ] Works from `file://` (no external sprite reference)
- [ ] Console clean
- [x] Added to demo page
- [ ] Owner can explain every line

---

## Batch 3 — Core: Data and Graphics

Gauges, charts, and live data. These cover Canvas, Web Workers, and Server-Sent Events.

**Milestone:** M1 Core (Tue 2026-12-08)

---

### Issue #12: `rs-gauge` — dial with animated needle and data-driven zones

**Labels:** `core`, `component`

**Covers:** SVG animated, data-driven SVG, SVG transforms, inline SVG

**Description**

Implement the `rs-gauge` custom element: a semicircular dial with tick marks, coloured zones, an animated needle, and a numeric readout. Zones are generated from data with `createElementNS` and differ by colour and by dash pattern (solid, dashed, dotted) so they read without colour.

**References:**
- `docs/technical-documentation.md` §7.4.1 (`rs-gauge`)
- `docs/design/design-system.md` §3.1 (Colour: status tokens for zones), §10 (Motion: duration-slow, ease)
- `docs/design/preview.html` — **Progress ring and gauge** section

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `value` | number | — | Current value |
| `min` / `max` | number | 0 / 100 | Range |
| `unit` | string | — | Unit text |
| `label` | string | — | Accessible name |
| `zones` | string | — | JSON `[{"to":60,"color":"success"}, …]` using status token names |

**Behaviour details:**
- Tick marks and zones generated with `createElementNS`. Zones use status colours from tokens and differ by dash pattern: success = solid, warning = dashed (`6 3`), danger = dotted (`2 3`).
- Needle is a `<line>` or `<g>` rotated with CSS `transform`, transition using `--rs-duration-slow` and `--rs-ease`.
- Hub is a square (not round).
- LOW and HIGH labels at the dial ends so zones read without colour.
- `role="meter"` with `aria-valuenow/min/max` and a text readout.
- Reads colours from tokens with `getComputedStyle`; redraws on `rs-theme-change`.

**Visual reference**

Open `docs/design/preview.html` → **Progress ring and gauge** section → **Gauge** card. Shows three gauges at different values (25 LOW zone, 72 MID zone, 93 HIGH zone) with zones in green (solid), amber (dashed), and red (dotted), tick marks, LOW/HIGH labels, animated needles, and numeric readouts.

![Three gauges from preview.html showing LOW, MID, and HIGH zones](docs/design/preview.html#gauges)

**Files to create/change:**
- `components/rs-gauge.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-gauge.js`, IIFE, header, guard
- [x] Tick marks and zones built with `createElementNS`
- [x] Zones differ by colour AND dash pattern (solid, dashed, dotted)
- [x] LOW and HIGH labels at dial ends
- [x] Needle animated with CSS transform, duration-slow, ease tokens
- [x] Hub is a square, not a circle
- [x] `role="meter"` with `aria-valuenow/min/max`; text readout
- [ ] Reads colours from tokens; redraws on `rs-theme-change`
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #13: `rs-progress-ring` — circular progress with pixel segments

**Labels:** `core`, `component`

**Covers:** SVG basics, advanced SVG (clip paths, masks), `progress`/`meter`

**Description**

Implement the `rs-progress-ring` custom element: a circular progress indicator with 20 square segments. Filled segments are solid `--rs-accent`; empty ones are outlines only (`--rs-line`), so the value reads without colour. Flat fills only — no gradient, no blur, no shadow on the ring.

**References:**
- `docs/technical-documentation.md` §7.3.3 (`rs-progress-ring`)
- `docs/design/design-system.md` §14 (Phase 2 rules: flat, no gradient on the ring) and §5 (Shadow: controls get bevel only)
- `docs/design/preview.html` — **Progress ring and gauge** section

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `value` | number | 0 | Current value |
| `max` | number | 100 | Maximum |
| `size` | number | 96 | Size in px |
| `label` | string | — | Accessible name |
| `show-value` | boolean | `false` | Show percentage text in centre |

**Behaviour details:**
- 20 square segments drawn with `createElementNS` around the ring. Each segment is a `<rect>` rotated by 18 degrees.
- Filled segments: solid `--rs-accent` fill and stroke. Empty segments: no fill, `--rs-line` stroke only.
- Centre text shows the percentage when `show-value` is set.
- `role="progressbar"` with `aria-valuenow/min/max`.
- Value changes animate with a CSS transition on `stroke-dashoffset` (or by toggling segment classes).

**Visual reference**

Open `docs/design/preview.html` → **Progress ring and gauge** section → **Progress ring** card. Shows three rings at 0%, 40%, and 100%. Each has 20 square segments; filled segments are solid red (accent), empty ones are grey outlines. The 40% ring shows a numeric readout in the centre.

![Three progress rings from preview.html at 0%, 40%, and 100%](docs/design/preview.html#gauges)

**Files to create/change:**
- `components/rs-progress-ring.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-progress-ring.js`, IIFE, header, guard
- [x] 20 square segments built with `createElementNS`
- [x] Filled: solid `--rs-accent`. Empty: outline only `--rs-line`
- [x] No gradient, no blur, no shadow on the ring (flat fills only)
- [x] Centre text shows percentage when `show-value` is set
- [x] `role="progressbar"` with `aria-valuenow/min/max`
- [ ] Value changes animate smoothly
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #14: `rs-chart-canvas` — live line chart on a canvas

**Labels:** `core`, `component`

**Covers:** Canvas

**Description**

Implement the `rs-chart-canvas` custom element: a live-updating line chart drawn on an HTML5 `<canvas>`. Demonstrates Canvas 2D drawing commands, `devicePixelRatio` handling, `ResizeObserver`, and `requestAnimationFrame`.

**References:**
- `docs/technical-documentation.md` §7.4.3 (`rs-chart-canvas`), §6.1 (Canvas: scale for devicePixelRatio)
- `docs/design/design-system.md` §11 (Icons and graphics: canvas charts take colours from tokens at draw time)
- `AGENTS.md` §6 (Known pitfalls) — Canvas: scale for devicePixelRatio; redraw on resize and rs-theme-change
- `docs/design/preview.html` — **Charts** section (live line chart and worker chart cards)

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `max-points` | number | 60 | Points visible |
| `interval` | number | 500 | Milliseconds between samples |
| `src` | string | `random` | Data source; 'random' generates samples, or call `.push(value)` |
| `title` | string | — | Accessible name |

**Behaviour details:**
- Drawing commands: `beginPath`, `moveTo`, `lineTo`, `stroke`, `fillRect`, `fillText`, `clearRect`.
- `requestAnimationFrame` redraw only when new data arrived.
- Handles `devicePixelRatio` and resize (`ResizeObserver`).
- Colours read from tokens with `getComputedStyle` at draw time; redraws on `rs-theme-change`.
- `role="img"` and an `aria-label` with the latest value.
- Pauses when hidden (`IntersectionObserver` or `document.hidden`).
- Three series with different dash patterns and marker shapes (square, diamond, triangle) so series differ without colour.

**Visual reference**

Open `docs/design/preview.html` → **Charts** section. Shows a live line chart with three series using different line patterns (solid, dashed, dotted) and different marker shapes (square, diamond, triangle), grid lines, axis labels, and a legend.

![Live line chart from preview.html with three series](docs/design/preview.html#charts)

**Files to create/change:**
- `components/rs-chart-canvas.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-chart-canvas.js`, IIFE, header, guard
- [x] Canvas drawing uses `beginPath`, `moveTo`, `lineTo`, `stroke`, `fillRect`, `fillText`, `clearRect`
- [x] Handles `devicePixelRatio`; redraws on resize via `ResizeObserver`
- [x] Colours from tokens; redraws on `rs-theme-change`
- [x] Series differ by line dash pattern AND marker shape (not colour alone)
- [x] `requestAnimationFrame` loop; pauses when hidden
- [x] `role="img"` with `aria-label` showing latest value
- [x] `disconnectedCallback` cancels rAF, removes observers
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #15: `rs-chart-worker` — chart with Web Worker aggregation

**Labels:** `core`, `component`

**Covers:** Web workers, Canvas

**Description**

Implement the `rs-chart-worker` custom element: a chart that generates a large dataset, aggregates it in a Web Worker (min/avg/max per bucket), and draws the result on canvas. Demonstrates that the UI stays responsive during heavy computation.

**References:**
- `docs/technical-documentation.md` §7.4.4 (`rs-chart-worker`), §6.2 (Web workers: inline Blob)
- `AGENTS.md` §6 (Known pitfalls) — Worker: inline Blob URL, revoke on disconnect

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `points` | number | 200000 | Dataset size |
| `buckets` | number | 60 | Number of aggregation buckets |
| `title` | string | — | Accessible name |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-chart-ready` | `{ ms }` time the worker took |

**Behaviour details:**
- Worker created from inline `Blob` + `URL.createObjectURL` (works from `file://` and GitHub Pages).
- Main thread sends `{points, buckets}`; worker generates data, aggregates min/avg/max per bucket, posts results; main draws on canvas.
- Shows a spinner/loading text while the worker runs; a visible counter or animation keeps running to prove UI responsiveness.
- Terminates the worker and revokes the Blob URL on disconnect.
- If `Worker` is unavailable, computes on the main thread and shows a note.

**Visual reference**

Open `docs/design/preview.html` → **Charts** section → **Worker chart** card. Shows a canvas chart with min/avg/max bands drawn for each bucket, a "Computing…" status while running, and the worker time displayed after completion.

![Worker chart from preview.html showing aggregation result](docs/design/preview.html#charts)

**Files to create/change:**
- `components/rs-chart-worker.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-chart-worker.js`, IIFE, header, guard
- [x] Worker created from inline `Blob` + `URL.createObjectURL`
- [x] Worker generates data and aggregates min/avg/max per bucket
- [ ] Shows loading state while worker runs; UI stays responsive
- [x] `rs-chart-ready` fires with `{ ms }`
- [x] `disconnectedCallback` terminates worker and revokes Blob URL
- [x] Fallback: computes on main thread if `Worker` is unavailable, shows a note
- [x] Canvas drawing handles `devicePixelRatio` and redraws on theme change
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #16: `rs-live-feed` — live updates via Server-Sent Events

**Labels:** `core`, `component`

**Covers:** Server-sent events, timers

**Description**

Implement the `rs-live-feed` custom element: a list of live updates that arrive either from a real SSE stream or from a built-in simulated feed. Both paths share one handler so the code path is the same.

**References:**
- `docs/technical-documentation.md` §7.4.6 (`rs-live-feed`), §6.1 (EventSource), §6.2 (Notes per API: EventSource)
- `AGENTS.md` §6 (Known pitfalls) — EventSource: simulated fallback; `server/feed.js` sends CORS header

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `src` | string | — | URL of SSE stream; if absent, runs simulated feed |
| `max` | number | 20 | Items kept |
| `interval` | number | 2000 | Milliseconds for simulated feed |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-feed-item` | `{ data, source: 'sse'\|'simulated' }` |
| `rs-feed-status` | `{ state: 'open'\|'error'\|'closed' }` |

**Behaviour details:**
- With `src`: `new EventSource(src)`, `onmessage`, `onopen`, `onerror`.
- Without `src`: a `setInterval` produces the same event shape.
- Shows connection status text. Closes `EventSource` / clears timer on disconnect.
- List is `role="log"` with `aria-live="polite"`; newest item first; has a pause button.

**Visual reference**

The live feed renders as an inset-framed list showing timestamped entries with a status indicator and pause/resume controls.

**Files to create/change:**
- `components/rs-live-feed.js` (new)
- `server/feed.js` (optional Node SSE script)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-live-feed.js`, IIFE, header, guard
- [x] With `src`: uses `EventSource`; without: simulated feed with `setInterval`
- [x] Both paths share one `handleMessage` function
- [x] Shows connection status text (open, error, closed)
- [x] `role="log"` with `aria-live="polite"`; newest first
- [x] Pause button stops/resumes the feed
- [x] `rs-feed-item` and `rs-feed-status` events fire correctly
- [x] `disconnectedCallback` closes EventSource and clears timer
- [ ] `server/feed.js` sends `Access-Control-Allow-Origin: *`
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` (simulated) and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

## Batch 4 — Core: Feedback

The core feedback component.

**Milestone:** M1 Core (Tue 2026-12-08)

> Note: `rs-progress-ring` was moved to Batch 3. This batch is kept for the milestone structure.

---

## Batch 5 — Core: Interaction and Content

Drag-and-drop, editable text, media, and geolocation.

**Milestone:** M1 Core (Tue 2026-12-08)

---

### Issue #17: `rs-sortable` — drag-to-reorder list with HTML5 Drag and Drop

**Labels:** `core`, `component`

**Covers:** Drag&Drop, localStorage

**Description**

Implement the `rs-sortable` custom element: a list where items are dragged to reorder or move between columns using the HTML5 Drag and Drop API. This is the primary component demonstrating the HTML5 DnD course topic.

**References:**
- `docs/technical-documentation.md` §7.5.1 (`rs-sortable`), §5.6 (Storage: `rs:sortable:<id>`)
- `AGENTS.md` §6 (Known pitfalls) — DnD needs `preventDefault()` in `dragover` or `drop` never fires; always provide keyboard alternative

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `group` | string | — | Lists with the same group exchange items |
| `remember` | boolean | `false` | Save order to localStorage (needs `id`) |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-sort` | `{ item, from, to, fromList, toList }` |

**Storage:** localStorage `rs:sortable:<id>` = JSON `{ "listId": ["itemId", …] }`

**Behaviour details:**
- Uses HTML5 DnD API: `draggable="true"`, `dragstart`, `dragover` with `preventDefault`, `drop`, `dragend`.
- Keyboard alternative: focus an item, Space picks it up, arrows move it, Space drops, Esc cancels; announced in an `aria-live` region.
- Drop indicator line shows where the item will land.
- Saves order as an array of item `data-id` values.

**Visual reference**

The sortable list renders as a column of raised-frame items with grip icons. While dragging, a visual indicator shows the drop position.

**Files to create/change:**
- `components/rs-sortable.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-sortable.js`, IIFE, header, guard
- [x] Uses HTML5 DnD API: `draggable`, `dragstart`, `dragover` (preventDefault), `drop`, `dragend`
- [ ] Keyboard: Space pick up, arrows move, Space drop, Esc cancel; `aria-live` announcements
- [x] Drop indicator line visible during drag
- [x] `rs-sort` event fires with correct detail
- [x] `remember` + `id` saves order to `rs:sortable:<id>` (try/catch)
- [x] Items between lists with same `group` can be exchanged
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

**Size note:** `rs-sortable.js` is allowed to exceed 400 lines (tech doc §5.1): mouse drag, keyboard pick-up and move, cross-list groups, storage and their CSS live in one file.

---

### Issue #18: `rs-editable` — inline text editing with contenteditable

**Labels:** `core`, `component`

**Covers:** Editable elements

**Description**

Implement the `rs-editable` custom element: text that can be edited in place, with an edit-mode toggle button. Uses `contenteditable="plaintext-only"` with a fallback.

**References:**
- `docs/technical-documentation.md` §7.5.4 (`rs-editable`), §5.6 (Storage: `rs:editable:<id>`)
- `AGENTS.md` §6 (Known pitfalls) — `contenteditable`: `plaintext-only` not available everywhere; sanitise pasted text

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `value` | string | — | Text content |
| `multiline` | boolean | `false` | Allow line breaks |
| `mode` | `view` \| `edit` | `view` | Current mode |
| `remember` | boolean | `false` | Saves to localStorage `rs:editable:<id>` (needs `id`) |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-edit-start` | (no detail) |
| `rs-edit-commit` | `{ value }` |
| `rs-edit-cancel` | (no detail) |

**Storage:** localStorage `rs:editable:<id>`

**Behaviour details:**
- Uses `contenteditable="plaintext-only"` (fallback `true` with paste sanitised by `input` handler).
- Enter commits (single line), Esc cancels and restores old text, blur commits.
- Shows a visible edit-mode indicator (text label plus inverse look) and sets `aria-label`.

**Visual reference**

The editable component renders as normal text in view mode, with an "Edit" button. In edit mode, it shows an inset-framed editing area with "Editing" indicator and Save/Cancel controls.

**Files to create/change:**
- `components/rs-editable.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-editable.js`, IIFE, header, guard
- [x] `contenteditable="plaintext-only"` with fallback and paste sanitisation
- [x] Enter commits (single line), Esc cancels, blur commits
- [x] Visible edit-mode indicator and `aria-label`
- [x] `rs-edit-start`, `rs-edit-commit`, `rs-edit-cancel` events fire correctly
- [x] `remember` + `id` saves to `rs:editable:<id>` (try/catch)
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

### Issue #19: `rs-media-player` — retro audio and video player

**Labels:** `core`, `component`

**Covers:** Audio and video

**Description**

Implement the `rs-media-player` custom element: an audio and video player with custom retro controls. Wraps native `<audio>` or `<video>` and replaces native controls with styled ones.

**References:**
- `docs/technical-documentation.md` §7.5.5 (`rs-media-player`), §6.1 (Audio/video: autoplay is blocked)
- `AGENTS.md` §6 (Known pitfalls) — Audio/video: autoplay blocked; start only on user gesture

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `src` | string | — | Media URL |
| `type` | `audio` \| `video` | (guessed) | Media type |
| `poster` | string | — | Video poster image |
| `loop` / `muted` | boolean | `false` | Playback options |
| `picker` | boolean | `true` | Folder button to open a local audio or video file (`"false"` hides it) |
| `resizable` | boolean | `true` | Win98 resize grip (`"false"` hides it) |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-play` | (no detail) |
| `rs-pause` | (no detail) |
| `rs-ended` | (no detail) |

**Behaviour details:**
- Wraps native `<audio>` or `<video>` with `<source>` and `<track>`; hides native controls.
- Controls: play/pause button, seek slider (`input type=range` bound to `currentTime`), time readout, volume slider, mute button, fullscreen button (video, `requestFullscreen`).
- Listens to `timeupdate`, `loadedmetadata`, `ended`, `error`; shows error message if file cannot play.
- Keyboard: Space play/pause, arrows seek 5s, M mute. Never autoplays.
- Uses media files we recorded ourselves, in `assets/`.

**Visual reference**

The media player renders as a window-framed box with a video/audio area and a control bar below it containing play/pause, seek bar, time display, volume, and mute buttons styled with the win98 frame tokens.

**Files to create/change:**
- `components/rs-media-player.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-media-player.js`, IIFE, header, guard
- [x] Wraps native `<audio>` or `<video>`; hides native controls
- [x] Controls: play/pause, seek, time readout, volume, mute, fullscreen (video)
- [x] Keyboard: Space play/pause, arrows seek 5s, M mute
- [x] Never autoplays
- [x] `rs-play`, `rs-pause`, `rs-ended` events fire
- [x] Shows error message on playback failure
- [x] Uses our own media files from `assets/`
- [x] `disconnectedCallback` pauses media and removes listeners
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line
- [ ] Folder button opens a file picker (audio or video); the file plays locally via `URL.createObjectURL`, old URLs are revoked
- [ ] Resize grip: pointer drag and arrow keys; video scales to fit; `resizable="false"` hides it

**Size note:** `rs-media-player.js` is allowed to exceed 400 lines (tech doc §5.1): audio and video, custom controls, keyboard, fullscreen and error states plus their CSS live in one file.

---

### Issue #20: `rs-location-card` — geolocation card with animated SVG pin

**Labels:** `core`, `component`

**Covers:** Geolocation, SVG animated

**Description**

Implement the `rs-location-card` custom element: a card that shows the user's geographic coordinates with an animated SVG pin. Handles all error cases and provides a fallback message.

**References:**
- `docs/technical-documentation.md` §7.5.6 (`rs-location-card`), §6.1 (Geolocation: often blocked on `file://`)
- `AGENTS.md` §6 (Known pitfalls) — Geolocation: needs secure context; handle all three error codes and missing API

**Attributes:**

| Name | Type | Default | Description |
|------|------|---------|-------------|
| `auto` | boolean | `false` | Ask for position on load (default: waits for button press) |
| `high-accuracy` | boolean | `false` | Use high accuracy |
| `fallback` | string | — | Text shown when position is unavailable |

**Events:**

| Event | Detail |
|-------|--------|
| `rs-location` | `{ lat, lon, accuracy }` |
| `rs-location-error` | `{ code, message }` |

**Behaviour details:**
- Calls `navigator.geolocation.getCurrentPosition` only after a user action by default.
- Handles all three error codes (permission denied, position unavailable, timeout), and the case where `navigator.geolocation` is missing or the context is insecure.
- Pin is an animated SVG (bounces with CSS); shows coordinates rounded to 4 decimals and accuracy in metres.
- No map tiles, no third-party calls.
- On `file://`, browsers may refuse; fallback message says to use the hosted (HTTPS) version.

**Visual reference**

The location card renders as a card-framed box with a "Locate me" button, an animated bouncing SVG pin, coordinates display, and accuracy readout.

**Files to create/change:**
- `components/rs-location-card.js` (new)
- `index.html` (add to demo page)

**Checklist**

- [x] File is `components/rs-location-card.js`, IIFE, header, guard
- [x] Only asks for position after user action (unless `auto`)
- [x] Handles permission denied, position unavailable, timeout, missing API, insecure context
- [x] Animated SVG pin bounces with CSS; respects reduced motion
- [x] Shows coordinates (4 decimals) and accuracy in metres
- [x] No map tiles, no third-party API calls
- [x] `rs-location` and `rs-location-error` events fire correctly
- [x] Fallback message on `file://` or when geolocation is unavailable
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` (shows fallback) and HTTPS
- [x] Added to demo page
- [ ] Owner can explain every line

---

## Batch 6 — Phase 2: Forms

The remaining form controls: checkbox, radio, textarea, select, date picker, colour picker, and rating.

**Milestone:** M3 Remaining components (Tue 2027-01-12)

---

### Issue #21: `rs-checkbox` — checkbox with self-drawing checkmark

**Labels:** `phase-2`, `component`

**Covers:** SVG animated, advanced SVG

**Description**

Implement the `rs-checkbox` custom element: a checkbox with a 20px inset box whose checkmark draws itself using `stroke-dashoffset` animation (160 ms). Supports indeterminate (mixed) state shown as a dash. Invalid state shows a 2px danger outline plus a message.

**References:**
- `docs/technical-documentation.md` §7.1.4 (`rs-checkbox`)
- `docs/design/design-system.md` §14 (Phase 2: Checkbox visual rules)
- `docs/design/preview.html` — **Forms** section

**Visual reference**

Open `docs/design/preview.html` → **Forms** section → Checkbox card. Shows unchecked, checked (animated checkmark), indeterminate (dash), disabled, and invalid states.

![Checkbox states from preview.html](docs/design/preview.html#p2-forms)

**Checklist**

- [x] 20px inset box; checkmark SVG `<path>` animated with `stroke-dasharray`/`stroke-dashoffset` (160 ms)
- [x] Indeterminate: a dash. Uses `<clipPath>` for the box interior
- [x] Invalid: 2px danger outline + message text with error icon
- [x] Native `<input type="checkbox">` visually hidden for forms and keyboard
- [x] `rs-change` event fires with `{ checked }`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #22: `rs-radio` — radio button with animated dot

**Labels:** `phase-2`, `component`

**Covers:** SVG animated

**Description**

Implement the `rs-radio` custom element: a radio button with a 20px square box and an animated stepped-octagon dot that scales in (160 ms). Works in groups by `name` attribute.

**References:**
- `docs/technical-documentation.md` §7.1.5 (`rs-radio`)
- `docs/design/design-system.md` §14 (Phase 2: Radio dot is a stepped octagon)

**Visual reference**

Open `docs/design/preview.html` → **Forms** section → Radio card. Shows unselected, selected (animated dot), disabled states, and group behaviour.

![Radio states from preview.html](docs/design/preview.html#p2-forms)

**Checklist**

- [x] 20px square box; dot is a stepped octagon SVG that scales in (160 ms CSS transition)
- [ ] Groups by `name` attribute; arrow keys cycle within group
- [x] Native `<input type="radio">` kept for grouping
- [x] `rs-change` event fires with `{ value }`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #23: `rs-textarea` — multi-line input with live character counter

**Labels:** `phase-2`, `component`

**Covers:** New form elements

**Description**

Implement the `rs-textarea` custom element: a multi-line input with a live character counter. The counter is an `<output>` element showing `n / max`, turning danger with an error message when the limit is exceeded.

**References:**
- `docs/technical-documentation.md` §7.1.7 (`rs-textarea`)
- `docs/design/design-system.md` §14 (Phase 2: Textarea visual rules — field frame, 88px high, mono counter)

**Visual reference**

Open `docs/design/preview.html` → **Forms** section → Textarea card. Shows default, focus, over-limit (danger counter with error message), and disabled states.

![Textarea states from preview.html](docs/design/preview.html#p2-forms)

**Checklist**

- [x] Field frame (`--rs-frame-inset`), 88px default height set by `rows`
- [x] Counter is `<output>` with `aria-live="polite"`, throttled; shows `n / max` in mono font
- [x] Over limit: counter turns `--rs-danger`, error message with icon appears
- [x] Resize handle disabled
- [x] `rs-input` event fires with `{ value }`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #24: `rs-select` — dropdown with datalist autocomplete

**Labels:** `phase-2`, `component`

**Covers:** New form elements (`datalist`)

**Description**

Implement the `rs-select` custom element: a dropdown that uses `<input list>` + `<datalist>` for browser-provided filtering. The pop-up list shows matched items with typed letters underlined, the highlighted row has selection fill and `>` prefix.

**References:**
- `docs/technical-documentation.md` §7.1.9 (`rs-select`)
- `docs/design/design-system.md` §14 (Phase 2: Select visual rules — field with chevron, pop-up with flat frame + float shadow)

**Visual reference**

Open `docs/design/preview.html` → **Forms** section → Select card. Shows closed select with chevron, open with filtered matches, and strict validation error.

![Select states from preview.html](docs/design/preview.html#p2-forms)

**Checklist**

- [x] `<input list>` + `<datalist>` for filtering
- [x] Options from `options` attribute (comma list) or child `<option>` elements
- [x] `strict` mode: value not in list sets custom validity
- [x] `rs-change` event fires with `{ value, valid }`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #25: `rs-date-picker` — date input with weekday readout

**Labels:** `phase-2`, `component`

**Covers:** New form elements (`date`), `Date`

**Description**

Implement the `rs-date-picker` custom element: a native `<input type="date">` with a readout showing the weekday and "in N days" computed from `Date`.

**References:**
- `docs/technical-documentation.md` §7.1.10 (`rs-date-picker`)
- `docs/design/design-system.md` §14 (Phase 2: Date picker with calendar icon, pop-up month grid)
- `AGENTS.md` §6 (Known pitfalls) — `Date`: months are 0-based; never parse non-ISO date strings

**Visual reference**

Open `docs/design/preview.html` → **Forms** section → Date picker card. Shows field with calendar icon, selected date with weekday readout, and invalid/out-of-range states.

![Date picker from preview.html](docs/design/preview.html#p2-forms)

**Checklist**

- [x] Native `<input type="date">` with min/max support
- [x] Readout shows weekday name and "in N days" using `Date`
- [x] Invalid or out-of-range dates show inline message
- [x] `rs-change` event fires with `{ value, date }` where date is `Date` or `null`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #26: `rs-color-picker` — colour input with palette swatches

**Labels:** `phase-2`, `component`

**Covers:** New form elements (`color`)

**Description**

Implement the `rs-color-picker` custom element: a native `<input type="color">` with a row of clickable swatch buttons showing the palette colours. Default palette uses the theme's `--rs-series-*` token values.

**References:**
- `docs/technical-documentation.md` §7.1.11 (`rs-color-picker`)
- `docs/design/design-system.md` §14 (Phase 2: Colour picker with swatch and token name, 8 swatches, pressed frame + check)

**Visual reference**

Open `docs/design/preview.html` → **Forms** section → Colour picker card. Shows field with swatch preview, 8 token swatches, and selected swatch with pressed frame and check.

![Colour picker from preview.html](docs/design/preview.html#p2-forms)

**Checklist**

- [x] Native `<input type="color">` plus clickable swatch buttons
- [x] Default palette from `--rs-series-*` tokens
- [x] Swatches are buttons with `aria-label` of the hex value
- [x] Selected swatch: pressed frame and check icon
- [x] `rs-change` event fires with `{ value }`
- [x] No hex colours in component CSS; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #27: `rs-rating` — clickable stars with animation

**Labels:** `phase-2`, `component`

**Covers:** SVG interactivity, SVG animated

**Description**

Implement the `rs-rating` custom element: a row of 5 clickable SVG stars with hover preview and fill animation. A numeric readout `n / 5` is always shown so the value reads without colour.

**References:**
- `docs/technical-documentation.md` §7.1.12 (`rs-rating`)
- `docs/design/design-system.md` §14 (Phase 2: Rating — accent filled stars, number always shown, flat frame hover preview)

**Visual reference**

Open `docs/design/preview.html` → **Forms** section → Rating card. Shows empty, partially filled, and fully filled states, hover preview with flat frame, and readonly mode.

![Rating states from preview.html](docs/design/preview.html#p2-forms)

**Checklist**

- [x] 5 SVG `<polygon>` stars; filled stars use `--rs-accent`
- [x] Number `n / 5` always shown
- [x] Hover preview with flat frame on the star
- [x] `role="slider"` with arrow keys
- [x] Fill animation via CSS transition on `fill`/`transform`
- [x] `rs-change` event fires with `{ value }`
- [x] `readonly` attribute disables interaction
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

## Batch 7 — Phase 2: Layout and Navigation

Navigation bars, taskbar, tabs, accordion, modal, card, and tooltip.

**Milestone:** M3 Remaining components (Tue 2027-01-12)

---

### Issue #28: `rs-navbar` — top navigation menu with dropdown

**Labels:** `phase-2`, `component`

**Covers:** History API, semantic HTML

**Description**

Implement the `rs-navbar` custom element: a top navigation bar with links, a dropdown menu, and responsive collapse. The current page is marked with a pressed look and `>` prefix. Integrates with `rs-router` via the `rs-route-change` event.

**References:**
- `docs/technical-documentation.md` §7.2.3 (`rs-navbar`), §5.7 (Cross-component events)
- `docs/design/design-system.md` §14 (Phase 2: Navbar — raised frame, drop-down with float shadow, current = pressed + `>`)
- `docs/design/preview.html` — **Window and navbar area** section

**Visual reference**

Open `docs/design/preview.html` → **Window and navbar area** → Navbar card. Shows the navbar with current page (pressed, `>` prefix), hover state (underline), focus-visible state, and icon-only button.

![Navbar from preview.html with current page, hover, and focus states](docs/design/preview.html#layout)

**Checklist**

- [x] `<nav aria-label>` with `<ul>` of links
- [x] Current page: `aria-current="page"`, pressed frame, `>` prefix (from `rs-route-change`)
- [x] Drop-down: raised frame + float shadow
- [x] Collapses to menu button below 480px
- [x] `rs-navigate` event fires with `{ href }`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #29: `rs-taskbar` — bottom bar with window buttons and clock

**Labels:** `phase-2`, `component`

**Covers:** JS+HTML5+CSS3, timers

**Description**

Implement the `rs-taskbar` custom element: a bottom bar that lists open windows and shows a clock. Listens for `rs-window-*` events and keeps one button per window.

**References:**
- `docs/technical-documentation.md` §7.2.4 (`rs-taskbar`), §5.7 (Cross-component events: listens to rs-window-*)
- `docs/design/design-system.md` §14 (Phase 2: Taskbar — raised bar, Start button, clock in inset box, ellipsis for long labels)

**Visual reference**

The taskbar renders as a raised-frame bar at the bottom with a Start button, window buttons (active one pressed and bold), and a clock in an inset box showing `HH:MM`.

**Checklist**

- [x] Raised-frame bar with Start button, window buttons, and clock
- [x] Listens to `rs-window-focus`, `rs-window-minimize`, `rs-window-close` events
- [x] Active window button: pressed frame, bold text
- [x] Clock updates every second with `setInterval`; shows `HH:MM`
- [x] Clicking a button raises/restores its window
- [x] Long labels get ellipsis
- [x] `rs-taskbar-select` event fires with `{ id }`
- [x] `disconnectedCallback` clears clock interval
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #30: `rs-tabs` — tab bar with session storage

**Labels:** `phase-2`, `component`

**Covers:** sessionStorage, sessions

**Description**

Implement the `rs-tabs` custom element: a tab bar that remembers the open tab for the session using `sessionStorage`. Follows the ARIA tabs pattern with arrow keys.

**References:**
- `docs/technical-documentation.md` §7.2.5 (`rs-tabs`), §5.6 (Storage: `rs:tabs:<id>`)
- `docs/design/design-system.md` §14 (Phase 2: Tabs — selected tab taller, joined to panel, bold, `>` mark; disabled grey)

**Visual reference**

The tabs render as a row of raised-frame tabs. The selected tab is taller, joined to the panel below, bold, and marked with `>`. Disabled tabs are grey.

**Checklist**

- [x] ARIA tabs pattern: `role="tab"`, `role="tabpanel"`, arrow keys, Home, End
- [ ] Selected tab: taller, joined to panel, bold, `>` mark
- [x] Disabled tab: grey, not focusable
- [x] Saves to `sessionStorage` key `rs:tabs:<id>` (try/catch); needs `id`
- [x] `rs-tab-change` event fires with `{ id, index }`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #31: `rs-accordion` — collapsible panels with animated SVG arrow

**Labels:** `phase-2`, `component`

**Covers:** SVG animated

**Description**

Implement the `rs-accordion` custom element: collapsible panels built on `<details>`/`<summary>` with an animated SVG arrow that rotates 90 degrees (160 ms).

**References:**
- `docs/technical-documentation.md` §7.2.6 (`rs-accordion`)
- `docs/design/design-system.md` §14 (Phase 2: Accordion — raised header buttons, stepped arrow, open = pressed header + inset panel)

**Visual reference**

The accordion renders as stacked header buttons. Closed: raised frame with right-pointing stepped arrow. Open: pressed frame with down-pointing arrow and inset panel below.

**Checklist**

- [x] Built on `<details>`/`<summary>` for native keyboard and state
- [x] SVG arrow rotates 90 degrees with CSS transform (160 ms)
- [x] Open: pressed header, inset panel. Closed: raised header
- [x] `multiple` attribute allows several panels open
- [x] Panel height animates or skips under reduced motion
- [x] `rs-toggle` event fires with `{ index, open }`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #32: `rs-modal` — dialog with animation and dither backdrop

**Labels:** `phase-2`, `component`

**Covers:** JS+HTML5+CSS3

**Description**

Implement the `rs-modal` custom element: a dialog using native `<dialog>` with `showModal()`. Opens with a 12px slide (160 ms), closes in 80 ms. The backdrop is a dither pattern (2px Ink checker, 25% cover, no blur, no transparency).

**References:**
- `docs/technical-documentation.md` §7.2.7 (`rs-modal`)
- `docs/design/design-system.md` §14 (Phase 2: Modal — window frame, dither backdrop, 12px slide)
- `AGENTS.md` §6 (Known pitfalls) — `<dialog>`: `showModal()` throws if already open or not connected; check `.open` first

**Visual reference**

Open `docs/design/preview.html` → **Overlays, card** section → Modal card. Shows the modal with window frame, dither backdrop pattern, title bar, close button, and slide animation.

![Modal from preview.html with dither backdrop](docs/design/preview.html#p2-overlays)

**Checklist**

- [x] Native `<dialog>` with `showModal()` and `close()`; check `.open` before calling
- [x] Dither backdrop: 2px Ink checker pattern via `conic-gradient`, no blur, no transparency
- [x] Opens: 12px slide in 160 ms. Closes: 80 ms
- [x] Esc and close button close it; backdrop click when `dismissable`
- [x] Focus trap from browser; focus restored to opener on close
- [x] `--rs-frame-window` (includes 2px shadow) on the panel
- [x] `rs-modal-open` and `rs-modal-close` events fire correctly
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #33: `rs-card` — content card with SVG corner ornament (gradient, clip, filter)

**Labels:** `phase-2`, `component`

**Covers:** Semantic HTML, SVG basics

**Description**

Implement the `rs-card` custom element: a boxed content card with an optional image, title, and body text. The key feature is the decorative corner ornament: an inline SVG using `<symbol>`/`<use>`, a `<linearGradient>` from the title-bar colours, a `<clipPath>`, and an `<feOffset>`/`<feFlood>` filter for the hard 2px shadow. This is where the course topics gradients, clip paths and filters are shown.

**References:**
- `docs/technical-documentation.md` §7.2.8 (`rs-card`)
- `docs/design/design-system.md` §14 (Phase 2: Card — window frame, SVG ornament with gradient, clip, filter)
- `docs/design/design-system.md` §15 (Decision #6: card ornament carries SVG gradient and filter topics)

**Visual reference**

Open `docs/design/preview.html` → **Overlays, card** section → Card card. Shows the card with window frame, picture slot, title, text, and the corner ornament SVG with gradient fill and hard-shadow filter.

![Card with corner ornament from preview.html](docs/design/preview.html#p2-overlays)

**Checklist**

- [x] `<article>` with `<h*>`, optional `<figure>`/`<img>`, body content
- [x] Corner ornament: inline SVG with `<linearGradient>` (title-bar colours), `<clipPath>`, `<feOffset>`/`<feFlood>` filter
- [x] `--rs-frame-window` (includes 2px shadow)
- [x] Hover underlines the title
- [x] Gradient stops read from `--rs-title-bg` with `getComputedStyle`
- [x] `heading`, `image`, `alt`, `level` attributes work
- [x] No hex colours in the component file; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #34: `rs-tooltip` — hover/focus tooltip with SVG arrow

**Labels:** `phase-2`, `component`

**Covers:** SVG interactivity

**Description**

Implement the `rs-tooltip` custom element: a tooltip bubble that appears on hover and focus, with an SVG polygon arrow and automatic flip when it would leave the viewport.

**References:**
- `docs/technical-documentation.md` §7.2.9 (`rs-tooltip`)
- `docs/design/design-system.md` §14 (Phase 2: Tooltip — surface-alt, flat frame + float shadow, stepped SVG arrow)

**Visual reference**

Open `docs/design/preview.html` → **Overlays, card** section → Tooltip card. Shows tooltip with arrow in top, bottom, left, right placements, with flat frame and float shadow.

![Tooltip from preview.html](docs/design/preview.html#p2-overlays)

**Checklist**

- [x] Shows on `pointerenter`/`focusin`; hides on `pointerleave`/`focusout`/Esc
- [x] `role="tooltip"` linked with `aria-describedby`
- [x] SVG `<polygon>` arrow; flips if tooltip would leave viewport
- [x] `--rs-frame-flat` + `--rs-shadow-float`, square corners
- [x] `placement` attribute: top, bottom, left, right
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

## Batch 8 — Phase 2: Feedback

Toast notifications, the three-method spinner, and the linear progress bar.

**Milestone:** M3 Remaining components (Tue 2027-01-12)

---

### Issue #35: `rs-toast` — slide-in notification with sound and countdown

**Labels:** `phase-2`, `component`

**Covers:** SVG animated, audio

**Description**

Implement the `rs-toast` custom element: a slide-in notification with an animated status icon, a bold status word, a countdown bar of pixel segments, close button, and optional sound. The API is `RsToast.show({ message, type, duration })`.

**References:**
- `docs/technical-documentation.md` §7.3.1 (`rs-toast`)
- `docs/design/design-system.md` §14 (Phase 2: Toast — surface-alt, status block, bold word, countdown segments, slides 320 ms)

**Visual reference**

Open `docs/design/preview.html` → **Spinner, progress bar, chart, table** section. The toast renders as a surface-alt box with a coloured status block, icon, bold word (Info/Done/Warning/Error), countdown bar, and close button.

**Checklist**

- [x] API: `RsToast.show({ message, type, duration })` creates the element
- [x] Container has `role="status"` (`role="alert"` for danger)
- [x] Icon animated on entry; countdown bar of pixel segments
- [ ] Sound only when `sound` is set and after user interaction
- [x] Pauses timer on hover/focus
- [x] Slides in 320 ms; `--rs-frame-flat` + `--rs-shadow-float`
- [x] `rs-toast-close` event fires
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #36: `rs-spinner` — loader in three builds (SMIL, CSS, JS)

**Labels:** `phase-2`, `component`

**Covers:** SVG animated (all three methods)

**Description**

Implement the `rs-spinner` custom element: a pixel ring of eight square cells with a three-cell snake moving in 100 ms steps. Three builds demonstrate the same visual using SMIL, CSS, and JS animation methods. Always shows a word beside it.

**References:**
- `docs/technical-documentation.md` §7.3.2 (`rs-spinner`)
- `docs/design/design-system.md` §14 (Phase 2: Spinner — 8 square cells, 3-cell snake in Ink/muted/line, 100 ms steps)
- `docs/design/preview.html` — **Spinner, progress bar, chart, table** section

**Visual reference**

Open `docs/design/preview.html` → **Spinner, progress bar, chart, table** section → **Spinner** card. Shows all three builds (SMIL, CSS, JS) side by side with their labels, plus sizes 16/32/48, a spinner inside a disabled button, and the reduced-motion static fallback.

![Spinner in three builds from preview.html](docs/design/preview.html#p2-feedback)

**Checklist**

- [x] SMIL: `<animateTransform>` or `<animate>` elements
- [x] CSS: `@keyframes` with `step-end`
- [x] JS: `requestAnimationFrame` or `setInterval` moving classes; cancels on disconnect and when hidden
- [x] `role="status"` with a visible label word
- [x] Reduced motion: static ring, no animation
- [x] Sizes 16, 24, 32, 48 work
- [x] `method` attribute switches between builds
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #37: `rs-progress-bar` — linear progress with pixel segments

**Labels:** `phase-2`, `component`

**Covers:** SVG animated, `progress`

**Description**

Implement the `rs-progress-bar` custom element: a linear progress bar made of 20 pixel segments in an inset track, with a number, a state word, and an icon. Supports done (green, check), error (red, Error:), indeterminate (animated snake), and disabled states.

**References:**
- `docs/technical-documentation.md` §7.3.4 (`rs-progress-bar`)
- `docs/design/design-system.md` §14 (Phase 2: Progress bar — 20 segments, inset track, states)
- `docs/design/preview.html` — **Spinner, progress bar, chart, table** section

**Visual reference**

Open `docs/design/preview.html` → **Spinner, progress bar, chart, table** section → **Progress bar** card. Shows bars at 0%, 40%, indeterminate (animated snake), done (green + check + "Done"), error (red + error icon + text), and disabled.

![Progress bar states from preview.html](docs/design/preview.html#p2-feedback)

**Checklist**

- [x] 20 pixel segments in an inset track
- [x] Number, state word, and icon displayed
- [x] Done: `--rs-success`, check icon, "Done"
- [x] Error: `--rs-danger`, error icon, "Error: …"
- [x] Indeterminate: animated snake of segments
- [x] Native `<progress>` inside, visually replaced
- [x] Disabled: flat frame, grey fill
- [x] `role="progressbar"` with `aria-valuenow/min/max`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

## Batch 9 — Phase 2: Data and Graphics

SVG charts, sortable table, and the analog clock.

**Milestone:** M3 Remaining components (Tue 2027-01-12)

---

### Issue #38: `rs-chart-svg` — bar, line, and pie chart in SVG

**Labels:** `phase-2`, `component`

**Covers:** Data-driven SVG, `createElementNS`, SVG interactivity

**Description**

Implement the `rs-chart-svg` custom element: bar, line, and pie charts built entirely with `createElementNS`. Charts use pattern fills (solid, hatch, dots), different marker shapes (square, diamond, triangle), and direct labels so series differ without colour. Pie slices are 16-sided polygons (straight edges). Hover/focus shows tooltips and outlines.

**References:**
- `docs/technical-documentation.md` §7.4.2 (`rs-chart-svg`)
- `docs/design/design-system.md` §14 (Phase 2: Chart svg — patterns, marker shapes, 16-gon pie, hover Ink outline, focus dashed outline)
- `docs/design/preview.html` — **Spinner, progress bar, chart, table** section

**Visual reference**

Open `docs/design/preview.html` → **Spinner, progress bar, chart, table** section → **Chart svg** card. Shows bar chart (solid + hatched fills, hover tooltip, focus dashed outline), line chart (three dash patterns, three marker shapes, direct end labels), and pie chart (16-sided polygon slices, pattern fills, labels with percentages). Also shows empty-data state.

![Bar, line, and pie charts from preview.html](docs/design/preview.html#p2-feedback)

**Checklist**

- [x] Bar, line, pie types via `type` attribute
- [x] Built with `createElementNS`; colours from `--rs-series-*` tokens
- [x] Pattern fills: solid, hatch, dots (SVG `<pattern>`)
- [x] Marker shapes: square, diamond, triangle
- [x] Pie: 16-sided polygon per slice (straight edges)
- [x] Hover: Ink outline + tooltip. Focus: dashed outline
- [x] Direct labels on chart elements
- [x] Visually hidden `<table>` for screen readers
- [x] `rs-chart-select` event fires with `{ index, label, value }`
- [x] Redraws on `rs-theme-change`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #39: `rs-table` — sortable table filled from JSON

**Labels:** `phase-2`, `component`

**Covers:** `fetch` + JSON

**Description**

Implement the `rs-table` custom element: a sortable data table filled from a JSON file via `fetch`. Demonstrates the `fetch` + JSON course topic with a `file://` fallback using inline `<script type="application/json">`.

**References:**
- `docs/technical-documentation.md` §7.4.5 (`rs-table`), §6.1 (fetch: local file blocked on `file://`)
- `docs/design/design-system.md` §14 (Phase 2: Table — mono font, header buttons, sort arrow, row hover `>`, selected row fill + `*`)
- `docs/design/preview.html` — **Spinner, progress bar, chart, table** section

**Visual reference**

Open `docs/design/preview.html` → **Spinner, progress bar, chart, table** section → **Table** card. Shows a live sortable table (click headers to sort), sorted state (pressed header + arrow), hover row (`>` mark), selected row (selection fill + `*`), focus-visible on header, plus loading, empty, and error states.

![Table states from preview.html](docs/design/preview.html#p2-feedback)

**Checklist**

- [x] Loads data with `fetch(src)` and `response.json()`; checks `response.ok`
- [x] `file://` fallback: reads `<script type="application/json" data-for="<id>">` inline JSON
- [x] Semantic `<table>`, `<caption>`, `<th scope>`; sort buttons with `aria-sort`
- [x] Sorted column: pressed header + direction arrow
- [x] Row hover shows `>` mark; selected row: selection fill + `*`
- [x] Loading, empty ("No data."), and error states with icons and text
- [x] Mono font; header buttons with raised frame
- [x] `rs-table-load` and `rs-table-error` events fire
- [x] No hex colours; tokens only
- [ ] Console clean; works from `file://` (fallback) and HTTPS
- [ ] Added to demo page; owner can explain every line

---

### Issue #40: `rs-clock` — analog SVG clock with digital readout

**Labels:** `phase-2`, `component`

**Covers:** Timers, `Date`, SVG animated

**Description**

Implement the `rs-clock` custom element: an analog SVG clock with an octagon face, square ticks, three hands (hour 5px, minute 3px, second 1px accent), and a digital readout. Demonstrates `Date`, `setInterval`, and `requestAnimationFrame`.

**References:**
- `docs/technical-documentation.md` §7.4.7 (`rs-clock`)
- `docs/design/design-system.md` §14 (Phase 2: Clock — octagon face, square ticks, numerals 12/3/6/9)
- `AGENTS.md` §6 (Known pitfalls) — `Date`: months are 0-based
- `docs/design/preview.html` — **Clock, dropzone, draggable svg, terminal** section

**Visual reference**

Open `docs/design/preview.html` → **Clock, dropzone, draggable svg, terminal** section → **Clock** card. Shows a live ticking clock (octagon face, square ticks, three hands, digital readout), a fixed time (paused, dashed second hand), and a disabled clock (grey, flat frame).

![Clock states from preview.html](docs/design/preview.html#p2-tools)

**Checklist**

- [x] Octagon face (not circular — straight-edged)
- [x] Square ticks, numerals at 12, 3, 6, 9
- [x] Hour hand 5px, minute 3px, second 1px `--rs-accent`
- [x] Hands rotate by computed angles from `new Date()`
- [x] `<time>` element with digital time for assistive tech
- [x] Timer aligned to seconds; cleared on disconnect
- [x] Reduced motion: second hand ticks without sweep
- [x] `timezone` attribute (IANA name) support
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

## Batch 10 — Phase 2: Interaction and Content

Dropzone, draggable SVG, and the terminal.

**Milestone:** M3 Remaining components (Tue 2027-01-12)

---

### Issue #41: `rs-dropzone` — file drop area with preview

**Labels:** `phase-2`, `component`

**Covers:** Drag&Drop

**Description**

Implement the `rs-dropzone` custom element: an area where files are dropped and previewed. This uses `DataTransfer` for file handling, plus a hidden `<input type="file">` for keyboard/click access. The only dashed edge in the design system.

**References:**
- `docs/technical-documentation.md` §7.5.2 (`rs-dropzone`)
- `docs/design/design-system.md` §14 (Phase 2: Dropzone — dashed 2px outline, pressed frame on over, preview box)
- `docs/design/preview.html` — **Clock, dropzone, draggable svg, terminal** section

**Visual reference**

Open `docs/design/preview.html` → **Clock, dropzone, draggable svg, terminal** section → **Dropzone** card. Shows idle (dashed outline, upload icon), hover, focus-visible, file-over (pressed frame, solid outline, bouncing icon), dropped (preview box, name, size, remove button), error (danger outline + text), disabled, and a live interactive demo.

![Dropzone states from preview.html](docs/design/preview.html#p2-tools)

**Checklist**

- [x] Handles `dragenter`, `dragover`, `dragleave`, `drop` with `DataTransfer.files`
- [x] Hidden `<input type="file">` for click/Enter access
- [x] Dashed 2px outline (the only dashed edge in the system)
- [x] Over: pressed frame, solid outline, bouncing icon (respects reduced motion)
- [x] Dropped: preview via `URL.createObjectURL` (revoked when replaced); text shows first 200 chars
- [x] `accept` and `max-size` validation
- [x] Error state: danger outline, icon, text
- [x] `rs-files` and `rs-files-rejected` events fire
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

**Size note:** `rs-dropzone.js` is allowed to exceed 400 lines (tech doc §5.1): drag and drop, file picker, type and size checks, image and text previews, error states plus their CSS live in one file.

---

### Issue #42: `rs-draggable-svg` — draggable shapes in an SVG canvas

**Labels:** `phase-2`, `component`

**Covers:** SVG interactivity, drag handlers

**Description**

Implement the `rs-draggable-svg` custom element: an SVG canvas with shapes that can be dragged using Pointer Events. Coordinates are converted with `svg.getScreenCTM().inverse()` and `DOMPoint`. Shapes snap to an 8px grid.

**References:**
- `docs/technical-documentation.md` §7.5.3 (`rs-draggable-svg`)
- `docs/design/design-system.md` §14 (Phase 2: Draggable svg — 2px Ink stroke, 8px snap grid, states)
- `docs/design/preview.html` — **Clock, dropzone, draggable svg, terminal** section

**Visual reference**

Open `docs/design/preview.html` → **Clock, dropzone, draggable svg, terminal** section → **Draggable svg** card. Shows an interactive canvas with shapes on a grid, plus a state strip showing idle, hover (dashed edge), dragging (lifted with hard shadow), focus-visible (dotted ring), and locked (flat, grey, "locked" text).

![Draggable SVG states from preview.html](docs/design/preview.html#p2-tools)

**Checklist**

- [x] Pointer Events on shapes; `setPointerCapture` for dragging
- [x] Coordinates converted with `getScreenCTM().inverse()` and `DOMPoint`
- [x] 8px snap grid
- [x] Hover: dashed edge. Dragging: lifted with hard shadow. Focus: dotted ring
- [x] Locked shapes: flat, grey, "locked" text, cannot be moved
- [x] Arrow keys move focused shape by 8 units (one grid step)
- [x] `rs-shape-move` event fires with `{ index, x, y }`
- [x] `role="application"` with `aria-label`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

### Issue #43: `rs-terminal` — command-line box with built-in commands

**Labels:** `phase-2`, `component`

**Covers:** Editable elements, `fetch`

**Description**

Implement the `rs-terminal` custom element: a command-line style box with a `contenteditable` input line, command history, and built-in commands. The terminal is inverse video (white text on Ink, mono font) with errors as inverted lines starting with "Error:".

**References:**
- `docs/technical-documentation.md` §7.5.7 (`rs-terminal`)
- `docs/design/design-system.md` §14 (Phase 2: Terminal — inverse video, block caret, focus ring on window padding)
- `AGENTS.md` §6 (Known pitfalls) — `contenteditable`, `fetch` only `https:` URLs
- `docs/design/preview.html` — **Clock, dropzone, draggable svg, terminal** section

**Visual reference**

Open `docs/design/preview.html` → **Clock, dropzone, draggable svg, terminal** section → **Terminal** card. Shows focused terminal (blinking block caret), unfocused (hollow caret), output with error (inverted line), disabled state, and a live interactive demo.

![Terminal states from preview.html](docs/design/preview.html#p2-tools)

**Checklist**

- [x] Inverse video: `--rs-surface-alt` text on `--rs-fg` background, mono font
- [x] `contenteditable` input line; Enter runs command; Up/Down browse history
- [x] Block caret blinks in 1 s steps; hollow when unfocused
- [x] Built-in commands: `help`, `clear`, `theme <name>`, `date`, `echo <text>`, `fetch <url>`
- [x] `fetch` only runs `https:` URLs; shows CORS/network errors
- [x] Errors: inverted line starting with "Error:"
- [x] `role="log"` output container
- [x] Focus ring drawn on window padding (dotted Ink on grey, not on Ink)
- [x] `rs-command` event fires with `{ command, output }`
- [x] No hex colours; tokens only
- [ ] Console clean; added to demo page; owner can explain every line

---

## Batch 11 — Demo Site and Polish

The demo site, coverage page, and final polish before presentation.

**Milestone:** M2 Release (Wed 2026-12-09) for the core demo; M3 for the full site

---

### Issue #44: Demo site — `index.html` built with RetroStack

**Labels:** `demo`, `docs`

**Description**

Build the demo and documentation site using RetroStack itself. This is the best test of the framework: the site uses `rs-navbar`, `rs-router`, `rs-window`, `rs-taskbar`, `rs-theme-switch`, `rs-tabs`, `rs-card` to present every component.

**References:**
- `docs/technical-documentation.md` §8 (Demo & Docs Site)
- Route structure from tech doc §8:
  - `#/` — Intro, what RetroStack is, theme switch
  - `#/components/buttons` — Buttons and inputs
  - `#/components/layout` — Layout and navigation
  - `#/components/feedback` — Feedback
  - `#/components/data` — Data and graphics
  - `#/components/interaction` — Interaction and content
  - `#/usage` — Copy-paste instructions, custom theme, offline and online run
  - `#/coverage` — Course checklist

**What to deliver:**

For each component, the page shows:
1. A live interactive example
2. An attribute and event table
3. The code to copy (in a `<pre>` block)
4. A "view source" link

Layout uses `<main>` with routed sections; one `<h1>` per route. The page has a `<rs-navbar>` at the top and a `<rs-taskbar>` at the bottom.

**Visual reference**

The demo site should look and feel like a win98 desktop: Teal background, Grey surface cards, bevelled windows, and the hard 2px shadow under floating elements. The design system preview (`docs/design/preview.html`) is the target for every component's appearance.

**Checklist**

- [x] `index.html` loads `retrostack.css`, `themes/win98.css`, and all component scripts
- [x] All routes from tech doc §8 are implemented
- [x] Each component has a live example, attribute table, copyable code, and source link
- [x] `rs-navbar` at top, `rs-router` manages sections, `rs-taskbar` at bottom
- [x] `rs-theme-switch` present on the intro page
- [x] Page is semantic HTML5; one `<h1>` per route
- [ ] Works from `file://` and HTTPS (GitHub Pages)
- [ ] Console clean
- [ ] Fast initial load; no layout shift

---

### Issue #45: Coverage page, verification, and release polish

**Labels:** `docs`, `enhancement`

**Description**

Create the coverage page that maps every course topic to the component that demonstrates it, fill in `docs/COVERAGE.md`, and perform a final polish pass: check every component in all theme states, keyboard, reduced motion, `file://`, and HTTPS.

**References:**
- `docs/technical-documentation.md` §7.7 (Course Coverage Check), §13 (Plan & Workflow), §13.3 (Definition of Done)
- `AGENTS.md` §5 (Verification)

**What to deliver:**

1. **Coverage route** (`#/coverage`) in `index.html`: a table with every course item and the component(s) that demonstrate it, with links to those components.

2. **`docs/COVERAGE.md`**: filled-in checklist of every course item from tech doc §7.7, with the component name and a tick when verified.

3. **Final verification pass** for every component:
   - All four theme states: win98 default, hover, pressed, disabled
   - Keyboard-only navigation
   - `prefers-reduced-motion: reduce`
   - `file://` and HTTPS
   - Console clean
   - Demo page entry complete

**Checklist**

- [x] `#/coverage` route shows the full course coverage table
- [ ] `docs/COVERAGE.md` filled with verified items
- [ ] Every confirmed course item has at least one working component
- [ ] Final keyboard-only pass on every component
- [ ] Final reduced-motion pass
- [ ] Final `file://` and HTTPS test
- [ ] Console clean across all pages
- [ ] README up to date
- [ ] Ready for presentation

---

_End of issues._
