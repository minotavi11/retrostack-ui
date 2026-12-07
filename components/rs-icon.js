// rs-icon — Icon from one inline SVG sprite, referenced by name (tech doc §7.6.2)
// Requires: nothing
// Covers: <use>/<symbol>, advanced SVG

// How it works: the first rs-icon puts one hidden <svg> sprite (a constant string below)
// at the start of <body>. Each icon is a small <svg> whose <use href="#rs-i-name">
// points at a <symbol> in that sprite. The sprite is inline because an external
// sprite.svg#id is blocked on file://. An unknown name shows an outlined square.

(() => {
  if (customElements.get("rs-icon")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const SIZES = ["16", "24", "32"];

  // Line count is high only because the 32 symbols (one per line) live here
  const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" id="rs-icon-sprite" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <symbol id="rs-i-close" viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-minimize" viewBox="0 0 16 16"><path d="M3 11h10v2H3z"/></symbol>
  <symbol id="rs-i-maximize" viewBox="0 0 16 16"><path d="M2 2h12v12H2zM4 6v6h8V6z" fill-rule="evenodd"/></symbol>
  <symbol id="rs-i-restore" viewBox="0 0 16 16"><path d="M6 2h8v8h-2V4H6zM2 6h8v8H2zM4 8v4h4V8z" fill-rule="evenodd"/></symbol>
  <symbol id="rs-i-menu" viewBox="0 0 16 16"><path d="M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z"/></symbol>
  <symbol id="rs-i-play" viewBox="0 0 16 16"><path d="M4 2h2v12H4zM6 3h2v10H6zM8 5h2v6H8zM10 6h2v4h-2z"/></symbol>
  <symbol id="rs-i-pause" viewBox="0 0 16 16"><path d="M4 3h3v10H4zM9 3h3v10H9z"/></symbol>
  <symbol id="rs-i-stop" viewBox="0 0 16 16"><path d="M4 4h8v8H4z"/></symbol>
  <symbol id="rs-i-volume" viewBox="0 0 16 16"><path d="M2 6h3l3-3v10l-3-3H2zM10 6h2v4h-2zM13 4h2v8h-2z"/></symbol>
  <symbol id="rs-i-mute" viewBox="0 0 16 16"><path d="M2 6h3l3-3v10l-3-3H2z"/><path d="M10 6l4 4M14 6l-4 4" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-check" viewBox="0 0 16 16"><path d="M2 8l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-plus" viewBox="0 0 16 16"><path d="M7 3h2v4h4v2H9v4H7V9H3V7h4z"/></symbol>
  <symbol id="rs-i-minus" viewBox="0 0 16 16"><path d="M3 7h10v2H3z"/></symbol>
  <symbol id="rs-i-chevron-up" viewBox="0 0 16 16"><path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-chevron-down" viewBox="0 0 16 16"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-chevron-left" viewBox="0 0 16 16"><path d="M10 3l-5 5 5 5" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-chevron-right" viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-star" viewBox="0 0 16 16"><path d="M8 1.5l2 4.5h4.5l-3.6 3 1.3 4.8L8 11.2l-4.2 2.6 1.3-4.8L1.5 6H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/></symbol>
  <symbol id="rs-i-star-fill" viewBox="0 0 16 16"><path d="M8 1l2.2 4.8H15l-3.8 3.2 1.4 5L8 11.4 3.4 14l1.4-5L1 5.8h4.8z"/></symbol>
  <symbol id="rs-i-pin" viewBox="0 0 16 16"><path d="M6 1h4v1h2v2h1v4h-1v2h-2v2H9v3H7v-3H6v-2H4V8H3V4h1V2h2zM7 4v3h2V4z" fill-rule="evenodd"/></symbol>
  <symbol id="rs-i-clock" viewBox="0 0 16 16"><path d="M5 2h6l3 3v6l-3 3H5l-3-3V5z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 4v4h3" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-folder" viewBox="0 0 16 16"><path d="M1 3h5l2 2h7v9H1zM3 7v5h10V7z" fill-rule="evenodd"/></symbol>
  <symbol id="rs-i-file" viewBox="0 0 16 16"><path d="M3 1h7l3 3v11H3zM5 3v10h6V6H8V3z" fill-rule="evenodd"/></symbol>
  <symbol id="rs-i-warning" viewBox="0 0 16 16"><path d="M8 2l7 12H1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"/><path d="M7 6h2v4H7zM7 11h2v2H7z"/></symbol>
  <symbol id="rs-i-info" viewBox="0 0 16 16"><path d="M5 2h6l3 3v6l-3 3H5l-3-3V5z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 4h2v2H7zM7 7h2v5H7z"/></symbol>
  <symbol id="rs-i-error" viewBox="0 0 16 16"><path d="M5 2h6l3 3v6l-3 3H5l-3-3V5z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-success" viewBox="0 0 16 16"><path d="M5 2h6l3 3v6l-3 3H5l-3-3V5z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 8l2 2 4-4" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-search" viewBox="0 0 16 16"><path d="M4.5 1.5h4l3 3v4l-3 3h-4l-3-3v-4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 10l4 4" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
  <symbol id="rs-i-calendar" viewBox="0 0 16 16"><path d="M2 3h12v11H2zM4 7v5h8V7z" fill-rule="evenodd"/><path d="M4 1h2v3H4zM10 1h2v3h-2z"/></symbol>
  <symbol id="rs-i-upload" viewBox="0 0 16 16"><path d="M8 1l5 5h-3v5H6V6H3zM2 12h12v3H2z"/></symbol>
  <symbol id="rs-i-grip" viewBox="0 0 16 16"><path d="M4 3h3v3H4zM9 3h3v3H9zM4 7h3v3H4zM9 7h3v3H9zM4 11h3v3H4zM9 11h3v3H9z"/></symbol>
  <symbol id="rs-i-gear" viewBox="0 0 16 16"><path d="M6 4.5h4L11.5 6v4L10 11.5H6L4.5 10V6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 1h2v3H7zM7 12h2v3H7zM1 7h3v2H1zM12 7h3v2h-3zM3 3h2v2H3zM11 3h2v2h-2zM3 11h2v2H3zM11 11h2v2h-2z"/></symbol>
</svg>`;

  const CSS = `
rs-icon {
  display: inline-flex;
  vertical-align: middle;
  color: inherit;
}
rs-icon .rs-icon__svg {
  display: block;
  fill: currentColor;
  shape-rendering: crispEdges;
}
rs-icon .rs-icon__missing {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
}
`;

  class RsIcon extends HTMLElement {
    static observedAttributes = ["name", "size", "label"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-icon-style")) {
        const style = document.createElement("style");
        style.id = "rs-icon-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }
      // Parsed once from a constant (not from attributes), so it is safe to parse
      if (!document.getElementById("rs-icon-sprite")) {
        const parsed = new DOMParser().parseFromString(SPRITE, "image/svg+xml");
        document.body.prepend(document.importNode(parsed.documentElement, true));
      }

      if (this._built) return;
      this._built = true;

      this._svg = document.createElementNS(SVG_NAMESPACE, "svg");
      this._svg.setAttribute("class", "rs-icon__svg");
      this._svg.setAttribute("viewBox", "0 0 16 16");
      this.append(this._svg);

      this._updateSize();
      this._updateLabel();
      this._updateShape();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "name") this._updateShape();
      if (name === "size") this._updateSize();
      if (name === "label") this._updateLabel();
    }

    get name() { return this.getAttribute("name") || ""; }
    set name(value) { this.setAttribute("name", value); }
    get size() { return SIZES.includes(this.getAttribute("size")) ? this.getAttribute("size") : "16"; }
    set size(value) { this.setAttribute("size", value); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-icon: " + message);
    }

    _updateSize() {
      const attribute = this.getAttribute("size");
      if (attribute !== null && !SIZES.includes(attribute)) {
        this._warnOnce("size", "size must be 16, 24 or 32, using 16");
      }
      this._svg.setAttribute("width", this.size);
      this._svg.setAttribute("height", this.size);
    }

    _updateLabel() {
      if (this.label) {
        this._svg.setAttribute("role", "img");
        this._svg.setAttribute("aria-label", this.label);
        this._svg.removeAttribute("aria-hidden");
      } else {
        this._svg.removeAttribute("role");
        this._svg.removeAttribute("aria-label");
        this._svg.setAttribute("aria-hidden", "true");
      }
    }

    _updateShape() {
      this._svg.replaceChildren();
      const known = this.name && document.getElementById("rs-i-" + this.name);
      if (known) {
        const use = document.createElementNS(SVG_NAMESPACE, "use");
        use.setAttribute("href", "#rs-i-" + this.name);
        this._svg.append(use);
        return;
      }
      this._warnOnce("name:" + this.name, this.name ? "unknown icon name \"" + this.name + "\"" : "the name attribute is required");
      const square = document.createElementNS(SVG_NAMESPACE, "rect");
      square.setAttribute("class", "rs-icon__missing");
      square.setAttribute("x", "2");
      square.setAttribute("y", "2");
      square.setAttribute("width", "12");
      square.setAttribute("height", "12");
      this._svg.append(square);
    }
  }

  customElements.define("rs-icon", RsIcon);
})();
