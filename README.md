# RetroStack

A UI component framework with a retro look, written in raw HTML, CSS, JavaScript and SVG. Copy the files or install from npm. No libraries, no build step.

Made for the course _Aplicații Informatice și Tehnologii Integrate_ (Master IE, Universitatea Româno-Americană).

- [1. Intro](#1-intro)
- [2. Tasklist](#2-tasklist)
- [3. Components](#3-components)
- [4. Usage](#4-usage)
- [5. Inspiration](#5-inspiration)

---

## 1. Intro

### What is it?

RetroStack is a small set of UI components (buttons, switches, gauges, windows, charts and so on) with a retro look. It follows the **copy-paste** idea used by shadcn/ui and gluestack-ui: you can copy the component you need into your project and edit it freely. It is also published on npm, so you can install it as a package instead. Each component is meant to be short enough to read in one sitting.

### How will it be made?

- **Raw technologies only.** HTML5, CSS3, JavaScript and SVG. No frameworks, no libraries, no bundler, no npm dependencies. The package on npm ships these plain files as they are.
- **Web Components.** Every component is a custom element with an `rs-` prefix, for example `<rs-button>` or `<rs-gauge>`.
- **One file per component.** Each component is a single `.js` file that defines the element and carries its own CSS. Copy the file, add one `<script>` tag, use the tag.
- **Themes through CSS variables.** Colors, borders, fonts, spacing and shadows are variables. A theme is one small CSS file that sets those variables. Switching theme is one attribute: `<html data-theme="win98">`.
- **One retro theme.** `win98`: grey bevelled windows and buttons on a teal page. Other themes can be added as one CSS file each.
- **SVG-first graphics.** Icons, gauges, rings, loaders and toggles are inline SVG, animated with SMIL, CSS and JavaScript.
- **Static hosting.** The whole project is static files, so it runs from a GitHub Pages site and also offline by opening `index.html`. Component scripts are classic `<script>` tags (not ES modules), so nothing needs a local server.
- **Readable on purpose.** Each of us must explain every line of the code live and change it on request, so we keep the code small and plain.
- **Own work only.** CSS, icons and sounds are drawn or written by us. No Microsoft or Nintendo logos, icons or sound files.

### Folder structure

```
retrostack/
  index.html            demo and docs site, built with RetroStack itself
  retrostack.css        reset, base styles, CSS variable names
  themes/
    win98.css
  components/
    rs-button.js
    rs-icon-button.js
    rs-gauge.js
    ...
  assets/               audio, video and sample data for the demo site
  server/
    feed.js             optional Node script for the live feed (see Usage)
  docs/                 technical documentation, design system, issues, AGENTS.md
  README.md
```

---

## 2. Tasklist

What the framework must cover. Source: the teacher's slides from the 17 November 2026 course and the official course sheet.

Ticked = covered by a component whose code is written (browser check still pending).

**Deadline:** 9 December 2026. The course's own final deadline is 19 January 2027.

### Project rules

- [ ] Based on HTML5, CSS3, JS and SVG.
- [ ] Contains technical elements from all courses of the semester (the list below).
- [ ] Presented individually by each student.
- [ ] Source code accessible offline and online.
- [ ] Each student can explain every code section.
- [ ] Each student can change the code live so the change shows in the app.

### Confirmed items (from the course schedule)

- [x] Semantic HTML5 elements, no abandoned elements
- [x] Canvas (drawing commands)
- [x] Drag&Drop
- [x] JS + HTML5 + CSS3 working together
- [x] New HTML5 form elements, used well
- [x] Editable elements (`contenteditable`) and editing modes
- [x] History API (`pushState`, `popstate`)
- [x] Audio and video
- [x] Web storage (`localStorage`, `sessionStorage`) and sessions
- [x] SVG basics (`viewBox`, shapes, paths, text, gradients)
- [x] Advanced SVG (clip paths, masks, filters, transforms, `<use>`/`<symbol>`)
- [x] SVG integrated in HTML5 (inline, controlled from JS and CSS)
- [x] **Animated SVG** (the one explicitly required item)
- [x] Geolocation
- [x] Web workers
- [x] Server-sent events

### Guessed items (courses 10 to 12, "various JS/SVG", topics not confirmed)

- [x] SVG animation by several methods: SMIL, CSS, and JS with `requestAnimationFrame`
- [x] Creating and changing SVG from JS (`createElementNS`, setting attributes)
- [x] SVG interactivity: click, hover and drag handlers, tooltips
- [x] Data-driven SVG: charts and gauges built from data
- [x] `fetch` with JSON
- [x] Timers and `Date`
- [x] Modern ES6 JavaScript (classes, arrow functions, template literals)

---

## 3. Components

★ = core component, build these first. ~~Crossed out~~ = code written (browser check still pending). Together the ★ components already cover every **confirmed** item in chapter 2. Two of the guessed items need one extra component each: `rs-table` (`fetch` + JSON) and `rs-clock` (`Date`).

### Buttons and inputs

| Component          | What it does                                                      | Covers                                                                  |
| ------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| ~~★ `rs-button`~~      | Retro button with variants and a click ripple.                    | SVG animated, SVG interactivity                                         |
| ~~★ `rs-icon-button`~~ | Button whose SVG icon morphs on click (menu to X, play to pause). | SVG basics, SVG animated (SMIL, CSS, JS), inline SVG, `createElementNS` |
| ~~★ `rs-switch`~~      | On/off toggle with an animated knob that remembers its state.     | SVG animated, `localStorage`                                            |
| ~~`rs-checkbox`~~      | Checkbox whose checkmark draws itself.                            | SVG animated, advanced SVG                                              |
| ~~`rs-radio`~~         | Radio button with an animated dot.                                | SVG animated                                                            |
| ~~★ `rs-input`~~       | Text input with label and validation message.                     | New form elements, forms best practices                                 |
| ~~`rs-textarea`~~      | Multi-line input with a character counter.                        | New form elements                                                       |
| ~~★ `rs-slider`~~      | Range input with a live value readout.                            | New form elements (`range`, `output`)                                   |
| ~~`rs-select`~~        | Dropdown with `datalist` autocomplete.                            | New form elements (`datalist`)                                          |
| ~~`rs-date-picker`~~   | Date input in the retro style.                                    | New form elements (`date`), `Date`                                      |
| ~~`rs-color-picker`~~  | Color input with a palette preview.                               | New form elements (`color`)                                             |
| ~~`rs-rating`~~        | Clickable stars that fill with an animation.                      | SVG interactivity, SVG animated                                         |

### Layout and navigation

| Component      | What it does                                                   | Covers                     |
| -------------- | -------------------------------------------------------------- | -------------------------- |
| ~~★ `rs-window`~~  | Draggable window with a title bar and close/minimize buttons.  | Drag&Drop, JS+HTML5+CSS3   |
| ~~★ `rs-router`~~  | Changes the view without reloading, and the back button works. | History API                |
| ~~`rs-navbar`~~    | Top menu that works with the router.                           | History API, semantic HTML |
| ~~`rs-taskbar`~~   | Bottom bar listing open windows and a clock.                   | JS+HTML5+CSS3, timers      |
| ~~`rs-tabs`~~      | Tabs that remember the open tab for the session.               | `sessionStorage`, sessions |
| ~~`rs-accordion`~~ | Panels that open with an animated SVG arrow.                   | SVG animated               |
| ~~`rs-modal`~~     | Dialog that opens and closes with animation, Esc to close.     | JS+HTML5+CSS3              |
| ~~`rs-card`~~      | Boxed content with image and title.                            | Semantic HTML, SVG basics  |
| ~~`rs-tooltip`~~   | Hover and focus bubble with an SVG arrow.                      | SVG interactivity          |

### Feedback

| Component            | What it does                                               | Covers                                       |
| -------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| ~~`rs-toast`~~           | Slide-in message with an animated icon and optional sound. | SVG animated, audio                          |
| ~~`rs-spinner`~~         | Loader in three versions: SMIL, CSS and JS.                | SVG animated (all three methods)             |
| ~~★ `rs-progress-ring`~~ | Circular progress that animates to a value.                | SVG basics, advanced SVG, `progress`/`meter` |
| ~~`rs-progress-bar`~~    | Linear progress with pixel segments.                       | SVG animated, `progress`                     |

### Data and graphics

| Component           | What it does                                            | Covers                                                |
| ------------------- | ------------------------------------------------------- | ----------------------------------------------------- |
| ~~★ `rs-gauge`~~        | Dial with an animated needle.                           | SVG animated, data-driven SVG, SVG transforms         |
| ~~`rs-chart-svg`~~      | Bar, line and pie chart built from data, with tooltips. | Data-driven SVG, `createElementNS`, SVG interactivity |
| ~~★ `rs-chart-canvas`~~ | Live line chart drawn on a canvas.                      | Canvas                                                |
| ~~★ `rs-chart-worker`~~ | Chart that aggregates a large dataset in a web worker.  | Web workers, Canvas                                   |
| ~~`rs-table`~~          | Sortable table filled from JSON.                        | `fetch` + JSON                                        |
| ~~★ `rs-live-feed`~~    | List of live updates that arrive as events.             | Server-sent events, timers                            |
| ~~`rs-clock`~~          | Analog SVG clock driven by `Date` and a timer.          | Timers, `Date`, SVG animated                          |

### Interaction and content

| Component            | What it does                                              | Covers                           |
| -------------------- | --------------------------------------------------------- | -------------------------------- |
| ~~★ `rs-sortable`~~      | List where items are dragged to reorder or change column. | Drag&Drop, `localStorage`        |
| ~~`rs-dropzone`~~        | Area where a file is dropped and previewed.               | Drag&Drop                        |
| ~~`rs-draggable-svg`~~   | SVG shapes that can be dragged inside an SVG canvas.      | SVG interactivity, drag handlers |
| ~~★ `rs-editable`~~      | Text that is edited in place, with an edit-mode toggle.   | Editable elements                |
| ~~★ `rs-media-player`~~  | Audio and video player with custom retro controls.        | Audio and video                  |
| ~~★ `rs-location-card`~~ | "You are here" card with an animated pin and a fallback.  | Geolocation, SVG animated        |
| ~~`rs-terminal`~~        | Command-line style box that runs a few commands.          | Editable elements, `fetch`       |

### Theme and system

| Component           | What it does                                            | Covers                           |
| ------------------- | ------------------------------------------------------- | -------------------------------- |
| ~~★ `rs-theme-switch`~~ | Switches between installed themes and saves the choice. | `localStorage`, CSS3+JS          |
| ~~★ `rs-icon`~~         | Icon from one SVG sprite, referenced by name.           | `<use>`/`<symbol>`, advanced SVG |

### Coverage check

| Course item                | Covered by                                                                |
| -------------------------- | ------------------------------------------------------------------------- |
| Semantic HTML5             | All components, `rs-navbar`, `rs-card`                                    |
| Canvas                     | `rs-chart-canvas`, `rs-chart-worker`                                      |
| Drag&Drop                  | `rs-sortable`, `rs-window`, `rs-dropzone`                                 |
| JS + HTML5 + CSS3 together | `rs-theme-switch`, `rs-window`, `rs-modal`                                |
| New form elements          | `rs-input`, `rs-slider`, `rs-select`, `rs-date-picker`, `rs-color-picker` |
| Editable elements          | `rs-editable`, `rs-terminal`                                              |
| History API                | `rs-router`, `rs-navbar`                                                  |
| Audio and video            | `rs-media-player`, `rs-toast`                                             |
| Web storage and sessions   | `rs-switch`, `rs-theme-switch`, `rs-tabs`                                 |
| SVG basics                 | `rs-icon-button`, `rs-progress-ring`, `rs-card`                           |
| Advanced SVG               | `rs-icon`, `rs-progress-ring`, `rs-checkbox`                              |
| SVG inline in HTML5        | `rs-icon-button`, `rs-gauge`                                              |
| Animated SVG               | `rs-icon-button`, `rs-switch`, `rs-gauge`, `rs-spinner`                   |
| Geolocation                | `rs-location-card`                                                        |
| Web workers                | `rs-chart-worker`                                                         |
| Server-sent events         | `rs-live-feed`                                                            |
| SVG animation methods      | `rs-spinner`, `rs-icon-button`                                            |
| `createElementNS`          | `rs-icon-button`, `rs-chart-svg`                                          |
| SVG interactivity          | `rs-rating`, `rs-tooltip`, `rs-draggable-svg`                             |
| Data-driven SVG            | `rs-gauge`, `rs-chart-svg`                                                |
| `fetch` + JSON             | `rs-table`, `rs-terminal`                                                 |
| Timers and `Date`          | `rs-clock`, `rs-taskbar`, `rs-live-feed`                                  |
| Modern ES6                 | All components (classes, arrow functions, template literals)              |

---

## 4. Usage

### Add RetroStack to a page

1. Get the files in one of two ways:
   - **npm:** install the RetroStack package. It contains `components/`, `themes/` and `retrostack.css`.
   - **Copy-paste:** copy `retrostack.css`, `themes/win98.css` and the component files you want into your project.
2. Link them in your HTML (with npm, point the paths at the package folder):

```html
<link rel="stylesheet" href="retrostack.css" />
<link rel="stylesheet" href="themes/win98.css" />

<script src="components/rs-button.js" defer></script>
<script src="components/rs-switch.js" defer></script>
```

3. Use the tags:

```html
<html data-theme="win98">
  <body>
    <rs-button variant="primary">Save</rs-button>
    <rs-switch label="Sound" checked></rs-switch>
    <rs-gauge value="72" max="100"></rs-gauge>
  </body>
</html>
```

### Change the theme

Set `data-theme` on the `<html>` element. `win98` is the only theme that ships. Once you add your own theme, `<rs-theme-switch>` switches between them and remembers the choice.

To apply the saved theme before the page paints (no flash), put this one line in `<head>`, before the stylesheets:

```html
<script>try { document.documentElement.dataset.theme = localStorage.getItem("rs:theme") || "win98"; } catch (error) {}</script>
```

### Make your own theme

A theme only sets variables, and it must set every token that `themes/win98.css` sets. Copy that file, rename it and change the values, for example:

```css
[data-theme="mytheme"] {
  --rs-bg: #c0c0c0;
  --rs-fg: #000000;
  --rs-accent: #000080;
  --rs-border-width: 2px;
  --rs-font: "Courier New", monospace;
}
```

### Edit a component

Open the component's `.js` file. The element is a plain class with its template and styles inside. Change what you need and reload the page.

### Run it

- **Offline:** open `index.html` in a browser. Component scripts are classic scripts, so this works without a server. Browsers may block geolocation on files opened from disk.
- **Online:** push the folder to a GitHub repository and turn on GitHub Pages (Settings, Pages, deploy from the main branch). The site is served over HTTPS, so geolocation works there.

### Notes on three features

- **Web worker.** `rs-chart-worker` creates its worker from an inline `Blob`, so it works from a file opened offline and on GitHub Pages without a separate worker file.
- **Server-sent events.** GitHub Pages serves static files only, so it cannot push events. `rs-live-feed` takes a `src` attribute: with `src` pointing at a real event stream it uses the browser's `EventSource`; without it, it runs a built-in simulated feed with the same event handling. The optional `server/feed.js` is a tiny Node script that serves a real stream for local testing.
- **Geolocation.** `rs-location-card` shows a fallback message when the user denies permission or the browser blocks the request.

---

## 5. Inspiration

### Copy-paste component frameworks

- **shadcn/ui** (https://ui.shadcn.com): components are copied into your project and edited freely, and styled through CSS variables.
- **gluestack-ui** (https://gluestack.io): the same copy-paste idea for React and React Native.
- **Bootstrap** (https://getbootstrap.com): the classic component set (buttons, forms, navbar, modal, toast, progress) and its documentation style.

### Retro CSS frameworks

From the list at https://github.com/swyxio/retro-css:

- **NES.css** (https://github.com/nostalgic-css/NES.css): 8-bit, NES-style components.
- **PSone.css** (https://github.com/micah5/PSone.css): PlayStation 1 style, inspired by NES.css.
- **98.css** (https://github.com/jdan/98.css): Windows 98 look built on semantic HTML.
- **XP.css** (https://github.com/botoxparty/XP.css): Windows XP look, an extension of 98.css.
- **BOOTSTRA.386** (https://github.com/kristopolous/BOOTSTRA.386): a Bootstrap theme inspired by 1980s DOS.
- **New Dawn** (https://github.com/npjg/new-dawn): a stylesheet inspired by the classic Mac OS After Dark screensavers.

Also related:

- **7.css**: Windows 7 look, built on XP.css.
- **8bitcn/ui** (https://www.8bitcn.com): 8-bit components distributed as copy-paste code.

### Other ideas worth studying

- **Pico.css**: styles plain semantic HTML with almost no classes.
- **Radix UI**: "headless" components that give behavior without styling.
- **DaisyUI**: switching whole themes with one attribute.

### Credits and license

RetroStack is our own work. We studied the frameworks above for ideas, such as how bevels are drawn with layered shadows and how pixel borders are built. We wrote our own CSS, icons and code, and used no Microsoft or Nintendo logos, icons or sound files.
