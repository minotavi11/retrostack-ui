# RetroStack — Technical Documentation

| Field | Value |
| --- | --- |
| **Product** | RetroStack |
| **Version** | v1 |
| **Document type** | Technical documentation |
| **Audience** | Team members, AI coding agents |
| **Status** | Source of truth for v1 implementation. **Style: win98 only** (decided 2026-12-04; nes and dos removed) |
| **Date** | 2026-12-04 |
| **Course** | Aplicații Informatice și Tehnologii Integrate, Master IE, Universitatea Româno-Americană |

> **Precedence.** Visual details: `design/design-system.md` wins. Behaviour, attributes, events, file layout, browser APIs: this document wins.
> Section numbers are stable. Issues reference them (for example "§7.12"), so sections are edited in place and never renumbered.
> If this document and the code disagree, the code is wrong until an issue says otherwise.

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Tech Stack](#2-tech-stack)
3. [Architecture & Folder Structure](#3-architecture--folder-structure)
4. [Design System](#4-design-system)
5. [Component Contract](#5-component-contract)
6. [Browser API Integration](#6-browser-api-integration)
7. [Component Specifications](#7-component-specifications)
8. [Demo & Docs Site](#8-demo--docs-site)
9. [States & Fallbacks](#9-states--fallbacks)
10. [Asset Inventory](#10-asset-inventory)
11. [Out of Scope for v1](#11-out-of-scope-for-v1)
12. [Open Decisions](#12-open-decisions)
13. [Plan & Workflow](#13-plan--workflow)

---

## 1. Product Overview

### 1.1 What RetroStack Is

RetroStack is a small set of UI components (buttons, switches, gauges, windows, charts and so on) with a retro look, written in raw HTML5, CSS3, JavaScript and SVG. It follows the copy-paste idea of shadcn/ui and gluestack-ui: nothing is installed. A developer copies the component file they need, adds one `<script>` tag and uses the tag. Every component is short enough to read in one sitting.

It is the team's project for the course *Aplicații Informatice și Tehnologii Integrate*. It must contain a technical element from every course of the semester (Section 7.7 maps each one to components) and it must be presentable: **each student explains every line of the code live and changes it on request**, so the code stays small and plain.

### 1.2 Design Philosophy

One retro look, `win98` (square corners, four-line bevels, a hard 2px Ink shadow under floating things), is used by every component. A theme is a small CSS file that sets variables; components never contain colours, fonts or bevels, so a custom theme can still be added later. The code favours readability over cleverness. See `design/design-system.md`.

### 1.3 Core User Loop

1. A developer opens the demo site (`index.html`) and browses components by category.
2. They can pick a theme with `<rs-theme-switch>` (it lists only win98 until a custom theme is added); the choice is remembered.
3. They open a component page, read its usage and attributes, and try it live.
4. They install the package from npm, or copy the component's `.js` file (and `retrostack.css` + one theme) into their own project.
5. They add `<script src="components/rs-xxx.js" defer>` and use `<rs-xxx>`.

### 1.4 Constraints That Shape the Product

| Constraint | Consequence |
| --- | --- |
| **No libraries, no frameworks, no bundler, no npm dependencies** in the shipped code | Raw web platform only. No third-party files at all: the font is a system stack, nothing is bundled. The npm package ships the plain source files unchanged |
| **Deadline 9 December 2026** (course final deadline 19 January 2027) | Core components (marked ★) first; the rest are stretch until the final deadline |
| **Static hosting** (GitHub Pages) and **offline** (`index.html` opened from disk) | Classic `<script>` tags, not ES modules; no `fetch` of local files without a fallback (Section 6) |
| **Every student explains every line** | Small files, plain names, no clever tricks, comments explain *why* |
| **Own work only** | CSS, icons, sounds and media are drawn or written by us. No Microsoft or Nintendo logos, icons or sound files |
| **Each component is one file** | A component may not import another file. Cross-component cooperation is through events only |

---

## 2. Tech Stack

### 2.1 Platform

| Concern | Choice | Notes |
| --- | --- | --- |
| Markup | HTML5, semantic elements | `<nav>`, `<main>`, `<article>`, `<dialog>`, `<details>`, `<progress>`, `<meter>`, `<output>`, `<time>`. No obsolete elements (`<center>`, `<font>`, `<marquee>`) |
| Styling | CSS3 with custom properties | No preprocessor. Nesting, `:has()`, container queries allowed only if they work in current Chrome, Firefox and Edge |
| Script | JavaScript ES2020+ | Classes, arrow functions, template literals, `const`/`let`, optional chaining. Classic scripts, no `import`/`export` |
| Graphics | Inline SVG, Canvas 2D | SVG created with `createElementNS`; animation by SMIL, CSS and `requestAnimationFrame` |
| Components | Custom Elements v1, **light DOM** | No Shadow DOM (Section 5.1) |
| Browsers | Latest Chrome, Edge, Firefox (desktop). Safari best effort | Features are checked in MDN before use |
| Dev server | None required | `server/feed.js` (Node 20+, no dependencies) is optional, only for the live feed demo |
| Hosting | GitHub Pages, deploy from `main` | HTTPS, so geolocation works there |
| Version control | Git, GitHub Issues | One issue per component, Section 13 |

### 2.2 Stack Decisions

| Concern | Choice | Reason |
| --- | --- | --- |
| Component model | Custom elements with the `rs-` prefix | Matches the "copy one file, use one tag" idea |
| DOM | Light DOM, one injected `<style>` per component, selectors start with the tag name | `<use href="#id">`, forms, `contenteditable` and theme variables all work without workarounds; easiest to explain |
| Theming | CSS variables under `[data-theme]` | Section 4 |
| Scripts | `<script defer src>` classic scripts | Works from `file://`, no server |
| Router | Hash-based paths via `history.pushState` + `popstate` | `pushState` with a new file path throws on `file://`; GitHub Pages has no deep-link fallback |
| Icons | One sprite string inside `rs-icon.js`, injected at runtime | External sprite files are blocked on `file://` |
| Persistence | `localStorage` (`rs:*` keys), `sessionStorage` | Section 6.2 |
| Web worker | Inline `Blob` worker | Works offline and on Pages with no extra file |
| Live data | `EventSource` with a built-in simulated fallback | Pages cannot push events |
| Charts | SVG (`rs-chart-svg`) and Canvas (`rs-chart-canvas`, `rs-chart-worker`) | Covers both course topics |
| Testing | Manual checklist per component + browser console must be clean | Section 13.3 |

---

## 3. Architecture & Folder Structure

```
retrostack/
  index.html              demo and docs site, built with RetroStack itself
  retrostack.css          reset, base styles, global tokens
  themes/
    win98.css             the only shipped theme
  components/
    _template.js          copy this to start a component (not used by the site)
    rs-button.js
    rs-icon-button.js
    ...                   one flat file per component, 41 in total
  assets/
    audio/                sounds and an audio clip we recorded
    video/                a video clip we recorded
    data/                 sample JSON for rs-table and rs-terminal
  server/
    feed.js               optional Node script serving a real event stream
  docs/
    technical-documentation.md
    AGENTS.md             rules for AI coding agents
    issues.md             the GitHub issues, one section each (Section 13)
    COVERAGE.md           course checklist, filled in as items are demonstrated
    design/
      design-system.md
      preview.html        live preview of every token and all 41 components
  scripts/
    create-issues.sh      creates the GitHub issues from docs/issues.md
  README.md
```

Notes:
- The draft said "one folder per component" and also showed a flat `components/`. v1 uses the **flat layout**: `components/rs-name.js`.
- A component file never imports another file. If a component needs an icon it draws its own inline SVG; only `rs-icon` owns the sprite.
- Load order in `index.html`: `retrostack.css`, one theme, then component scripts with `defer`. Order between components does not matter.

---

## 4. Design System

The design system is defined in `design/design-system.md` (colours, fonts, sizes, frames, shadow, states, motion). Summary of what components must do:

- Use `var(--rs-*)` tokens only. No hex colours, no font names, no hard-coded bevels in component CSS.
- Set `border: 0`; draw edges with `box-shadow: var(--rs-frame-*)`.
- Margin for controls: `var(--rs-frame-outset)` (0 in win98; the token stays so a custom theme can paint outside the box).
- Square corners: `border-radius: var(--rs-radius)` (0). Never write a rounded corner.
- Floating things (window, card, modal) use `box-shadow: var(--rs-frame-window)`, which includes the hard 2px Ink offset shadow; menus, tooltips and toasts use `--rs-frame-flat` plus `--rs-shadow-float`. Leave `var(--rs-border-width)` of margin right and bottom. Controls get the bevel only.
- Spacing from `--rs-space-1…6`, heights from `--rs-control-h`, z-index from `--rs-z-*`.
- Animations use `--rs-duration-*` and `--rs-ease`, and respect `prefers-reduced-motion`.
- Canvas and SVG that need colours read tokens with `getComputedStyle` and redraw on `rs-theme-change`.

---

## 5. Component Contract

Every component follows this contract. `components/_template.js` is a working example to copy.

### 5.1 File and structure

| Rule | Detail |
| --- | --- |
| One file | `components/rs-name.js`, wrapped in an IIFE `(() => { … })();`, no globals except an optional `window.RsName` API object |
| Header comment | Tag name, spec section, `Requires:` (always "nothing" or a documented event source), the course topics it covers |
| Double-define guard | First line inside the IIFE: `if (customElements.get("rs-name")) return;` |
| Class | `class RsName extends HTMLElement`, defined with `customElements.define("rs-name", RsName)` |
| Light DOM | The component renders into itself (`this.append(...)`), no `attachShadow` |
| Styles | A `const CSS = \`…\`` string injected once into `document.head` as `<style id="rs-name-style">`. Every selector starts with the tag (`rs-name { … }`, `rs-name .part { … }`). Parts use classes prefixed `rs-name__` |
| Size | Target under 250 lines. Over 400 lines needs a comment in the issue explaining why |

### 5.2 Lifecycle

| Hook | Does | Must not |
| --- | --- | --- |
| `constructor` | Nothing, or set default fields | Read attributes, touch children, add listeners |
| `connectedCallback` | Inject style, build DOM once (guard with `this._built`), attach listeners, start timers | Rebuild the DOM on every connect |
| `attributeChangedCallback` | Update only what changed, only after `_built` | Rebuild everything |
| `disconnectedCallback` | Remove `document`/`window` listeners, clear timers, cancel `requestAnimationFrame`, close `EventSource`, terminate workers, revoke object URLs | Leave anything running |

### 5.3 Attributes and properties

- Attribute names are lowercase, kebab-case (`max-points`). Boolean attributes follow HTML: present means true.
- Every documented attribute has a matching property (`el.checked`, `el.value`) that reflects to the attribute where it makes sense.
- Declare `static observedAttributes`. Never read an undeclared attribute and assume it will update.
- Invalid values fall back to the documented default and log **one** `console.warn` with the component name.

### 5.4 Events

- Custom events are `CustomEvent`s with `bubbles: true`, `composed: true` and a `detail` object.
- Names are lowercase with the `rs-` prefix: `rs-change`, `rs-toggle`, `rs-window-close`. Names and `detail` shapes are listed per component in Section 7. Do not invent others.
- Native events (`click`, `input`, `change`) are not re-dispatched unless Section 7 says so.
- Cancelable events (`rs-window-close`) honour `preventDefault()`.

### 5.5 Accessibility

- Prefer native elements. Use ARIA only where no native element exists.
- Every control has an accessible name, a role and its state.
- Fully usable by keyboard. Visible focus from `--rs-focus-outline`.
- Colour is never the only signal.
- `prefers-reduced-motion` is respected, including JS and SMIL animation.

### 5.6 Storage keys

| Key | Store | Owner |
| --- | --- | --- |
| `rs:theme` | localStorage | `rs-theme-switch` |
| `rs:switch:<id>` | localStorage | `rs-switch` |
| `rs:sortable:<id>` | localStorage | `rs-sortable` |
| `rs:editable:<id>` | localStorage | `rs-editable` |
| `rs:tabs:<id>` | sessionStorage | `rs-tabs` |

All storage access is wrapped in `try/catch` (storage can throw when disabled). Components that persist state require an `id` attribute.

### 5.7 Cross-component events

Components stay independent. These are the only allowed couplings, all through events on `document`/`window`:

| Event | From | Heard by |
| --- | --- | --- |
| `rs-route-change` | `rs-router` (on `window`) | `rs-navbar` |
| `rs-window-focus`, `rs-window-minimize`, `rs-window-close`, `rs-window-move` | `rs-window` | `rs-taskbar` |
| `rs-theme-change` | `rs-theme-switch` (on `document`) | charts, canvas, gauge, anything that reads token colours in JS (fires only when a custom theme is chosen) |

### 5.8 Code style

- Plain, readable JavaScript. No minification, no clever one-liners, no unusual patterns. A student must be able to explain every line.
- `const` by default, `let` when reassigned, never `var`.
- Comments explain **why**, not what. Names are full words.
- Two-space indent, double quotes, semicolons.
- No `eval`, no `innerHTML` with user data (use `textContent` or `createElement`).

---

## 6. Browser API Integration

### 6.1 Where things work

| Feature | `file://` (offline) | GitHub Pages (HTTPS) | Our handling |
| --- | --- | --- | --- |
| Classic `<script>` tags | Works | Works | We use only classic scripts |
| ES modules | Blocked in most browsers | Works | Not used |
| `fetch` of a local JSON file | **Blocked** | Works | `rs-table` falls back to inline JSON (§7, `rs-table`) |
| `history.pushState` with path change | **Throws** | Works, but deep links 404 | Hash paths only (`#/about`) |
| `localStorage`, `sessionStorage` | Works (per file origin) | Works | Wrapped in `try/catch` |
| Web worker from `Blob` URL | Works | Works | Inline worker |
| External SVG `<use href="file.svg#id">` | **Blocked** | Works | Sprite inlined by `rs-icon.js` |
| `EventSource` | Works to a CORS-enabled server | Works only against a real stream | Simulated fallback; `feed.js` sends CORS header |
| Geolocation | Often blocked | Works | Fallback message |
| Audio/video from `assets/` | Works | Works | Never autoplay |

### 6.2 Notes per API

- **History API.** `history.pushState(state, "", "#/path")` on navigation, `window.addEventListener("popstate", …)` for back/forward. The router reads `location.hash` on load.
- **Web storage.** Keys in Section 5.6. `sessionStorage` is used for per-session UI state (tabs), `localStorage` for choices that should persist.
- **Web workers.** `new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })))`; revoke the URL when done.
- **Server-sent events.** `rs-live-feed` uses `EventSource` when `src` is set and a timer-driven simulation otherwise. Both feed one `handleMessage` function so the code path is the same.
- **Geolocation.** Only after a user action unless `auto` is set. All three error codes and the missing-API case are handled.
- **Audio/video.** Autoplay is blocked by browsers; media starts only after a user gesture.
- **Canvas.** Handle `devicePixelRatio`; redraw on resize and theme change.
- **Drag & Drop.** HTML5 DnD API in `rs-sortable` and `rs-dropzone`; Pointer Events in `rs-window` and `rs-draggable-svg`. Both are demonstrated and both have keyboard alternatives.

---

## 7. Component Specifications

41 components in 6 categories. ★ = core, built first. Together the ★ components cover every confirmed course item; `rs-table` (fetch + JSON) and `rs-clock` (Date) cover the two remaining guessed items.

### 7.1 Buttons and inputs

#### 7.1.1 `rs-button` ★

Retro button with variants and a click ripple drawn in SVG.

**Covers:** SVG animated, SVG interactivity

**Attributes**

| Name | Meaning |
| --- | --- |
| `variant` | `default` (default) \| `primary` \| `danger` |
| `disabled` | boolean |
| `type` | `button` (default) \| `submit` \| `reset` |
| `href` | optional; renders as a link-styled button when set |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `click` | native click, not re-dispatched |

**Behaviour**

- Inner element is a real `<button>` so keyboard, form submit and focus work natively.
- Click ripple: an SVG `<circle>` created with `createElementNS` at the pointer position, animated with CSS (`r` and `opacity`), removed on `animationend`. No ripple under reduced motion.
- Pressed look uses `--rs-frame-pressed` while `:active` or Space/Enter is held.
- Content comes from the element's own children (slot-like: children are moved into the inner button once).

#### 7.1.2 `rs-icon-button` ★

Button whose inline SVG icon morphs on click (menu to X, play to pause).

**Covers:** SVG basics, SVG animated (SMIL, CSS, JS), inline SVG, createElementNS

**Attributes**

| Name | Meaning |
| --- | --- |
| `morph` | `menu-close` \| `play-pause` \| `plus-minus` (required) |
| `active` | boolean, reflects the current state |
| `label` | required accessible name |
| `size` | `16` \| `24` (default) \| `32` |
| `disabled` | boolean |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-toggle` | `detail: { active: boolean }` |

**Behaviour**

- The icon is built from JS with `createElementNS` (`path` or `line` elements), not from the sprite.
- The morph is the same shape animated three ways, one per `morph` value family, so the course topic 'several animation methods' is shown: `menu-close` = SMIL `<animate>` on `d`/`points`; `play-pause` = CSS transition on `transform`; `plus-minus` = JS `requestAnimationFrame` interpolating a path attribute.
- `aria-pressed` mirrors `active`. Space and Enter toggle.
- Under reduced motion the end state is set immediately.

#### 7.1.3 `rs-switch` ★

On/off toggle with an animated SVG knob that remembers its state.

**Covers:** SVG animated, localStorage

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | visible text |
| `checked` | boolean |
| `disabled` | boolean |
| `name` | form field name |
| `remember` | boolean; with an `id`, saves state to localStorage |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-change` | `detail: { checked: boolean }` |

**Behaviour**

- Renders `role="switch"` with `aria-checked`. Space toggles, Enter does not (switch convention).
- Knob is an SVG `<rect>` moved with CSS `transform` using `--rs-duration-fast` and `--rs-ease`.
- Saved state key: `rs:switch:<id>`. If `remember` is set without an `id`, log one `console.warn` and do not save.
- Participates in forms through a hidden `<input type="checkbox">`.

**Storage:** localStorage `rs:switch:<id>` = `"1"` or `"0"`

#### 7.1.4 `rs-checkbox`

Checkbox whose checkmark draws itself.

**Covers:** SVG animated, advanced SVG

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | text |
| `checked` | boolean |
| `indeterminate` | boolean |
| `disabled` | boolean |
| `name` | form name |
| `required` | boolean; shows the invalid state after a change or a failed submit |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-change` | `detail: { checked }` |

**Behaviour**

- Native `<input type="checkbox">` stays in the DOM (visually hidden) for forms and keyboard.
- Checkmark is an SVG `<path>` animated with `stroke-dasharray` / `stroke-dashoffset` (CSS).
- Uses an SVG `<clipPath>` for the box interior (course item: clip paths).

#### 7.1.5 `rs-radio`

Radio button with an animated dot; works in groups by `name`.

**Covers:** SVG animated

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | text |
| `name` | group name (required) |
| `value` | string |
| `checked` | boolean |
| `disabled` | boolean |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-change` | `detail: { value }` |

**Behaviour**

- Native `<input type="radio">` kept for grouping and arrow-key behaviour.
- Dot is an SVG `<circle>` whose `r` grows with a CSS transition.

#### 7.1.6 `rs-input` ★

Text input with label, hint and validation message.

**Covers:** New form elements, forms best practices

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | required |
| `type` | `text` `email` `url` `tel` `search` `password` `number` (native types) |
| `name` |  |
| `value` |  |
| `placeholder` |  |
| `required` | boolean |
| `pattern` | regex string |
| `minlength / maxlength` | numbers |
| `hint` | helper text |
| `autocomplete` | native values |
| `disabled` | boolean |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-input` | `detail: { value }` on every input |
| `rs-change` | `detail: { value, valid }` on commit |

**Behaviour**

- Uses a real `<label for>` and `<input>`; message element linked with `aria-describedby`.
- Validation uses the Constraint Validation API (`input.validity`, `setCustomValidity`). Message shown after blur or submit, not while typing the first time; clears as soon as valid.
- Invalid state sets `aria-invalid="true"`, `--rs-danger` outline and a text message (never colour alone).
- `inputmode` is set to match `type` for mobile keyboards.

#### 7.1.7 `rs-textarea`

Multi-line input with a live character counter.

**Covers:** New form elements

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | required |
| `rows` | number |
| `maxlength` | number; counter shows `n / max` |
| `name / value / required / placeholder` | native meaning |
| `disabled` | boolean |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-input` | `detail: { value }` |

**Behaviour**

- Counter is an `<output>` element, `aria-live="polite"` throttled so it does not announce every key.
- Resize handle disabled; height set by `rows`.

#### 7.1.8 `rs-slider` ★

Range input with a live value readout.

**Covers:** New form elements (range, output)

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | required |
| `min / max / step / value` | numbers |
| `unit` | text appended to the readout |
| `disabled` | boolean |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-input` | `detail: { value }` while dragging |
| `rs-change` | `detail: { value }` on release |

**Behaviour**

- Native `<input type="range">` styled with vendor pseudo-elements (`::-webkit-slider-thumb`, `::-moz-range-thumb`) using frame tokens.
- Readout is an `<output for="…">`. Tick marks via `<datalist>` when `step` is larger than 1.
- Works with keyboard arrows, Home, End, PageUp, PageDown natively.

#### 7.1.9 `rs-select`

Dropdown with datalist autocomplete.

**Covers:** New form elements (datalist)

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | required |
| `options` | comma-separated list, or child `<option>` elements |
| `value` |  |
| `name` |  |
| `strict` | boolean; if set, only listed values are valid |
| `disabled` | boolean |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-change` | `detail: { value, valid }` |

**Behaviour**

- Implemented as `<input list>` + `<datalist>` so the browser provides filtering.
- With `strict`, a value not in the list sets a custom validity message.

#### 7.1.10 `rs-date-picker`

Date input in the retro style.

**Covers:** New form elements (date), Date

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | required |
| `value` | ISO `YYYY-MM-DD` |
| `min / max` | ISO dates |
| `name / required` |  |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-change` | `detail: { value, date }` where `date` is a `Date` or `null` |

**Behaviour**

- Native `<input type="date">`. A small readout shows the weekday and 'in N days' computed with `Date`.
- Invalid or out-of-range dates show an inline message.

#### 7.1.11 `rs-color-picker`

Color input with a palette preview.

**Covers:** New form elements (color)

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | required |
| `value` | `#rrggbb` |
| `palette` | comma-separated hex list shown as swatches (default: the active theme's `--rs-series-*`) |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-change` | `detail: { value }` |

**Behaviour**

- Native `<input type="color">` plus a row of clickable swatch buttons.
- Swatches are buttons with `aria-label` of the hex value.

#### 7.1.12 `rs-rating`

Clickable stars that fill with an animation.

**Covers:** SVG interactivity, SVG animated

**Attributes**

| Name | Meaning |
| --- | --- |
| `value` | 0 to `max` |
| `max` | default 5 |
| `readonly` | boolean |
| `label` | accessible name |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-change` | `detail: { value }` |

**Behaviour**

- Stars are SVG `<polygon>` elements with hover preview (pointer enter/leave) and click handlers.
- Keyboard: `role="slider"` semantics, arrows change value.
- Fill animation is a CSS transition on `fill`/`transform`.

### 7.2 Layout and navigation

#### 7.2.1 `rs-window` ★

Draggable, resizable window with a title bar and minimize, maximize and close buttons.

**Covers:** Drag&Drop, JS+HTML5+CSS3

**Attributes**

| Name | Meaning |
| --- | --- |
| `title` | required |
| `x / y` | initial position in px |
| `width / height` | px |
| `closable / minimizable / maximizable / resizable` | booleans, default true (set to `"false"` to turn off) |
| `open` | boolean, default true (set to `"false"` to close) |
| `minimized` | boolean; present = collapsed to the title bar |
| `maximized` | boolean; present = fills the viewport |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-window-focus` | `detail: { id }` |
| `rs-window-minimize` | `detail: { id, minimized }` |
| `rs-window-close` | `detail: { id }`, cancelable |
| `rs-window-move` | `detail: { id, x, y }` on drop |
| `rs-window-maximize` | `detail: { id, maximized }` |
| `rs-window-resize` | `detail: { id, width, height }` on release |

**Behaviour**

- Drag uses Pointer Events (`pointerdown`, `pointermove`, `pointerup`, `setPointerCapture`) on the title bar, not the HTML5 `draggable` attribute, so touch works.
- Minimize collapses the window to its title bar in place (sets `minimized`). The same button or a double-click on the title bar restores it; restoring raises it and fires `rs-window-focus`. `rs-window-minimize` fires on every change of `minimized`.
- Maximize fills the viewport; restore returns to the previous position and size. A double-click on the title bar toggles it. No drag or resize while maximized. `rs-window-maximize` fires on every change of `maximized`.
- Resize: a grip in the bottom-right corner, Pointer Events with `setPointerCapture`. Width and height never go below what the title bar needs. The new `width`/`height` are written back on release.
- Keyboard move: with the title bar focused, arrow keys move by 8px. Shift+arrow keys resize by 8px.
- Clicking a window raises it: `z-index = var(--rs-z-window) + n`, n increments per focus.
- Position is clamped so the title bar can never leave the viewport.
- Needs an `id` so `rs-taskbar` can list it.

**Cooperates with:** none (rs-taskbar listens to its events)

#### 7.2.2 `rs-router` ★

Changes the view without reloading; the back button works.

**Covers:** History API

**Attributes**

| Name | Meaning |
| --- | --- |
| `default` | route to show when the hash is empty (default `/`) |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-route-change` | `detail: { path, params }`, fired on `window` |

**Behaviour**

- Routes are `<section data-route="/about">` children. Only the matching one is visible (`hidden` attribute on the rest).
- **Hash paths.** URLs look like `index.html#/about`, changed with `history.pushState(null, '', '#/about')` and handled in the `popstate` event. Reason: `pushState` to a different file path throws on `file://` and GitHub Pages has no fallback for deep links.
- Links with `data-link` or inside `rs-navbar` are intercepted on click (`preventDefault` + `pushState`).
- Unknown path shows the element `[data-route="*"]` if present.
- On route change: focus moves to the route's heading and `document.title` is updated from `data-title`.

#### 7.2.3 `rs-navbar`

Top menu that works with the router.

**Covers:** History API, semantic HTML

**Attributes**

| Name | Meaning |
| --- | --- |
| `items` | JSON array `[{"label":"Home","href":"#/"}]` or child `<a>` elements |
| `label` | accessible name, default `Main` |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-navigate` | `detail: { href }` |

**Behaviour**

- Renders `<nav aria-label>` with a `<ul>` of links. Current page gets `aria-current="page"` from `rs-route-change`.
- Collapses to a menu button below 480px using `rs-icon-button` markup built inline (no dependency).

**Cooperates with:** rs-router (optional)

#### 7.2.4 `rs-taskbar`

Bottom bar listing open windows and a clock.

**Covers:** JS+HTML5+CSS3, timers

**Attributes**

| Name | Meaning |
| --- | --- |
| `clock` | boolean, default true |
| `format` | `24h` (default) \| `12h` |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-taskbar-select` | `detail: { id }` |

**Behaviour**

- Listens on `document` for `rs-window-*` events and keeps one button per window; the focused window's button looks pressed.
- Clock updates once per second with `setInterval`, cleared on disconnect; shows `HH:MM` using `Date`.
- Clicking a button restores/raises its window.

**Cooperates with:** rs-window events

#### 7.2.5 `rs-tabs`

Tabs that remember the open tab for the session.

**Covers:** sessionStorage, sessions

**Attributes**

| Name | Meaning |
| --- | --- |
| `label` | accessible name |
| `selected` | index or tab id |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-tab-change` | `detail: { id, index }` |

**Behaviour**

- Markup: child `<rs-tab title="…">` elements, or `[role=tab]` / `[role=tabpanel]` pairs. ARIA tabs pattern with arrow keys, Home, End.
- Saves the open tab in `sessionStorage` key `rs:tabs:<id>`; element needs an `id`.
- Closing the browser tab forgets the choice (that is the sessionStorage behaviour we demonstrate).

**Storage:** sessionStorage `rs:tabs:<id>` = tab id

#### 7.2.6 `rs-accordion`

Panels that open with an animated SVG arrow.

**Covers:** SVG animated

**Attributes**

| Name | Meaning |
| --- | --- |
| `multiple` | boolean; allow several open |
| `open` | on a child item: initially open |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-toggle` | `detail: { index, open }` |

**Behaviour**

- Built on `<details>`/`<summary>` for native keyboard and state; arrow is an inline SVG rotated with CSS transform.
- Panel height animates with the `grid-template-rows` 0fr to 1fr technique or is not animated under reduced motion.

#### 7.2.7 `rs-modal`

Dialog that opens and closes with animation; Esc closes.

**Covers:** JS+HTML5+CSS3

**Attributes**

| Name | Meaning |
| --- | --- |
| `open` | boolean |
| `title` | required |
| `dismissable` | boolean, default true |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-modal-open` | no detail |
| `rs-modal-close` | `detail: { reason: 'esc'\|'backdrop'\|'button'\|'api' }` |

**Behaviour**

- Uses the native `<dialog>` element with `showModal()` and `close()`; focus trap and Esc come from the browser.
- Backdrop styled with `::backdrop`. Backdrop click closes when `dismissable`. The dialog panel uses `--rs-frame-window` (hard 2px shadow).
- Restores focus to the opener on close.

#### 7.2.8 `rs-card`

Boxed content with image and title.

**Covers:** Semantic HTML, SVG basics

**Attributes**

| Name | Meaning |
| --- | --- |
| `heading` | required |
| `image` | URL, optional |
| `alt` | required when `image` is set |
| `level` | heading level 2-4, default 3 |

**Events:** none.

**Behaviour**

- Renders `<article>` with `<h*>`, optional `<figure>`/`<img>` and a slot for body content.
- Decorative corner ornament is an inline SVG using `<symbol>` and `<use>`: a stepped pixel badge in the card's top-left, filled by a `<linearGradient>` whose stops are the `--rs-title-bg` colours (read with `getComputedStyle`), cut by a `<clipPath>`, with an `<feOffset>`/`<feFlood>` filter that draws the hard 2px Ink shadow. This is where the course topics gradients, clip paths and filters are shown. The card uses `--rs-frame-window` (hard 2px shadow).

#### 7.2.9 `rs-tooltip`

Hover and focus bubble with an SVG arrow.

**Covers:** SVG interactivity

**Attributes**

| Name | Meaning |
| --- | --- |
| `text` | required |
| `placement` | `top` (default) \| `bottom` \| `left` \| `right` |

**Events:** none.

**Behaviour**

- Wraps one child. Shows on `pointerenter` and `focusin`, hides on `pointerleave`, `focusout`, and Esc.
- Bubble has `role="tooltip"` and is linked with `aria-describedby`.
- Arrow is an SVG `<polygon>`; bubble flips if it would leave the viewport. The bubble uses `--rs-frame-flat` plus `--rs-shadow-float`, with square corners.

### 7.3 Feedback

#### 7.3.1 `rs-toast`

Slide-in message with an animated icon and optional sound.

**Covers:** SVG animated, audio

**Attributes**

| Name | Meaning |
| --- | --- |
| `type` | `info` \| `success` \| `warning` \| `danger` |
| `duration` | ms, default 4000; 0 = stays |
| `sound` | boolean, default false |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-toast-close` | no detail |

**Behaviour**

- API: `RsToast.show({ message, type, duration })` creates the element; the container has `role="status"` (`alert` for danger).
- Icon is an inline SVG animated on entry. Sound is a short tone from our own `assets/` file or Web Audio oscillator; played only after the user has interacted (autoplay policy) and only when `sound` is set.
- Pauses its timer on hover and focus. The toast uses `--rs-frame-flat` plus `--rs-shadow-float`.

#### 7.3.2 `rs-spinner`

Loader in three versions: SMIL, CSS and JS.

**Covers:** SVG animated (all three methods)

**Attributes**

| Name | Meaning |
| --- | --- |
| `method` | `smil` \| `css` \| `js` (default `css`) |
| `size` | 16 \| 24 \| 32 \| 48 |
| `label` | default `Loading` |

**Events:** none.

**Behaviour**

- Same pixel ring drawn three ways: SMIL `<animateTransform>`, CSS `@keyframes`, and JS `requestAnimationFrame` rotating a `transform` attribute.
- `role="status"` with a visible label word beside the ring. JS version cancels its frame loop on disconnect and when the tab is hidden.
- Under reduced motion all three show a static ring with a pulsing-free fallback.

#### 7.3.3 `rs-progress-ring` ★

Circular progress that animates to a value.

**Covers:** SVG basics (gradients), advanced SVG (clip paths, masks, filters), progress/meter

**Attributes**

| Name | Meaning |
| --- | --- |
| `value` | 0 to `max` |
| `max` | default 100 |
| `size` | px, default 96 |
| `label` | accessible name |
| `show-value` | boolean |

**Events:** none.

**Behaviour**

- 20 square segments are drawn with `createElementNS` around the ring (or a `<circle>` with `stroke-dasharray`/`stroke-dashoffset` cut by a `<clipPath>` into pixel segments). Filled segments are solid `--rs-accent`; empty ones are outlines only (`--rs-line`), so the value reads without colour.
- Flat fills only, as the design system requires: no gradient, no blur filter and no shadow on the ring. A `<mask>` may hatch the empty segments. The SVG gradient and filter course topics are shown by the `rs-card` ornament instead (7.2.8).
- `role="progressbar"` with `aria-valuenow/min/max`.
- Value changes animate with a CSS transition on `stroke-dashoffset`.

#### 7.3.4 `rs-progress-bar`

Linear progress with pixel segments.

**Covers:** SVG animated, progress

**Attributes**

| Name | Meaning |
| --- | --- |
| `value` | 0 to `max` |
| `max` | default 100 |
| `indeterminate` | boolean |
| `label` | accessible name |
| `error` | error message; shows the error state |
| `disabled` | boolean |

**Events:** none.

**Behaviour**

- Segments are an SVG `<pattern>` mask over a filled `<rect>`.
- Has a native `<progress>` inside, visually replaced, to keep native semantics.

### 7.4 Data and graphics

#### 7.4.1 `rs-gauge` ★

Dial with an animated needle.

**Covers:** SVG animated, data-driven SVG, SVG transforms, inline SVG

**Attributes**

| Name | Meaning |
| --- | --- |
| `value` | number |
| `min / max` | defaults 0 / 100 |
| `unit` | text |
| `label` | accessible name |
| `zones` | JSON `[{"to":60,"color":"success"}, …]` using status token names |

**Events:** none.

**Behaviour**

- Tick marks and zones are generated from data with `createElementNS`; needle is a `<g>` rotated with an SVG/CSS `transform`.
- Needle motion: CSS transition on `transform` (`--rs-duration-slow`, `--rs-ease`). The hub is a square. Zones also differ by dash pattern (solid, dashed, dotted) and the dial has LOW and HIGH end labels, so zones are not colour only.
- `role="meter"` with `aria-valuenow/min/max` and a text readout.

#### 7.4.2 `rs-chart-svg`

Bar, line and pie chart built from data, with tooltips.

**Covers:** Data-driven SVG, createElementNS, SVG interactivity

**Attributes**

| Name | Meaning |
| --- | --- |
| `type` | `bar` \| `line` \| `pie` |
| `data` | JSON `[{"label":"A","value":3}]`, or `.data = [...]` property |
| `title` | accessible name |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-chart-select` | `detail: { index, label, value }` |

**Behaviour**

- Built only with `createElementNS`, scales computed in JS; colours from `--rs-series-*`.
- Hover/focus on a mark shows a tooltip; marks are focusable and have `aria-label`.
- A visually hidden `<table>` with the same data is rendered for screen readers.
- Redraws on `rs-theme-change`.

#### 7.4.3 `rs-chart-canvas` ★

Live line chart drawn on a `<canvas>`.

**Covers:** Canvas

**Attributes**

| Name | Meaning |
| --- | --- |
| `max-points` | default 60 |
| `interval` | ms between samples, default 500 |
| `src` | optional; 'random' (default) generates samples, or call `.push(value)` |
| `title` | accessible name |

**Events:** none.

**Behaviour**

- Drawing commands: `beginPath`, `moveTo`, `lineTo`, `stroke`, `fillRect`, `fillText`, `clearRect`; `requestAnimationFrame` redraw only when new data arrived.
- Handles `devicePixelRatio` and resize (`ResizeObserver`).
- Colours read from tokens at draw time; redraw on `rs-theme-change`.
- Has `role="img"` and an `aria-label` with the latest value; pauses when hidden (`IntersectionObserver` or `document.hidden`).

#### 7.4.4 `rs-chart-worker` ★

Chart that aggregates a large dataset in a web worker.

**Covers:** Web workers, Canvas

**Attributes**

| Name | Meaning |
| --- | --- |
| `points` | dataset size, default 200000 |
| `buckets` | default 60 |
| `title` | accessible name |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-chart-ready` | `detail: { ms }` time the worker took |

**Behaviour**

- Worker is created from an inline `Blob` + `URL.createObjectURL`, so it works from `file://` and GitHub Pages without a worker file.
- Main thread sends `{points, buckets}`; worker generates data, aggregates min/avg/max per bucket, posts results back; main draws on canvas.
- Shows a spinner text while the worker runs; the UI stays responsive (a visible counter or animation keeps running).
- Terminates the worker and revokes the Blob URL on disconnect. If `Worker` is unavailable, computes on the main thread and shows a note.

#### 7.4.5 `rs-table`

Sortable table filled from JSON.

**Covers:** fetch + JSON

**Attributes**

| Name | Meaning |
| --- | --- |
| `src` | URL of a JSON array of objects |
| `columns` | optional comma list; default: keys of the first row |
| `sortable` | boolean, default true |
| `caption` | required |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-table-load` | `detail: { rows }` |
| `rs-table-error` | `detail: { message }` |

**Behaviour**

- Loads with `fetch(src)` and `response.json()`; shows a loading row and an error row.
- **file:// fallback.** `fetch` of a local file is blocked when `index.html` is opened from disk. If the fetch fails, the table reads `<script type="application/json" data-for="<id>">` inline JSON instead and notes the fallback in the console.
- Semantic `<table>`, `<caption>`, `<th scope>`; sort buttons inside headers with `aria-sort`.

#### 7.4.6 `rs-live-feed` ★

List of live updates that arrive as events.

**Covers:** Server-sent events, timers

**Attributes**

| Name | Meaning |
| --- | --- |
| `src` | URL of an SSE stream; if absent, runs a built-in simulated feed |
| `max` | items kept, default 20 |
| `interval` | ms for simulated feed, default 2000 |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-feed-item` | `detail: { data, source: 'sse'\|'simulated' }` |
| `rs-feed-status` | `detail: { state: 'open'\|'error'\|'closed' }` |

**Behaviour**

- With `src`: `new EventSource(src)`, `onmessage`, `onopen`, `onerror`. Without: a `setInterval` produces the same event shape, so both paths share one handler.
- Shows connection status text. Closes the `EventSource` / clears the timer on disconnect.
- List is `role="log"` with `aria-live="polite"`; newest item first; pause button.
- `server/feed.js` sends `Access-Control-Allow-Origin: *` so a page from `file://` can connect.

#### 7.4.7 `rs-clock`

Analog SVG clock driven by `Date` and a timer.

**Covers:** Timers, Date, SVG animated

**Attributes**

| Name | Meaning |
| --- | --- |
| `timezone` | IANA name, default local |
| `seconds` | boolean, default true |
| `label` | accessible name |

**Events:** none.

**Behaviour**

- Hands are SVG `<line>` elements rotated by computed angles from `new Date()` every second.
- `<time>` element with the digital time for assistive tech.
- Uses `requestAnimationFrame` or `setInterval` aligned to the next second; cleared on disconnect. Under reduced motion the second hand ticks without sweep.

### 7.5 Interaction and content

#### 7.5.1 `rs-sortable` ★

List where items are dragged to reorder or move between columns.

**Covers:** Drag&Drop, localStorage

**Attributes**

| Name | Meaning |
| --- | --- |
| `group` | string; lists with the same group exchange items |
| `remember` | boolean; save order to localStorage (needs `id`) |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-sort` | `detail: { item, from, to, fromList, toList }` |

**Behaviour**

- Uses the HTML5 Drag and Drop API (`draggable="true"`, `dragstart`, `dragover` with `preventDefault`, `drop`, `dragend`) so the course topic is shown directly.
- Keyboard alternative: focus an item, Space picks it up, arrows move it, Space drops, Esc cancels; announced in an `aria-live` region.
- Saves order as an array of item `data-id` values in `rs:sortable:<id>`.
- A drop indicator line shows where the item will land.

**Storage:** localStorage `rs:sortable:<id>` = JSON `{ "listId": ["itemId", …] }`

#### 7.5.2 `rs-dropzone`

Area where a file is dropped and previewed.

**Covers:** Drag&Drop

**Attributes**

| Name | Meaning |
| --- | --- |
| `accept` | MIME list, e.g. `image/*` |
| `max-size` | bytes, default 2000000 |
| `multiple` | boolean |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-files` | `detail: { files: File[] }` |
| `rs-files-rejected` | `detail: { reasons }` |

**Behaviour**

- Handles `dragenter`, `dragover`, `dragleave`, `drop` with `DataTransfer.files`; also a hidden `<input type="file">` opened by click/Enter for keyboard users.
- Image preview via `URL.createObjectURL`, revoked when replaced; text files show the first 200 characters via `FileReader`.

#### 7.5.3 `rs-draggable-svg`

SVG shapes that can be dragged inside an SVG canvas.

**Covers:** SVG interactivity, drag handlers

**Attributes**

| Name | Meaning |
| --- | --- |
| `width / height` | SVG size |
| `shapes` | JSON `[{type:'rect',x,y,w,h,color}]`, or child `<rect>`/`<circle>` elements |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-shape-move` | `detail: { index, x, y }` |

**Behaviour**

- Pointer Events on the shapes; coordinates converted with `svg.getScreenCTM().inverse()` and `DOMPoint` so scaling and `viewBox` do not break dragging.
- Shapes are focusable; arrow keys move by 8 units (one grid step).
- Dragged shape is moved to the end of the SVG so it draws on top.

#### 7.5.4 `rs-editable` ★

Text that is edited in place, with an edit-mode toggle.

**Covers:** Editable elements

**Attributes**

| Name | Meaning |
| --- | --- |
| `value` | text |
| `multiline` | boolean |
| `mode` | `view` (default) \| `edit` |
| `remember` | boolean, needs `id`; saves to localStorage `rs:editable:<id>` |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-edit-start` | no detail |
| `rs-edit-commit` | `detail: { value }` |
| `rs-edit-cancel` | no detail |

**Behaviour**

- Uses the `contenteditable="plaintext-only"` attribute (fallback `true` with paste sanitised by an `input` handler) toggled by a mode button.
- Enter commits (single line), Esc cancels and restores the old text, blur commits.
- Shows a visible edit-mode indicator (text label plus inverse look) and sets `aria-label`.

**Storage:** localStorage `rs:editable:<id>`

#### 7.5.5 `rs-media-player` ★

Audio and video player with custom retro controls.

**Covers:** Audio and video

**Attributes**

| Name | Meaning |
| --- | --- |
| `src` | URL |
| `type` | `audio` \| `video` (default: guessed from extension) |
| `poster` | URL for video |
| `loop / muted` | booleans |
| `picker` | boolean, default true (`"false"` hides it): folder button that opens a local audio or video file |
| `resizable` | boolean, default true (`"false"` hides it): Win98 grip to resize the player |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-play` | no detail |
| `rs-pause` | no detail |
| `rs-ended` | no detail |

**Behaviour**

- Wraps native `<audio>` or `<video>` (with `<source>` and `<track>` when given) and hides native controls (`controls` removed).
- Controls: play/pause, seek (`input type=range` bound to `currentTime`), time readout, volume, mute, fullscreen (video, `requestFullscreen`).
- Listens to `timeupdate`, `loadedmetadata`, `ended`, `error`; shows an error message if the file cannot play.
- Keyboard: Space play/pause, arrows seek 5s, M mute. Never autoplays.
- Folder button: a hidden `<input type="file" accept="audio/*,video/*">`; the picked file plays through `URL.createObjectURL` (never uploaded) and `type` follows the file.
- Resize grip (bottom-right): pointer drag or arrow keys on the focused grip; the video scales to fit.
- Uses media files we recorded ourselves, in `assets/` (see asset issue).

#### 7.5.6 `rs-location-card` ★

'You are here' card with an animated pin and a fallback.

**Covers:** Geolocation, SVG animated

**Attributes**

| Name | Meaning |
| --- | --- |
| `auto` | boolean; ask for position on load (default false: waits for a button press) |
| `high-accuracy` | boolean |
| `fallback` | text shown when position is unavailable |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-location` | `detail: { lat, lon, accuracy }` |
| `rs-location-error` | `detail: { code, message }` |

**Behaviour**

- Calls `navigator.geolocation.getCurrentPosition` only after a user action by default.
- Handles all three error codes (permission denied, position unavailable, timeout) with different messages, and the case where `navigator.geolocation` is missing or the context is insecure.
- Pin is an animated SVG (bounces with CSS); shows coordinates rounded to 4 decimals and accuracy in metres. No map tiles, no third-party calls.
- On `file://` browsers may refuse; the fallback message says to use the hosted (HTTPS) version.

#### 7.5.7 `rs-terminal`

Command-line style box that runs a few commands.

**Covers:** Editable elements, fetch

**Attributes**

| Name | Meaning |
| --- | --- |
| `prompt` | default `C:\>` |
| `welcome` | text printed at start |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-command` | `detail: { command, output }` |

**Behaviour**

- Input line is a `contenteditable` span; Enter runs the command; Up/Down browse history (array in memory).
- Built-in commands: `help`, `clear`, `theme <name>` (lists the installed themes; only win98 ships), `date`, `echo <text>`, `fetch <url>` (prints status and the first 200 characters).
- Output container is `role="log"`. Unknown command prints an error line.
- `fetch` only runs `https:` URLs and shows CORS or network errors in plain text.

### 7.6 Theme and system

#### 7.6.1 `rs-theme-switch` ★

Selects the theme and saves the choice. Only `win98` ships, so by default it lists one entry and changes nothing visible; it is kept so a custom theme can be added with one attribute.

**Covers:** localStorage, CSS3+JS

**Attributes**

| Name | Meaning |
| --- | --- |
| `themes` | comma list, default `win98` |
| `target` | CSS selector of the element that gets `data-theme`, default `html` |
| `variant` | `select` (default) \| `buttons` |

**Events** (all `CustomEvent`, bubbling, `detail` as shown)

| Event | Detail |
| --- | --- |
| `rs-theme-change` | `detail: { theme }`, dispatched on `document` |

**Behaviour**

- Sets `data-theme` on the target; saves to `localStorage` key `rs:theme`; reads it on load.
- If nothing is saved, or the saved name is not in `themes`, uses the first entry of `themes` (`win98`). `prefers-color-scheme` is ignored while only one theme exists.
- Applies the saved theme as early as possible: a one-line inline script in `<head>` is documented in the README to avoid a flash.
- Also supports `?theme=name` in the URL for demos (query beats storage); a name not in `themes` is ignored with one `console.warn`.

**Storage:** localStorage `rs:theme` = theme name

#### 7.6.2 `rs-icon` ★

Icon from one SVG sprite, referenced by name.

**Covers:** `<use>`/`<symbol>`, advanced SVG

**Attributes**

| Name | Meaning |
| --- | --- |
| `name` | required; one of the sprite names |
| `size` | `16` (default) \| `24` \| `32` |
| `label` | if set, `role="img"` + `aria-label`; otherwise `aria-hidden="true"` |

**Events:** none.

**Behaviour**

- The sprite is a JS string inside `rs-icon.js` injected once as a hidden `<svg><symbol id="rs-i-…">` block at the start of `<body>`. Reason: an external `sprite.svg#id` reference is blocked on `file://` and cannot cross shadow roots.
- Every icon is drawn on a 16x16 `viewBox`, `shape-rendering="crispEdges"`, `currentColor` only.
- Unknown name renders a visible placeholder square and logs one warning.


### 7.7 Course Coverage Check

Items marked ✱ are covered by at least one ★ core component, so M1 alone demonstrates them.

| Course item | Covered by | ✱ |
| --- | --- | --- |
| Semantic HTML5 | All components, rs-navbar, rs-card | ✱ |
| Canvas | rs-chart-canvas, rs-chart-worker | ✱ |
| Drag&Drop | rs-sortable, rs-window, rs-dropzone | ✱ |
| JS + HTML5 + CSS3 together | rs-theme-switch, rs-window, rs-modal | ✱ |
| New form elements | rs-input, rs-slider, rs-select, rs-date-picker, rs-color-picker | ✱ |
| Editable elements | rs-editable, rs-terminal | ✱ |
| History API | rs-router, rs-navbar | ✱ |
| Audio and video | rs-media-player, rs-toast | ✱ |
| Web storage and sessions | rs-switch, rs-theme-switch, rs-tabs | ✱ |
| SVG basics | rs-icon-button, rs-progress-ring, rs-card | ✱ |
| Advanced SVG (clip paths, masks, filters, transforms, use/symbol) | rs-icon, rs-progress-ring, rs-checkbox, rs-gauge | ✱ |
| SVG inline in HTML5 | rs-icon-button, rs-gauge | ✱ |
| Animated SVG (explicitly required) | rs-icon-button, rs-switch, rs-gauge, rs-spinner | ✱ |
| Geolocation | rs-location-card | ✱ |
| Web workers | rs-chart-worker | ✱ |
| Server-sent events | rs-live-feed | ✱ |
| SVG animation methods (SMIL, CSS, rAF) | rs-spinner, rs-icon-button | ✱ |
| createElementNS | rs-icon-button, rs-chart-svg, rs-gauge | ✱ |
| SVG interactivity | rs-button, rs-rating, rs-tooltip, rs-draggable-svg, rs-chart-svg | ✱ |
| Data-driven SVG | rs-gauge, rs-chart-svg | ✱ |
| fetch + JSON | rs-table, rs-terminal |  |
| Timers and Date | rs-clock, rs-taskbar, rs-live-feed | ✱ |
| Modern ES6 | All components | ✱ |

---

## 8. Demo & Docs Site

`index.html` is built with RetroStack itself (it is the best test of the framework).

| Route (hash) | Content |
| --- | --- |
| `#/` | Intro, what RetroStack is, theme switch |
| `#/components/buttons` | Buttons and inputs |
| `#/components/layout` | Layout and navigation |
| `#/components/feedback` | Feedback |
| `#/components/data` | Data and graphics |
| `#/components/interaction` | Interaction and content |
| `#/usage` | Copy-paste instructions, custom theme, offline and online run |
| `#/coverage` | Course checklist with the component that demonstrates each item |

Per component, the page shows: a live example, the attribute and event table, the code to copy, and a "view source" link. Layout uses `rs-navbar`, `rs-router`, `rs-window`, `rs-taskbar`, `rs-theme-switch`, `rs-tabs`, `rs-card`. `<main>` holds the routed sections; the page has one `<h1>` per route.

---

## 9. States & Fallbacks

| Situation | Treatment |
| --- | --- |
| Component loading data (`rs-table`, `rs-live-feed`, worker) | Visible text status (`Loading…`) with `role="status"` |
| Empty data | A text row: "No data." never a blank box |
| Error (fetch fails, file cannot play, worker fails) | Text message in `--rs-danger` with an icon or prefix word (`Error:`), element still usable otherwise |
| Missing browser feature (`Worker`, `geolocation`, `EventSource`, `dialog`) | Documented fallback or visible message, one `console.warn`, no uncaught exception |
| Missing required attribute (`label`, `alt`) | `console.warn` naming the component and attribute; render a visible placeholder text |
| Missing storage | Component works without persistence |
| Disabled | Per design-system §9; no hover or press, `aria-disabled` or native `disabled` |
| Reduced motion | End state shown immediately |
| Unknown attribute value | Documented default + one `console.warn` |

---

## 10. Asset Inventory

| # | Asset | Format | Made how | Used by |
| --- | --- | --- | --- | --- |
| 1 | Icon sprite (32 icons, 16×16) | Inline SVG in `rs-icon.js` | Drawn by us | `rs-icon` |
| 2 | Sound effects (click, success, error) | `.wav`, under 20 KB each | Recorded by us | `rs-toast`, demo |
| 3 | Audio clip (about 20 s) | `.ogg`, `.mp3` or `.wav` | Recorded by us | `rs-media-player` demo |
| 4 | Video clip (about 8 s, 320×240) | `.webm` or `.mp4` | Recorded by us (camera or screen recording) | `rs-media-player` demo |
| 5 | Sample data | `.json` (plus inline copy) | Written by us | `rs-table`, `rs-terminal` |
| 6 | Favicon | SVG | Drawn by us | `index.html` |

No images from third parties, no logos, no external CDNs, no external requests at runtime.

---

## 11. Out of Scope for v1

- Frameworks, libraries, bundlers, npm dependencies, TypeScript, build steps. (RetroStack itself is published on npm as plain files.)
- Shadow DOM and encapsulated styles.
- ES modules (`import`/`export`).
- A dark/light variant of win98, and any style other than win98 (nes and dos were removed on 2026-12-04).
- Right-to-left layouts, localisation (English UI text only).
- Server-side code other than the optional `feed.js`.
- Automated test frameworks (manual checklist instead).
- Map tiles or any third-party API call.
- Mobile-specific gestures beyond what Pointer Events give for free.
- Components not in Section 7.

---

## 12. Open Decisions

Settled on 2026-12-07: media files are recorded by the team (no generated media, no third-party media such as YouTube).

Settled on 2026-12-04: Tahoma system font is acceptable; utility hues (green, amber) stay; hover on coloured buttons stays an underline; the theme switch is an empty placeholder (win98 only, no light/dark); the card ornament carries the SVG gradient and filter topics.

1. **Flat vs per-component folders.** v1 uses a flat `components/`. Change only if the teacher requires folders.
2. **Team split and issue owners.** Assign owners in the GitHub issues (suggest: balance ★ components so every student owns at least two).
3. **Presentation format.** Order of components shown live and who presents which (Section 13).

---

## 13. Plan & Workflow

### 13.1 Milestones

| Milestone | Due | Contents |
| --- | --- | --- |
| **M0 Foundation** | Sat 2026-12-05 | Repo, base CSS and themes in place, `_template.js`, demo site shell, GitHub Pages on |
| **M1 Core ★** | Tue 2026-12-08 | The 18 ★ components working in win98, listed on the demo site |
| **M2 Release** | Wed 2026-12-09 (deadline) | README, coverage page, offline and online checks, presentation rehearsal |
| **M3 Remaining components** | Tue 2027-01-12 | The 23 non-★ components, polish, accessibility pass (final course deadline 2027-01-19) |

M0 and M1 are tight (five days). If time runs short, M1 may drop `rs-chart-worker` last, because it depends on `rs-chart-canvas`.

### 13.2 Workflow

1. Take an issue, assign yourself, create a branch `feat/rs-name`.
2. Copy `components/_template.js`, implement exactly what the issue and Section 7 say.
3. Add the component to the demo site in its category page.
4. Run the checks in 13.3; tick the issue checklist.
5. Open a pull request linking the issue; another team member reviews and **must be able to explain the code**.
6. Merge to `main`; GitHub Pages deploys.

Branches, commit messages and review rules for AI agents are in `AGENTS.md`.

### 13.3 Definition of Done (per component)

- [ ] Behaviour and API match Section 7 exactly (attributes, events, storage keys).
- [ ] Follows Section 5 (light DOM, style injection, lifecycle, cleanup).
- [ ] Looks right in `win98`: square corners, bevel on controls, hard 2px shadow only on floating things; no hex colours in the file.
- [ ] Works opened from disk (`file://`) and over HTTPS, or the documented fallback shows.
- [ ] Keyboard and screen-reader basics work (Section 5.5); reduced motion respected.
- [ ] Browser console is clean (no errors, no unexpected warnings) on the demo page.
- [ ] Added to the demo site with an example, attribute table and copyable code.
- [ ] The owner can explain every line and change it live.

_End of document._
