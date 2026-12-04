# AGENTS.md — Rules for AI coding agents working on RetroStack

RetroStack is a copy-paste UI component framework with a retro look, in raw HTML, CSS, JavaScript and SVG: no libraries, no build step. It is a university project: **every student must be able to explain every line and change it live**. Your job is correct, small, readable code that follows the written spec. Cleverness is a defect.

Read this file completely before every task. If a rule here conflicts with a request, follow this file and say so.

---

## 1. Sources of truth (read in this order)

1. The **GitHub issue** you were given (scope, acceptance criteria).
2. `docs/technical-documentation.md`: behaviour, attributes, events, storage keys, file layout. **§5 Component Contract and the component's §7.x section are mandatory reading.**
3. `docs/design-system.md`: tokens, colours, fonts, frames, states, motion.
4. `components/_template.js`: the pattern every component copies.
5. `themes/*.css` and `retrostack.css`: the actual token names.

Precedence: visual details → `design-system.md`; behaviour and API → `technical-documentation.md`; scope → the issue. If two sources disagree, **stop and ask**; do not pick one silently.

If something is not written in these sources, **it is not decided**. Ask. Do not fill the gap with a guess.

---

## 2. Hard constraints (never break these)

| # | Rule |
| --- | --- |
| H1 | **No libraries, frameworks, CDNs, npm packages, bundlers, transpilers, TypeScript.** Shipped code is plain `.js`, `.css`, `.html`, `.svg`. |
| H2 | **Classic scripts only.** No `import`, `export`, `type="module"`, dynamic `import()`. Each component file is an IIFE. |
| H3 | **Light DOM only.** No `attachShadow`. |
| H4 | **One component = one file** `components/rs-name.js`. A component never imports, loads or calls another component's code. Cooperation is only through the events in tech doc §5.7. |
| H5 | **Tokens only.** Component CSS uses `var(--rs-*)`. No hex colours, `rgb()`, font names, hard-coded bevels or raw z-index numbers. Allowed raw values: `0`, `transparent`, `currentColor`, `inherit`, and sizes derived from tokens. |
| H6 | **Own work only.** No third-party or brand logos, icons, images, sounds, music or video. No Microsoft or Nintendo assets. The only third-party files in the repo are the two OFL fonts already in `assets/fonts/`. |
| H7 | **No network at runtime** except what a component documents (`rs-table` fetch of a local JSON, `rs-live-feed` with `src`, `rs-terminal fetch`). No external URLs in code. |
| H8 | **Must work from `file://` and from GitHub Pages.** See tech doc §6.1 for what breaks on `file://` (module scripts, local `fetch`, `pushState` to paths, external `<use>`, geolocation). |
| H9 | **No `eval`, no `new Function`, no `document.write`, no `innerHTML` with any dynamic or attribute-derived data.** Use `createElement`, `createElementNS`, `textContent`, `setAttribute`. |
| H10 | **Respect scope.** Change only the files named by the issue. Do not refactor, rename, reformat or "improve" other files. |

---

## 3. How to avoid hallucination and errors

### 3.1 Never invent
- **Attributes, events, `detail` shapes, storage keys, CSS tokens, file names, icon names:** use only those written in the docs, themes and `rs-icon` sprite. To check a token exists: `grep -rn -- "--rs-name" themes/ retrostack.css`. If it does not exist, do not use it; ask.
- **Browser APIs:** use only APIs you are certain exist with the exact signature. If you are not certain, say so and look it up on MDN (developer.mozilla.org) before use. Do not write an API call "from memory" and hope. State the MDN page you relied on in the PR.
- **Browser support claims:** do not claim support in a browser unless you checked MDN's compatibility table. Say "not verified" instead.
- **Facts about the project** (deadlines, team, decisions): only from the docs.

### 3.2 Plan before code
Before writing code, write a short plan in the PR description or chat:
1. Issue number and spec section (`§7.x.y`).
2. Files you will create or change (should be one component file plus the demo page).
3. The attributes, events and storage keys you will implement, copied from the spec.
4. Anything unclear → questions (and stop if the answer changes the design).

### 3.3 Small, checkable steps
- Start from `components/_template.js`; do not write the skeleton from memory.
- Implement one behaviour at a time and run it in a browser after each.
- One component per pull request. Under about 250 lines per file; if it must be longer, explain why in the PR.
- No placeholder code: no `TODO`, no empty functions, no commented-out blocks, no stubbed behaviour presented as done.

### 3.4 Be honest about verification
- Never say "tested", "works" or "done" unless you actually ran it. Say exactly what you ran (which file, which browser, which theme) and what you saw.
- If you cannot run a browser, say: "Not run. Needs manual check of: …" and list the checks.
- Report failures and unverified items before successes.

### 3.5 Ask instead of guessing
Ask the human when: the spec is silent, two sources disagree, an acceptance criterion cannot be met, or the change would touch another component or the docs. Ask one clear question with the options and your recommendation.

---

## 4. Component rules (summary of tech doc §5)

- Structure: IIFE; header comment (tag, spec section, `Requires`, covers); `if (customElements.get("rs-name")) return;`; `const CSS` injected once as `<style id="rs-name-style">`; class extends `HTMLElement`; `customElements.define`.
- All selectors start with the tag name; parts are classes `rs-name__part`.
- `constructor`: no DOM work. `connectedCallback`: inject style, build once (`this._built`), add listeners/timers. `attributeChangedCallback`: update only changed parts after build. `disconnectedCallback`: remove `document`/`window` listeners, clear timers, cancel `requestAnimationFrame`, close `EventSource`, terminate workers, revoke object URLs.
- Declare `static observedAttributes`. Every documented attribute has a property. Booleans follow HTML (present = true). Invalid value → documented default + one `console.warn("rs-name: …")`.
- Events: `CustomEvent`, `bubbles: true`, `composed: true`, name and `detail` exactly as in the spec.
- Accessibility: native elements first; role, name and state on custom controls; full keyboard use; visible focus (`--rs-focus-outline`); colour never the only signal; honour `prefers-reduced-motion` (CSS **and** JS/SMIL).
- Storage: only the keys in tech doc §5.6, always in `try/catch`, only when the component has an `id`.
- Style: `const`/`let` (never `var`), two-space indent, double quotes, semicolons, full-word names, comments explain **why**. Put a 3–5 line "How it works" comment at the top of each file in plain language.

---

## 5. Verification (run before every pull request)

1. **Mechanical check:** `sh scripts/check.sh components/rs-name.js` must print `OK`. It fails on hex colours, `import`/`export`, `attachShadow`, `innerHTML`, `eval`, `var`, external URLs, `console.log` and files over 400 lines.
2. **Open the demo page from disk** (`index.html` via `file://`) and over HTTPS (GitHub Pages). Console must be clean: no errors, no unexpected warnings.
3. **Switch all themes** (`win98`, `nes`, `dos`, `dos` + `data-phosphor="amber"`) and look at the component in each state: default, hover, pressed, focus, disabled, invalid (design system §9).
4. **Keyboard only:** Tab, Enter, Space, arrows, Esc as the spec says.
5. **Reduced motion:** DevTools → Rendering → emulate `prefers-reduced-motion: reduce`; end state must show immediately.
6. **Cleanup:** remove the element from the DOM in the console (`el.remove()`); check no timer, request, worker or listener keeps running.
7. Tick the acceptance criteria in the issue. Each unticked item gets a reason.

---

## 6. Known pitfalls (check these before you write the code)

| Topic | Rule |
| --- | --- |
| Custom element names | Must contain a hyphen; ours always start with `rs-`. Defining twice throws, hence the guard. |
| Attributes before connect | `attributeChangedCallback` can fire before `connectedCallback`; guard with `this._built`. |
| Children | In `connectedCallback` the children may not be parsed yet if the script runs before the HTML. Our scripts use `defer`; still, read children in `connectedCallback`, not the constructor. |
| SVG creation | Use `document.createElementNS("http://www.w3.org/2000/svg", "circle")`. `createElement("circle")` makes an unknown HTML element. Set attributes with `setAttribute` (`viewBox` is camel-case). |
| SMIL | `<animate>` / `<animateTransform>` need the SVG namespace too. Respect reduced motion by not adding them. |
| `<use>` | `href="#rs-i-name"` only refers to an id in the **same document**. External `sprite.svg#id` fails on `file://`. |
| `hidden` attribute | A CSS `display:` rule on the same element overrides it; add `[hidden]{display:none !important}` inside the component CSS when needed. |
| Animation loops | Every `setInterval`, `requestAnimationFrame`, `EventSource`, `Worker`, `ResizeObserver`, `matchMedia` listener and `URL.createObjectURL` has a matching cleanup in `disconnectedCallback`. |
| Router | `history.pushState` URLs are hash paths (`#/about`). Never push a path like `/about`: it throws on `file://` and 404s on Pages. |
| Storage | `localStorage` can throw (disabled, quota). Wrap every call. |
| `fetch` | Local JSON `fetch` fails on `file://`; use the documented inline-JSON fallback. Always check `response.ok`. |
| Audio/video | Autoplay is blocked; start only on a user gesture. Never autoplay. |
| Geolocation | Needs a secure context (HTTPS). Handle denied, unavailable, timeout and missing API. Ask only after a user action unless `auto` is set. |
| `Date` | Months are 0-based. Never parse non-ISO date strings. Use `Intl.DateTimeFormat` only if it is simpler than manual formatting. |
| Canvas | Scale for `devicePixelRatio`; clear before redraw; redraw on resize and `rs-theme-change`. |
| Drag and drop | HTML5 DnD needs `preventDefault()` in `dragover` or `drop` never fires. Pointer Events need `setPointerCapture`. Always provide a keyboard alternative. |
| `contenteditable` | `plaintext-only` is not available everywhere. Use the documented fallback and sanitise pasted text. |
| `<dialog>` | `showModal()` throws if the dialog is already open or not connected; check `.open` first. |
| Pixel fonts | Do not use bold/italic (browser fakes them and blurs pixels). Use token sizes only. |
| Frames | `border: 0` and `box-shadow: var(--rs-frame-*)`. nes frames paint 4px outside the box: use `margin: var(--rs-frame-outset)`. |
| Tokens in JS | `getComputedStyle(el).getPropertyValue("--rs-series-1").trim()`. Re-read after `rs-theme-change`. |

---

## 7. Working with the team

### 7.1 No direct repository operations

**AI agents must never run git commands.** No `git add`, `git commit`, `git push`, `git checkout`, `git branch`, `git merge`, `git pull`, or any other git operation. No direct interaction with the GitHub repository at all: no creating branches, no opening pull requests, no commenting on issues, no pushing code.

Your only job is to **write and edit code locally** in the files that the current issue names. A human team member handles all git and GitHub operations.

### 7.2 What you may edit without asking

You may freely create or edit **only** the files that the current issue explicitly names. In practice this means:
- A **new** component file in `components/rs-name.js` when the issue says to create it.
- The **demo page** entry in `index.html` for that component, when the issue includes it.

That is all. Everything else requires explicit permission from the developer.

### 7.3 What requires permission (always ask first)

Before touching **any** of the following, you must ask the developer and wait for a "yes":

| Category | Files | Why |
| --- | --- | --- |
| **Documentation** | `docs/technical-documentation.md`, `docs/design-system.md`, `docs/issues.md`, `AGENTS.md`, `README.md` | These are shared sources of truth; a silent change can mislead the whole team |
| **Design files** | `docs/design/preview.html`, `docs/design/win98.css`, any file in `docs/design/` | The design is decided by the team, not by an agent |
| **Context and config** | `retrostack.css`, `themes/win98.css`, `components/_template.js` | These are foundations that every component depends on |
| **Previously existing files** | Any file that already existed before you started working | You did not write it; you do not change it without asking |
| **Asset files** | Anything in `assets/`, `server/`, `scripts/` | Shared resources |

**How to ask.** When you need to edit a protected file, show the developer:
1. **Which file** you want to edit (full path).
2. **Where** in the file the change goes (quote the surrounding lines or give line numbers).
3. **What** you want to change (the old text and the new text, or a clear description).
4. **Why** (what problem it solves or what the issue requires).

Do not make the edit and then ask. Ask first, show the diff, get a "yes", then edit.

### 7.4 Discussion before code

Every task starts with a conversation, not with code. Before writing anything:

1. **Read the issue and all referenced spec sections.** Confirm that you have read them by naming them.
2. **Present your plan** to the developer in chat: files, attributes, events, questions, anything unclear.
3. **Discuss the implementation honestly.** If something in the spec is ambiguous, say so. If you are not sure about a browser API, say so. If the approach has trade-offs, name them. Do not hide uncertainty behind confident language.
4. **Wait for alignment.** The developer may adjust the plan, answer questions, or redirect you. Do not start coding until the plan is agreed on.
5. **Work in small steps.** After each meaningful piece of work, show what you did and ask if it looks right before continuing. Do not write the entire component in silence and then present a finished file.

The goal is a **collaborative conversation** where the developer understands every decision and the agent understands the developer's intent. The developer must be able to explain every line of the final code, so they must be part of writing it.

### 7.5 Truthfulness

- If you are unsure, say "I am not sure" — never guess silently.
- If you made a mistake, say so immediately — do not bury it in later edits.
- If a part of the spec seems wrong or contradictory, raise it — do not "fix" it on your own.
- If you cannot verify something (you cannot open a browser, you cannot test on HTTPS), say exactly what you could not verify.
- Never present generated code as tested unless you actually ran it and saw the result.

---

## 8. Git and pull requests (for human team members)

> AI agents: this section is for humans. You do not run any of these commands. Read it only to understand the workflow context.

- Never commit to `main`. Branch per issue: `feat/rs-name` (components), `fix/short-description`, `docs/short-description`.
- Commit messages: imperative, under 72 characters, reference the issue: `Add rs-switch with localStorage (#16)`.
- One component per PR. The PR description contains: issue link, spec section, the plan (§3.2), the verification report (§3.4, §5) and any deviations from the spec (there should be none).
- Do not edit `docs/`, `themes/`, `retrostack.css` or `AGENTS.md` in a component PR. If the spec must change, open a separate `docs` or `design` PR that changes the doc and states why; keep section numbers stable (never renumber).
- No force-push to shared branches. No secrets or personal data in the repo (the contact address in docs is the institutional one).
- Never delete or rewrite files you were not asked to touch.

---

## 9. What to hand an agent (for humans)

Copy this into the prompt, replace the issue number:

> Implement issue #N. First read `AGENTS.md`, `docs/technical-documentation.md` §5 and the component's §7.x section, `docs/design-system.md`, and `components/_template.js`. Give me your plan (files, attributes, events, questions) before writing code. Change only the files the issue names. After coding, run `sh scripts/check.sh components/<file>` and tell me exactly what you ran and what you could not verify.

---

## 10. Quick checklist (copy into every PR)

- [ ] Discussion happened first; plan agreed with the developer
- [ ] Issue and spec section linked; plan written first
- [ ] Only the files named in the issue changed; no git commands by the agent
- [ ] Permission obtained for any edit to docs, design, config or existing files
- [ ] Attributes, events, storage keys exactly as in the spec
- [ ] Template pattern followed; cleanup complete
- [ ] Tokens only; `sh scripts/check.sh` prints `OK`
- [ ] Checked in win98 theme, keyboard, reduced motion, `file://` and HTTPS
- [ ] Console clean
- [ ] Demo page entry with attribute table and copyable code
- [ ] Verification report lists what was run and what was not
- [ ] The owner can explain every line and change it live
