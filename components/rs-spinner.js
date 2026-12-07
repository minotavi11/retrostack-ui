// rs-spinner — Pixel loader in three builds: SMIL, CSS, JS (tech doc §7.3.2)
// Requires: nothing
// Covers: SVG animated (SMIL, CSS keyframes, requestAnimationFrame)

// How it works: a ring of 8 square cells with a 3-cell "snake" (Ink, muted, line) that moves
// one cell every 100 ms. The "method" attribute picks how it moves. smil: three rects with
// <animate> elements. css: every cell runs a step-end @keyframes with its own delay.
// js: requestAnimationFrame swaps classes on the cells. With reduced motion nothing moves
// and the snake stands still.

(() => {
  if (customElements.get("rs-spinner")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const METHODS = ["smil", "css", "js"];
  const SIZES = ["16", "24", "32", "48"];
  const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
  const STEP = 100;
  // Top-left corner of the 8 cells, clockwise around a 3 x 3 grid
  const POSITIONS = [[0, 0], [8, 0], [16, 0], [16, 8], [16, 16], [8, 16], [0, 16], [0, 8]];

  const CSS = `
rs-spinner {
  display: inline-flex;
  align-items: center;
  gap: var(--rs-space-3);
  color: var(--rs-fg);
  font: var(--rs-text-md) / var(--rs-leading) var(--rs-font);
}
rs-spinner .rs-spinner__svg {
  display: block;
  flex: none;
}
rs-spinner .rs-spinner__cell {
  fill: none;
  stroke: var(--rs-line);
  stroke-width: 1;
}
rs-spinner .rs-spinner__cell--h0,
rs-spinner .rs-spinner__head--h0 { fill: var(--rs-fg); }
rs-spinner .rs-spinner__cell--h1,
rs-spinner .rs-spinner__head--h1 { fill: var(--rs-fg-muted); }
rs-spinner .rs-spinner__cell--h2,
rs-spinner .rs-spinner__head--h2 { fill: var(--rs-line); }
rs-spinner .rs-spinner__cell--run {
  animation: rs-spinner-snake 800ms step-end infinite;
}
@keyframes rs-spinner-snake {
  0% { fill: var(--rs-fg); }
  12.5% { fill: var(--rs-fg-muted); }
  25% { fill: var(--rs-line); }
  37.5%, 100% { fill: none; }
}
`;

  function makeRect(className, x, y, size) {
    const rect = document.createElementNS(SVG_NAMESPACE, "rect");
    rect.setAttribute("class", className);
    rect.setAttribute("x", x);
    rect.setAttribute("y", y);
    rect.setAttribute("width", size);
    rect.setAttribute("height", size);
    return rect;
  }

  class RsSpinner extends HTMLElement {
    static observedAttributes = ["method", "size", "label"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._frame = 0;
      this._step = -1;
      this._cells = [];
      this._motionQuery = null;
      this._onMotionChange = () => { this._buildRing(); };
      this._onVisibility = () => {
        if (document.hidden) this._stopLoop();
        else this._startLoop();
      };
    }

    connectedCallback() {
      if (!document.getElementById("rs-spinner-style")) {
        const style = document.createElement("style");
        style.id = "rs-spinner-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        this.setAttribute("role", "status");
        this._text = document.createElement("span");
        this._text.className = "rs-spinner__label";
        this.append(this._text);
        this._renderLabel();
        this._buildRing();
      }

      document.addEventListener("visibilitychange", this._onVisibility);
      this._motionQuery = window.matchMedia(REDUCED_MOTION);
      this._motionQuery.addEventListener("change", this._onMotionChange);
      this._startLoop();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "method") this._buildRing();
      if (name === "size") this._renderSize();
      if (name === "label") this._renderLabel();
    }

    disconnectedCallback() {
      document.removeEventListener("visibilitychange", this._onVisibility);
      if (this._motionQuery) this._motionQuery.removeEventListener("change", this._onMotionChange);
      this._stopLoop();
    }

    get method() {
      const value = this.getAttribute("method");
      if (value === null) return "css";
      if (!METHODS.includes(value)) {
        this._warnOnce(`method "${value}" is not valid, using css`);
        return "css";
      }
      return value;
    }
    set method(value) { this.setAttribute("method", value); }
    get size() {
      const value = this.getAttribute("size");
      if (value === null) return 32;
      if (!SIZES.includes(value)) {
        this._warnOnce(`size "${value}" is not valid, using 32`);
        return 32;
      }
      return Number(value);
    }
    set size(value) { this.setAttribute("size", value); }
    get label() { return this.getAttribute("label") || "Loading"; }
    set label(value) { this.setAttribute("label", value); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-spinner: " + message);
    }

    _reducedMotion() {
      return window.matchMedia(REDUCED_MOTION).matches;
    }

    _renderLabel() {
      this._text.textContent = this.label;
    }

    _renderSize() {
      if (!this._svg) return;
      this._svg.setAttribute("width", this.size);
      this._svg.setAttribute("height", this.size);
    }

    // Draws the ring again; used on first build and when "method" changes
    _buildRing() {
      this._stopLoop();
      this._step = -1;
      if (this._svg) this._svg.remove();

      this._svg = document.createElementNS(SVG_NAMESPACE, "svg");
      this._svg.setAttribute("class", "rs-spinner__svg");
      this._svg.setAttribute("viewBox", "0 0 22 22");
      this._svg.setAttribute("aria-hidden", "true");
      this._svg.setAttribute("shape-rendering", "crispEdges");

      // The 0.5 offset keeps the 1px outline sharp
      this._cells = POSITIONS.map(([x, y]) => makeRect("rs-spinner__cell", x + 0.5, y + 0.5, 5));
      this._svg.append(...this._cells);

      const method = this.method;
      const moving = !this._reducedMotion();
      if (method === "smil") this._addSnake(moving);
      if (method === "css" && moving) this._startCss();
      // Static ring, or the first frame of the JS loop
      if (method !== "smil" && !(method === "css" && moving)) this._paint(0);

      this._renderSize();
      this._text.before(this._svg);
      if (this.isConnected) this._startLoop();
    }

    // Colours cell n by its distance behind the snake head: 0 = head, 1 and 2 = tail
    _paint(head) {
      this._cells.forEach((cell, index) => {
        const behind = (head - index + 8) % 8;
        const level = behind < 3 ? " rs-spinner__cell--h" + behind : "";
        cell.setAttribute("class", "rs-spinner__cell" + level);
      });
    }

    // CSS build: each cell plays the same keyframes, started 100 ms after the cell before it
    _startCss() {
      this._cells.forEach((cell, index) => {
        cell.classList.add("rs-spinner__cell--run");
        cell.style.animationDelay = index * STEP - 800 + "ms";
      });
    }

    // SMIL build: three squares jump from cell to cell, "discrete" means no sliding in between
    _addSnake(moving) {
      [0, 1, 2].forEach((level) => {
        const places = POSITIONS.map((_, index) => POSITIONS[(index - level + 8) % 8]);
        const head = makeRect("rs-spinner__head--h" + level, places[0][0], places[0][1], 6);
        if (moving) {
          ["x", "y"].forEach((axis, axisIndex) => {
            const animate = document.createElementNS(SVG_NAMESPACE, "animate");
            animate.setAttribute("attributeName", axis);
            animate.setAttribute("calcMode", "discrete");
            animate.setAttribute("dur", STEP * 8 + "ms");
            animate.setAttribute("repeatCount", "indefinite");
            animate.setAttribute("values", places.map((place) => place[axisIndex]).join(";"));
            head.append(animate);
          });
        }
        this._svg.append(head);
      });
    }

    // JS build: requestAnimationFrame runs ~60 times a second, the snake only moves every 100 ms
    _startLoop() {
      if (this.method !== "js" || this._reducedMotion() || document.hidden || this._frame) return;
      const loop = (time) => {
        const step = Math.floor(time / STEP) % 8;
        if (step !== this._step) {
          this._step = step;
          this._paint(step);
        }
        this._frame = requestAnimationFrame(loop);
      };
      this._frame = requestAnimationFrame(loop);
    }

    _stopLoop() {
      cancelAnimationFrame(this._frame);
      this._frame = 0;
    }
  }

  customElements.define("rs-spinner", RsSpinner);
})();
