# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

RetroStack: a UI component library (copy-paste or npm) with a Windows 98 look, the only shipped theme, in raw HTML, CSS, JavaScript and SVG. University project: every student must be able to explain every line and change it live, so plain, readable code beats clever code.

## Read before any component work

`docs/AGENTS.md` holds the binding rules for AI agents. Read it in full first. Sources of truth, in order:

1. The GitHub issue (scope, acceptance criteria). Issue texts are also drafted in `docs/issues.md`.
2. `docs/technical-documentation.md`: §5 Component Contract and the component's §7.x section (attributes, events, storage keys).
3. `docs/design/design-system.md`: tokens, frames, states, motion.
4. `components/_template.js`: the skeleton every component starts from.
5. `themes/win98.css` and `retrostack.css`: the actual token names.

Visual details → design system. Behaviour and API → tech doc. Scope → issue. If sources disagree or are silent, stop and ask.

## Commands

No build step, no dependencies, no test framework.

- Run: open `index.html` directly from disk (`file://`). It must also work over HTTPS (GitHub Pages from `main`).
- Check a token exists: `grep -rn -- "--rs-name" themes/ retrostack.css`
- Mechanical check of a component: AGENTS.md §5.1.
- Visual reference for every component state: `docs/design/preview.html`.
- Verification is manual (tech doc §13.3, AGENTS.md §5): clean console, keyboard only, `prefers-reduced-motion`, `el.remove()` leaves nothing running.

## Architecture

- **One file per component:** `components/rs-name.js`, flat folder. Each is a classic-script IIFE that guards `customElements.get`, injects its CSS once as `<style id="rs-name-style">`, and defines a light-DOM custom element. No Shadow DOM, no `import`/`export`, no libraries.
- **Components never load or call each other.** The only coupling is the events in tech doc §5.7 (`rs-route-change`, `rs-window-*`, `rs-theme-change`).
- **Theming is CSS variables only.** `retrostack.css` holds reset and theme-independent tokens (spacing, z-index). `themes/win98.css` sets every theme token under `[data-theme="win98"]`. Component CSS uses `var(--rs-*)` only: no hex, no font names, no hand-drawn bevels (`border: 0` + `box-shadow: var(--rs-frame-*)`).
- **`file://` constraints drive the design:** hash-only router (`#/path`), icon sprite inlined in `rs-icon.js`, web worker from an inline `Blob`, `rs-table` falls back to inline JSON, `rs-live-feed` simulates events when no `src` is set.
- **Storage:** only the `rs:*` keys in tech doc §5.6, always in `try/catch`, only when the element has an `id`.
- `index.html` is the demo/docs site, meant to be built with RetroStack itself (routes in tech doc §8).

## npm

RetroStack is published on npm as the plain files in `components/`, `themes/` and `retrostack.css`, unbuilt. Copy-paste stays supported. "No npm" in the docs means no npm *dependencies*. Renaming or removing a tag, attribute, event, storage key or token is a breaking change (AGENTS.md §7). Never run `npm publish`, `unpublish` or `deprecate`; a human publishes.

## Git conventions (from AGENTS.md)

- Branch per issue: `feat/rs-name`, `fix/…`, `docs/…`. One component per PR.
- Commit messages: Conventional Commits with the issue number, e.g. `feat: add rs-switch with localStorage (#16)`.
- A component PR does not touch `docs/`, `themes/`, `retrostack.css` or `AGENTS.md`.
