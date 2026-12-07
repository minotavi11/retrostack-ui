// rs-progress-bar — Linear progress of 20 pixel segments (tech doc §7.3.4)
// Requires: nothing
// Covers: SVG animated, progress

// How it works: a native <progress> carries the meaning for screen readers and is hidden
// visually. Beside it an inline SVG draws 20 square segments in an inset track; the first N
// are filled. The text row shows the label, a number or state word, and an icon. Done
// (value reached max), error and disabled change colour AND text. The indeterminate bar is
// a CSS step-end animation that runs a snake of segments along the track.

(() => {
  if (customElements.get("rs-progress-bar")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const SEGMENTS = 20;
  const OCTAGON = "M5 2h6l3 3v6l-3 3H5l-3-3V5z";
  // Small icons drawn inline so the component needs no other file
  const ICONS = {
    done: [OCTAGON, "M5 8l2 2 4-4"],
    error: [OCTAGON, "M5.5 5.5l5 5M10.5 5.5l-5 5"],
    busy: [OCTAGON, "M8 4v4h3"],
  };

  const CSS = `
rs-progress-bar {
  position: relative;
  display: block;
  width: 100%;
  color: var(--rs-fg);
  font: var(--rs-text-md) / var(--rs-leading) var(--rs-font);
}
rs-progress-bar .rs-progress-bar__top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--rs-space-1);
}
rs-progress-bar .rs-progress-bar__state {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
}
rs-progress-bar .rs-progress-bar__native {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
rs-progress-bar .rs-progress-bar__track {
  display: block;
  height: var(--rs-space-5);
  padding: var(--rs-space-1);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-progress-bar .rs-progress-bar__svg {
  display: block;
  width: 100%;
  height: 100%;
}
rs-progress-bar .rs-progress-bar__segment {
  fill: none;
  stroke: var(--rs-line);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}
rs-progress-bar .rs-progress-bar__segment--on {
  fill: var(--rs-accent);
  stroke: none;
}
rs-progress-bar[data-state="done"] .rs-progress-bar__segment--on { fill: var(--rs-success); }
rs-progress-bar[data-state="error"] .rs-progress-bar__segment--on { fill: var(--rs-danger); }
rs-progress-bar[data-state="done"] .rs-progress-bar__state { color: var(--rs-success); }
rs-progress-bar[data-state="error"] .rs-progress-bar__state { color: var(--rs-danger); }
rs-progress-bar[data-state="disabled"] {
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
}
rs-progress-bar[data-state="disabled"] .rs-progress-bar__track {
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-flat);
}
rs-progress-bar[data-state="disabled"] .rs-progress-bar__segment--on { fill: var(--rs-fg-disabled); }
rs-progress-bar[data-state="busy"] .rs-progress-bar__segment {
  animation: rs-progress-bar-snake 1280ms step-end infinite;
}
@keyframes rs-progress-bar-snake {
  0% { fill: var(--rs-accent); stroke: none; }
  15%, 100% { fill: none; stroke: var(--rs-line); }
}
@media (prefers-reduced-motion: reduce) {
  rs-progress-bar[data-state="busy"] .rs-progress-bar__segment { animation: none; }
  rs-progress-bar[data-state="busy"] .rs-progress-bar__segment:nth-child(-n+4) { fill: var(--rs-accent); stroke: none; }
}
`;

  class RsProgressBar extends HTMLElement {
    static observedAttributes = ["value", "max", "indeterminate", "label", "error", "disabled"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-progress-bar-style")) {
        const style = document.createElement("style");
        style.id = "rs-progress-bar-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      this._native = document.createElement("progress");
      this._native.className = "rs-progress-bar__native";

      this._labelText = document.createElement("span");
      this._icon = document.createElementNS(SVG_NAMESPACE, "svg");
      this._word = document.createElement("span");
      const state = document.createElement("span");
      state.className = "rs-progress-bar__state";
      state.setAttribute("aria-hidden", "true");
      state.append(this._icon, this._word);
      const top = document.createElement("div");
      top.className = "rs-progress-bar__top";
      top.append(this._labelText, state);

      const track = document.createElement("span");
      track.className = "rs-progress-bar__track";
      track.setAttribute("aria-hidden", "true");
      const svg = document.createElementNS(SVG_NAMESPACE, "svg");
      svg.setAttribute("class", "rs-progress-bar__svg");
      // 20 segments of 8 units with a 2 unit gap; the SVG stretches to the track width
      svg.setAttribute("viewBox", "0 0 198 10");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("shape-rendering", "crispEdges");
      this._segments = [];
      for (let index = 0; index < SEGMENTS; index += 1) {
        const segment = document.createElementNS(SVG_NAMESPACE, "rect");
        segment.setAttribute("x", index * 10);
        segment.setAttribute("y", 0);
        segment.setAttribute("width", 8);
        segment.setAttribute("height", 10);
        // The snake animation starts each segment a little later than the one before
        segment.style.animationDelay = index * 64 - 1280 + "ms";
        this._segments.push(segment);
        svg.append(segment);
      }
      track.append(svg);

      this.append(this._native, top, track);
      this._render();
    }

    attributeChangedCallback() {
      if (!this._built) return;
      this._render();
    }

    get value() { return this._number("value", 0); }
    set value(value) { this.setAttribute("value", value); }
    get max() { return this._number("max", 100); }
    set max(value) { this.setAttribute("max", value); }
    get indeterminate() { return this.hasAttribute("indeterminate"); }
    set indeterminate(value) { this.toggleAttribute("indeterminate", Boolean(value)); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get error() { return this.getAttribute("error"); }
    set error(value) {
      if (value === null || value === false) this.removeAttribute("error");
      else this.setAttribute("error", value === true ? "" : value);
    }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-progress-bar: " + message);
    }

    // Numbers must be finite; "max" must also be above 0
    _number(name, fallback) {
      const raw = this.getAttribute(name);
      if (raw === null) return fallback;
      const number = parseFloat(raw);
      if (!Number.isFinite(number) || (name === "max" && number <= 0)) {
        this._warnOnce(`${name} "${raw}" is not valid, using ${fallback}`);
        return fallback;
      }
      return number;
    }

    _drawIcon(name) {
      this._icon.replaceChildren();
      this._icon.setAttribute("viewBox", "0 0 16 16");
      this._icon.setAttribute("width", 16);
      this._icon.setAttribute("height", 16);
      this._icon.style.display = name ? "" : "none";
      (ICONS[name] || []).forEach((d) => {
        const path = document.createElementNS(SVG_NAMESPACE, "path");
        path.setAttribute("d", d);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("stroke-width", 2);
        this._icon.append(path);
      });
    }

    _render() {
      const max = this.max;
      const value = Math.min(Math.max(this.value, 0), max);
      const percent = Math.round((value / max) * 100);
      const hasError = this.error !== null;

      // Error wins over disabled, disabled over busy, busy over done
      let state = "normal";
      if (hasError) state = "error";
      else if (this.disabled) state = "disabled";
      else if (this.indeterminate) state = "busy";
      else if (value >= max) state = "done";
      this.dataset.state = state;

      if (!this.label) this._warnOnce("the label attribute is required");
      this._labelText.textContent = this.label || "Label missing";
      this._native.setAttribute("aria-label", this.label || "Label missing");
      if (this.disabled) this._native.setAttribute("aria-disabled", "true");
      else this._native.removeAttribute("aria-disabled");

      // A <progress> without a value attribute is indeterminate for screen readers too
      if (state === "busy") {
        this._native.removeAttribute("value");
        this._native.removeAttribute("aria-valuenow");
      } else {
        this._native.max = max;
        this._native.value = value;
        this._native.setAttribute("aria-valuenow", value);
      }
      this._native.setAttribute("aria-valuemin", 0);
      this._native.setAttribute("aria-valuemax", max);

      const words = { normal: percent + " %", done: "Done", busy: "Please wait" };
      words.error = "Error" + (this.error ? ": " + this.error : "");
      words.disabled = percent + " %";
      this._word.textContent = words[state];
      this._drawIcon({ done: "done", error: "error", busy: "busy" }[state]);

      const filled = state === "busy" ? 0 : Math.round((value / max) * SEGMENTS);
      this._segments.forEach((segment, index) => {
        segment.setAttribute("class", "rs-progress-bar__segment" + (index < filled ? " rs-progress-bar__segment--on" : ""));
      });
    }
  }

  customElements.define("rs-progress-bar", RsProgressBar);
})();
