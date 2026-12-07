// rs-progress-ring — Circular progress made of 20 square segments (tech doc §7.3.3)
// Requires: nothing
// Covers: SVG basics, progress/meter

// How it works: an SVG with 20 <rect> segments, each one the same rectangle rotated by
// 18 degrees around the centre. The first N segments get a "filled" class (solid accent),
// the others stay outlines, so the value reads without colour. A CSS transition on the
// fill makes a change fade in. role="progressbar" carries the numbers for screen readers.

(() => {
  if (customElements.get("rs-progress-ring")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const SEGMENTS = 20;
  // The drawing is always 96 wide; the size attribute only scales it
  const VIEW = 96;

  const CSS = `
rs-progress-ring {
  display: inline-block;
}
rs-progress-ring .rs-progress-ring__svg {
  display: block;
}
rs-progress-ring .rs-progress-ring__segment {
  fill: transparent;
  stroke: var(--rs-line);
  stroke-width: 1;
  transition: fill var(--rs-duration-normal) var(--rs-ease), stroke var(--rs-duration-normal) var(--rs-ease);
}
rs-progress-ring .rs-progress-ring__segment--filled {
  fill: var(--rs-accent);
  stroke: var(--rs-accent);
}
rs-progress-ring .rs-progress-ring__text {
  fill: var(--rs-fg);
  font-family: var(--rs-font);
  font-size: var(--rs-text-lg);
}
rs-progress-ring .rs-progress-ring__note {
  display: block;
  font-size: var(--rs-text-sm);
  color: var(--rs-fg-muted);
}
`;

  class RsProgressRing extends HTMLElement {
    static observedAttributes = ["value", "max", "size", "label", "show-value"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-progress-ring-style")) {
        const style = document.createElement("style");
        style.id = "rs-progress-ring-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      this._svg = document.createElementNS(SVG_NAMESPACE, "svg");
      this._svg.setAttribute("class", "rs-progress-ring__svg");
      this._svg.setAttribute("viewBox", `0 0 ${VIEW} ${VIEW}`);
      this._svg.setAttribute("role", "progressbar");
      this._svg.setAttribute("shape-rendering", "crispEdges");

      this._segments = [];
      for (let index = 0; index < SEGMENTS; index += 1) {
        const segment = document.createElementNS(SVG_NAMESPACE, "rect");
        segment.setAttribute("class", "rs-progress-ring__segment");
        segment.setAttribute("x", 45);
        segment.setAttribute("y", 4);
        segment.setAttribute("width", 6);
        segment.setAttribute("height", 13);
        // 360 degrees / 20 segments = 18 degrees each, turning around the centre (48, 48)
        segment.setAttribute("transform", `rotate(${index * 18} 48 48)`);
        this._segments.push(segment);
        this._svg.append(segment);
      }

      this._text = document.createElementNS(SVG_NAMESPACE, "text");
      this._text.setAttribute("class", "rs-progress-ring__text");
      this._text.setAttribute("x", 48);
      this._text.setAttribute("y", 48);
      this._text.setAttribute("text-anchor", "middle");
      this._text.setAttribute("dominant-baseline", "central");
      this._svg.append(this._text);

      this._note = document.createElement("span");
      this._note.className = "rs-progress-ring__note";

      this.append(this._svg, this._note);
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
    get size() { return this._number("size", 96); }
    set size(value) { this.setAttribute("size", value); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get showValue() { return this.hasAttribute("show-value"); }
    set showValue(value) { this.toggleAttribute("show-value", Boolean(value)); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-progress-ring: " + message);
    }

    // Numbers must be finite; "max" and "size" must also be above 0
    _number(name, fallback) {
      const raw = this.getAttribute(name);
      if (raw === null) return fallback;
      const number = parseFloat(raw);
      const tooSmall = name !== "value" && number <= 0;
      if (!Number.isFinite(number) || tooSmall) {
        this._warnOnce(`${name} "${raw}" is not valid, using ${fallback}`);
        return fallback;
      }
      return number;
    }

    _render() {
      const max = this.max;
      const value = Math.min(Math.max(this.value, 0), max);
      const filled = Math.round((value / max) * SEGMENTS);
      this._segments.forEach((segment, index) => {
        segment.classList.toggle("rs-progress-ring__segment--filled", index < filled);
      });

      this._svg.setAttribute("width", this.size);
      this._svg.setAttribute("height", this.size);
      this._svg.setAttribute("aria-valuenow", value);
      this._svg.setAttribute("aria-valuemin", 0);
      this._svg.setAttribute("aria-valuemax", max);
      // An empty string draws nothing, so the text needs no show/hide logic
      this._text.textContent = this.showValue ? Math.round((value / max) * 100) + "%" : "";

      if (!this.label) this._warnOnce("the label attribute is required");
      this._svg.setAttribute("aria-label", this.label || "Label missing");
      this._note.textContent = this.label ? "" : "Label missing";
    }
  }

  customElements.define("rs-progress-ring", RsProgressRing);
})();
