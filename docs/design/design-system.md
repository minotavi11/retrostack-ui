# RetroStack — Design System

| Field | Value |
| --- | --- |
| **Product** | RetroStack |
| **Document type** | Design system (visual source of truth) |
| **Audience** | Team members, AI coding agents |
| **Status** | Palette decided by the team. **One shipped style: win98** (decided 2026-12-04; nes and dos are removed). Phase 1 and Phase 2 values are verified by script. Change only through an issue labelled `design`. |
| **Date** | 2026-12-04 |

> **Precedence.** Visual details (colours, fonts, sizes, frames, shadows, states): this document wins.
> Behaviour, attributes, events, file layout: `technical-documentation.md` wins.
> The CSS files (`retrostack.css`, `themes/win98.css`) are the implementation of this document. If they disagree, fix the CSS or open an issue; never guess.
> Live preview of every token and all 41 components (Phase 1 and 2): open `docs/design/preview.html` in a browser.

## Table of Contents

1. [Decisions at a glance](#1-decisions-at-a-glance)
2. [How theming works](#2-how-theming-works)
3. [Token reference](#3-token-reference)
4. [Theme: win98](#4-theme-win98)
5. [Shadow and shape](#5-shadow-and-shape)
6. [Removed styles (nes, dos)](#6-removed-styles-nes-dos)
7. [Typography](#7-typography)
8. [Spacing, sizes, stacking](#8-spacing-sizes-stacking)
9. [Frames and states](#9-frames-and-states)
10. [Motion](#10-motion)
11. [Icons and graphics](#11-icons-and-graphics)
12. [Accessibility](#12-accessibility)
13. [Making a custom theme](#13-making-a-custom-theme)
14. [Open design decisions](#14-open-design-decisions)

---

## 1. Decisions at a glance

| Topic | Decision | Reason |
| --- | --- | --- |
| Brand palette | **One palette for everything**: Red `#E62727`, Cream `#F3F2EC`, Grey `#DCDCDC`, Teal `#1E93AB`, plus Ink `#111111` and White | Chosen by the team; gives RetroStack one recognisable identity |
| Style | **win98 only.** Grey bevelled desktop on a Teal page. nes and dos are dropped | One clear era, less to build and explain |
| Corners | **Square everywhere** (`--rs-radius: 0`). No rounded corners on any control, window, field, thumb or icon. Round things are drawn as stepped pixel shapes | Retro, pixel-simple |
| Edges | Four layered 1px lines per edge (dark, light, shadow, highlight), supplied as complete `box-shadow` tokens | Components never draw bevels themselves |
| Shadow | A **hard 2px Ink offset shadow, no blur**, under everything that floats: windows, cards, modals, menus, tooltips, toasts. Controls get the bevel only | Classic Windows 98 depth, drawable with one `box-shadow` |
| Theme mechanism | CSS custom variables prefixed `--rs-`, set under `[data-theme="win98"]` | One attribute still switches everything; a custom theme is possible later, only win98 ships |
| Colours | Hex values defined once in the theme file; components use tokens only | No hex in component code |
| Status colours | `danger` = deep Red, `info` = deep Teal (from the palette); `success` (green) and `warning` (amber) are **two utility hues added** because the palette has neither. Muted, tuned to sit with the palette | Needed for toasts, gauge zones, validation |
| Red / Teal tuning | Where text sits on Red or Teal the fill is darkened a few percent (Red `#E42424`, Teal `#177489`) so white text reaches 4.5:1 | The pure brand values just miss WCAG AA (4.48 and 3.61) |
| Font | System sans stack: Tahoma, "MS Sans Serif", Verdana, "DejaVu Sans", Arial. **No font files are shipped** | Works offline, no licences, no bundled assets |
| Spacing | 4px base unit, six steps | Matches the pixel grid |
| Motion | Short and smooth (`ease-out`, 80 / 160 / 320 ms); respects `prefers-reduced-motion` | Light-weight, accessible |
| Icons | One own-drawn sprite on a 16×16 grid, `currentColor`, `shape-rendering: crispEdges`, square corners | One sprite, own work |
| Component DOM | **Light DOM** (no shadow DOM) | `<use href="#id">`, forms and contenteditable work without workarounds |
| Contrast | Every text/background pair at least 4.5:1, focus rings and chart marks at least 3:1 | WCAG 2.1 AA, verified (section 12) |

**Correction to the draft README.** The custom-theme example used `--rs-border: 2px`. That name is now `--rs-border-width`. The README snippet must follow the token list in section 3.

---

## 2. How theming works

1. `retrostack.css` defines theme-independent tokens (spacing, z-index), a small reset and base styles driven by tokens.
2. `themes/win98.css` defines every theme-dependent token under `[data-theme="win98"]`.
3. `<html data-theme="win98">` activates the theme. A container such as `<div data-theme="win98">` activates it only inside it (used by the preview page).
4. A component's CSS uses `var(--rs-…)` only. It never contains a hex colour, a font name or a hard-coded `box-shadow` bevel.
5. A theme must define **every** token in section 3. A missing token makes components render wrongly, so a theme file is complete or it is wrong.

---

## 3. Token reference

All tokens start with `--rs-`. "Global" tokens are in `retrostack.css`; the rest are set by the theme.

### 3.1 Colour

#### Brand palette and derived shades

| Name | Hex | Role |
| --- | --- | --- |
| Red | `#E62727` | Brand red. Used as marks |
| Red (text-safe fill) | `#E42424` | Red tuned so white text reaches 4.59:1. `accent` |
| Red (deep) | `#B71C1C` | Red as text on Cream and Grey. `danger` |
| Cream | `#F3F2EC` | Brand Cream. Reserved for brand material (cover, docs) |
| Grey | `#DCDCDC` | Surface |
| Grey (shades) | `#EDEDED`, `#8E8E8E`, `#4A4A4A`, `#707070`, `#8A8A8A` | Bevel light, bevel shadow and line, muted text, inactive title end, disabled text |
| Teal | `#1E93AB` | Page background (the "desktop") |
| Teal (deep) | `#177489` | White text reaches 5.39:1. `select-bg`, title bar start, chart series 2 |
| Teal (darker) | `#0E4150`, `#0F6478` | Title gradient end, `info` as text |
| Ink | `#111111` | Text, dark bevel edge, shadow |
| White | `#FFFFFF` | Fields, bevel highlight, text on Red/Teal fills |
| Green (utility) | `#1F6B3F` | `success` |
| Amber (utility) | `#7A5200` | `warning` |

Rules that come from the palette (measured contrast):
- **Red and Teal never touch edge to edge**: their contrast is 1.24:1 and they vibrate. Separate them with Cream, Grey or Ink.
- Red `#E62727` and Teal `#1E93AB` are **not** used as small text on Cream or Grey (4.0 and 3.2 against Cream). Use the deep variants for text.
- Fills of Teal carry **Ink** text, or use Teal (deep) with white text.

#### Token values

| Token | Meaning | win98 |
| --- | --- | --- |
| `bg` | Page background | `#1e93ab` |
| `on-bg` | Text directly on the page | `#111111` |
| `surface` | Face of controls, windows, cards | `#dcdcdc` |
| `surface-alt` | Fields, lists, editors | `#ffffff` |
| `surface-hover` | Hover fill (equal to `surface`: buttons do not change on hover) | `#dcdcdc` |
| `surface-active` | Pressed fill | `#dcdcdc` |
| `on-surface-active` | Text on pressed fill | `#111111` |
| `fg` | Main text | `#111111` |
| `fg-muted` | Hints, captions | `#4a4a4a` |
| `fg-disabled` | Disabled text (exempt from contrast rules) | `#8a8a8a` |
| `accent` | Primary action fill, progress, active state | `#e42424` |
| `accent-fg` | Text on `accent` | `#ffffff` |
| `select-bg` / `select-fg` | Selected item, text selection | `#177489` / `#ffffff` |
| `title-bg` | Title bar (any CSS background) | gradient `#177489 → #0e4150` |
| `title-bg-inactive` | Inactive title bar | gradient `#4a4a4a → #707070` |
| `title-fg` | Title text | `#ffffff` |
| `danger` | Error: text on surface **and** fill under `on-status` | `#b71c1c` |
| `success` | | `#1f6b3f` |
| `warning` | | `#7a5200` |
| `info` | | `#0f6478` |
| `on-status` | Text on a status fill | `#ffffff` |
| `line` | Flat 1px lines, separators | `#8e8e8e` |
| `grid` | Chart grid lines | `#8e8e8e` |
| `series-1` … `series-6` | Chart colours in order | `#e42424 #177489 #111111 #2f7d4f #a86a00 #6b6b66` |

Rules:
- Status colours are never the only signal. A message always has text or an icon as well.
- `series-n` colours are for fills and strokes of data marks, not for text. Charts also need a non-colour cue (marker shape, line pattern or direct label) so series differ without colour.
- `accent` is used sparingly: the primary action and progress/active marks.

### 3.2 Frames, shadow and shape

| Token | Meaning |
| --- | --- |
| `frame-raised` | `box-shadow` for buttons and anything that sticks out |
| `frame-pressed` | `box-shadow` for a pressed or "on" button |
| `frame-inset` | `box-shadow` for fields and anything sunken |
| `frame-flat` | `box-shadow` for a plain 1px outline. Also the disabled frame |
| `frame-tab` | `box-shadow` for a tab: raised on top and sides, open at the bottom so it joins its panel |
| `frame-window` | `box-shadow` for windows, modals, cards. **Includes the hard 2px Ink offset shadow** |
| `frame-outset` | Length (px) the frame paints **outside** the box on every side. win98: 0 |
| `border-width` | Thickness of one frame step: 2px. Use it in layout maths and as the right/bottom margin of anything with a shadow |
| `radius` | Corner radius: 0 |
| `shadow-float` | The same hard shadow on its own (`2px 2px 0 0` Ink), for menus, tooltips and toasts, which sit on a flat or raised frame |

Values in `win98.css`:

```css
--rs-frame-raised:  inset -1px -1px #111111, inset 1px 1px #ffffff, inset -2px -2px #8e8e8e, inset 2px 2px #ededed;
--rs-frame-pressed: inset -1px -1px #ffffff, inset 1px 1px #111111, inset -2px -2px #ededed, inset 2px 2px #8e8e8e;
--rs-frame-inset:   inset -1px -1px #ffffff, inset 1px 1px #8e8e8e, inset -2px -2px #ededed, inset 2px 2px #111111;
--rs-frame-flat:    inset 0 0 0 1px #8e8e8e;
--rs-frame-tab:     inset -1px 0 #111111, inset 1px 1px #ffffff, inset -2px 0 #8e8e8e, inset 2px 2px #ededed;
--rs-frame-window:  inset -1px -1px #111111, inset 1px 1px #ededed, inset -2px -2px #8e8e8e, inset 2px 2px #ffffff, 2px 2px 0 0 #111111;
--rs-shadow-float:  2px 2px 0 0 #111111;
```

Components set `border: 0` and use `box-shadow: var(--rs-frame-…)` for every edge. Content padding must account for `border-width`.

### 3.3 Typography, size, motion, focus

| Token | win98 |
| --- | --- |
| `font` | Tahoma, "MS Sans Serif", Verdana, "DejaVu Sans", Arial, sans-serif |
| `font-heading` | = `font` |
| `font-mono` | "Courier New", Courier, monospace |
| `text-sm` / `md` / `lg` / `xl` / `2xl` | 11 / 12 / 14 / 18 / 24 px |
| `leading` | 1.3 |
| `letter-spacing` | 0 |
| `heading-weight` | 700 |
| `heading-transform` | none |
| `control-h` | 28px |
| `duration-fast` / `normal` / `slow` | 80 / 160 / 320 ms |
| `ease` | `ease-out` |
| `focus-outline` | `1px dotted #111111` |
| `focus-offset` | -4px (the ring is drawn inside the control) |
| `text-shadow-disabled` | `1px 1px 0 #fff` (embossed) |

### 3.4 Global tokens (`retrostack.css`)

| Token | Value |
| --- | --- |
| `space-1` … `space-6` | 4, 8, 12, 16, 24, 32 px |
| `z-sticky` | 10 |
| `z-window` | 100 (windows raise themselves to 100 + n) |
| `z-menu` | 500 |
| `z-modal` | 1000 |
| `z-toast` | 1100 |
| `z-tooltip` | 1200 |

---

## 4. Theme: win98

Grey bevelled windows and buttons. Surfaces are Grey `#dcdcdc`; the page is the Teal "desktop" `#1e93ab` with Ink text. Bevels are four layered inset shadows built from highlight `#ffffff`, light `#ededed`, shadow `#8e8e8e` and dark `#111111`. Title bars use a left-to-right gradient from Teal (deep) to a darker teal; it is the only gradient in the system. The primary button is Red, selection is Teal (deep). Buttons do not change on hover; they change when pressed (frame inverts). Disabled text is grey with a white embossed shadow. Focus is a 1px dotted Ink line inside the control.

## 5. Shadow and shape

- **Square corners only.** `--rs-radius` is 0. Every control, window, field, slider thumb, ring segment and icon is drawn with straight edges. Shapes that would be round are drawn as stepped octagons (icons) or squares (gauge hub). The two shapes that are round by definition, the gauge dial and the progress ring, are built from straight segments or dashed arcs and never have a rounded box.
- **The pixel shadow.** Windows, cards, modals, menus, tooltips and toasts cast a hard 2px Ink shadow to the lower right, no blur, no spread. It is part of `frame-window`; menus, tooltips and toasts use `frame-flat` or `frame-raised` plus `shadow-float`. Because it paints 2px outside the box, leave `var(--rs-border-width)` of margin on the right and bottom of floating things.
- Controls (buttons, fields, switches, sliders) get the bevel only, no shadow.
- No other shadow exists. No blur, no glow, no inner glow.

## 6. Removed styles (nes, dos)

The nes (8-bit pixel frames, Press Start 2P) and dos (terminal, VT323) styles were part of the first plan. On 2026-12-04 the team decided to ship **win98 only**. Their tokens, fonts and rules are deleted from this document, the CSS and the preview. The two bundled font files and their licence texts are removed from `assets/fonts/`. Section numbers stay as they were so existing issue references still work.

## 7. Typography

- The font is a **system stack**: we reference a font installed on the user's machine, we do not ship it. On Linux/Android the stack falls back to DejaVu Sans / Arial.
- Use the `text-*` tokens, never arbitrary sizes. Body text is `text-md` (12px). Captions and hints `text-sm`. Window titles `text-md` with `heading-weight` (bold).
- Terminal and table use `--rs-font-mono`.
- Maximum comfortable line length is about 60 characters.

## 8. Spacing, sizes, stacking

- All padding, margin and gap values use `--rs-space-*`. Exceptions: `0`, and values derived from `--rs-border-width` / `--rs-control-h`.
- Interactive targets are at least `--rs-control-h` high (28px), at least 24px wide.
- Default control padding: `0 var(--rs-space-4)`. Default gap between related controls: `var(--rs-space-2)`; between groups `var(--rs-space-4)`.
- Z-index values come only from the `--rs-z-*` tokens.

## 9. Frames and states

State matrix for a typical control. Every state must be distinguishable **without colour alone**.

| State | win98 |
| --- | --- |
| Default | `frame-raised`, `surface` |
| Hover | no change (primary and danger underline their label) |
| Pressed / on | `frame-pressed` |
| Focus-visible | dotted line inside |
| Disabled | `frame-flat`, grey embossed text, no hover/press |
| Invalid | `danger` outline + icon + `danger` text message below; message text required |
| Selected (list item, tab) | `select-bg` / `select-fg`, plus a check mark where there is room |
| Field | `frame-inset`, `surface-alt` |

Panels (window, modal, card) use `frame-window` on `surface` (this includes the 2px shadow). A title bar uses `title-bg` / `title-fg`; an inactive window uses `title-bg-inactive`, a flat frame on its title buttons and the word "(inactive)".

## 10. Motion

- Durations and easing come from `--rs-duration-*` and `--rs-ease`. CSS animations use the tokens directly. JS and SMIL read them once with `getComputedStyle(el).getPropertyValue('--rs-duration-normal')` and convert to a number.
- Under `prefers-reduced-motion: reduce`, CSS animation and transition are shortened to ~0 by `retrostack.css`. Components that animate with JS (`requestAnimationFrame`) or SMIL must check `matchMedia('(prefers-reduced-motion: reduce)').matches` and jump to the end state instead.
- Nothing flashes more than 3 times per second.
- Loops (spinner, blink) stop when the element is hidden or removed.

## 11. Icons and graphics

- One sprite, drawn by us on a **16×16 grid**, 2px strokes or filled pixel blocks, `shape-rendering="crispEdges"`, colours only `currentColor`. **Square corners:** no circles or arcs in the sprite; round shapes are stepped octagons.
- Icons are referenced by name through `<rs-icon name="…">` which renders `<svg><use href="#rs-i-name"/></svg>`.
- Icon sizes: 16 (default), 24, 32. Always whole multiples of 16.
- Icon-only buttons need an `aria-label`.
- Initial icon set (32): `close minimize maximize restore menu play pause stop volume mute check plus minus chevron-up chevron-down chevron-left chevron-right star star-fill pin clock folder file warning info error success search gear calendar upload grip`.
- Canvas and SVG charts take colours from tokens at draw time: `getComputedStyle(el).getPropertyValue('--rs-series-1')`, and redraw on the `rs-theme-change` event.
- No Microsoft or other third-party logos, icons, sounds or artwork. Shapes are our own.

## 12. Accessibility

Verified by script on the real CSS values (computed styles, not the design notes) on 2026-12-04 (50 pairs, 0 failures; the preview page repeats the check live). All pairs pass: text pairs at least 4.5:1 (the lowest is white on `accent` at 4.59), the focus ring at least 3:1 against every surface and the accent fill, chart series at least 3:1 against `surface` and `surface-alt`.

Pairs checked: `fg`/`surface`, `fg`/`surface-alt`, `fg`/`surface-hover`, `fg-muted`/both surfaces, `on-bg`/`bg`, `accent-fg`/`accent`, `select-fg`/`select-bg`, `on-surface-active`/`surface-active`, `title-fg`/both title ends and both inactive ends, each status colour as text on both surfaces and as a fill under `on-status`, the focus ring against `bg`, both surfaces, `surface-hover` and `accent`, and `series-1…6` on both surfaces. A custom theme must pass the same pairs.

Rules for components:
- Keyboard: everything clickable is reachable with Tab and activated with Enter/Space. Composite widgets (tabs, radio group, listbox, menu) use arrow keys.
- Use native elements first (`<button>`, `<input>`, `<dialog>`, `<details>`, `<progress>`, `<meter>`, `<output>`); add ARIA only where no native element exists.
- Every custom control exposes a role, an accessible name and its state (`aria-checked`, `aria-expanded`, `aria-valuenow`, …).
- Never remove the focus outline. Never rely on colour alone.
- Respect `prefers-reduced-motion` (section 10).

## 13. Making a custom theme

Only win98 ships. A custom theme is still possible:

1. Copy `themes/win98.css`, rename the file and the selector: `[data-theme="mytheme"]`.
2. Change values. Keep **all** tokens from section 3 and keep `--rs-radius` at 0 unless the team decides otherwise.
3. Run the contrast checks: text on every surface at least 4.5:1, focus ring at least 3:1.
4. Add the name to `<rs-theme-switch themes="win98,mytheme">` and check it in `docs/design/preview.html`.

## 14. Phase 2 components (23)

All use the Phase 1 tokens and frames. No new token, no new colour. Shared rules: tokens only, no state by colour alone, square corners, hard 2px shadow only on windows, cards, modals, menus, tooltips and toasts.

| Component | Visual rules |
| --- | --- |
| Checkbox | 20px inset box. Checked: a 2px check that draws itself (stroke-dashoffset, 160 ms). Mixed: a dash. Invalid: 2px danger outline plus message. |
| Radio | Same 20px square box. Selected: a stepped octagon dot scales in (160 ms). Groups by `name`. |
| Textarea | Field frame, 88px high, live counter `n / max` in the mono font; over the limit the counter turns danger and an error message with icon appears. |
| Select | Field with chevron; list in a pop-up (flat frame plus float shadow). Typed letters are underlined in the matches, the highlighted row has the selection fill and `>`. |
| Date picker | Field with calendar icon; pop-up month grid. Selected day: pressed frame, selection fill and `*`; today underlined; disabled days grey. |
| Colour picker | Field with swatch and token name; pop-up of 8 token swatches. Selected swatch: pressed frame and a check box on top. |
| Rating | 5 stars. Filled stars are accent, drawn as filled shapes; a number `n / 5` is always shown. Hover preview gets a flat frame. |
| Navbar | Phase 1 menu bar plus a drop-down (raised frame plus float shadow). Current page: pressed frame and `>`. |
| Taskbar | Raised bar: Start button, one button per window (active one pressed, bold), clock in an inset box. Long labels get an ellipsis. |
| Tabs | Selected tab is taller, joined to the panel, bold and marked with `>`. Disabled tab grey. |
| Accordion | Raised header buttons with a stepped arrow that turns 90 degrees (160 ms). Open: pressed header, inset panel. |
| Modal | Window frame on a dither backdrop (2px Ink checker, 25 % cover, no blur, no transparency). Opens with a 12px slide in 160 ms, closes in 80 ms. Esc and the close button close it. |
| Card | Window frame, SVG picture slot, title, text. Corner ornament: SVG with a gradient built from the title-bar colours, a clip path and a hard-offset filter. Hover underlines the title. |
| Tooltip | Surface-alt bubble, flat frame plus float shadow, stepped SVG arrow; top, bottom and right placements. Shows on hover and focus. |
| Toast | Surface-alt box with a status block (icon in on-status colour), a bold word (Info, Done, Warning, Error), countdown bar of pixel segments, close and sound buttons. Slides in 320 ms. |
| Spinner | Ring of eight square cells with a three-cell snake (Ink, muted, line) moving in 100 ms steps. Three builds: SMIL, CSS, JS; always a word beside it. |
| Progress bar | 20 pixel segments in an inset track, plus a number, a state word and an icon (done: green and check; error: red and Error:). |
| Chart svg | Bar, line, pie. Series tokens only, with patterns (solid, hatch, dots, lines), marker shapes (square, diamond, triangle) and direct labels. Pie slices are 16-gon polygons. Hover: Ink outline and tooltip; focus: dashed outline. |
| Table | Mono font. Header buttons: sorted column has a pressed frame and an arrow. Row hover `>`; selected row selection fill and `*`. Loading, empty and error messages with icon and text. |
| Clock | Octagon face, square ticks, numerals 12 / 3 / 6 / 9, hour 5px, minute 3px, second 1px accent. Digital readout beside it. |
| Dropzone | Dashed 2px outline (the only dashed edge). Over: pressed frame, solid outline. Dropped: preview box, name, size, remove. Error: danger outline, icon, text. |
| Draggable svg | Shapes with a 2px Ink stroke on an 8px snap grid. Hover: dashed edge. Dragging: lifted with the hard shadow. Focus: dotted ring; arrow keys move. Locked: flat and grey with the word locked. |
| Terminal | Inverse video: surface-alt text on Ink, mono font. Errors are an inverted line starting with Error:. Block caret blinks in 1 s steps; hollow when unfocused. Focus ring is drawn on the window padding. |

Decisions in Phase 2: the radio dot, clock face and pie are drawn with straight edges, so nothing is round. The dither backdrop uses a hard-stop `conic-gradient` as a pattern; replace it with a flat Ink or Grey cover if the no-gradient rule must be literal.

## 15. Decisions

Settled on 2026-12-04 (user answers after Phase 1):

1. **Utility hues:** green (`success`) and amber (`warning`) stay.
2. **Red and Teal tuning:** `accent` is Red `#E42424` and `select-bg` is deep Teal `#177489`.
3. **"Tahoma" in the stack:** acceptable (system font, no file shipped).
4. **Hover on coloured buttons:** primary and danger underline their label; no new token.
5. **Theme switch:** an empty placeholder. `rs-theme-switch` lists win98 only and does nothing visible; it exists so a custom theme can be added later. No light/dark mode.
6. **Course topics (SVG gradient, filter):** shown by the `rs-card` corner ornament: a title-bar gradient (made from `--rs-title-bg` colours, so the gradient rule still holds) and a hard 2px offset filter. The progress ring stays flat.

Still open:

7. **Shadow margin.** The 2px shadow paints outside the box on the right and bottom. If layout surprises appear, move it into a wrapper element.

_End of document._
