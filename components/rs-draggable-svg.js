// rs-draggable-svg — SVG shapes that are dragged inside an SVG canvas (tech doc §7.5.3)
// Requires: nothing
// Covers: SVG interactivity, drag handlers

// How it works: the component builds one <svg>. Every shape is a <g> with a body, a hard shadow
// and a focus ring. Pointer Events do the dragging: pointerdown starts and captures the pointer
// (setPointerCapture), pointermove follows it, pointerup ends it. Screen coordinates become SVG
// coordinates with getScreenCTM().inverse(), so scaling and viewBox do not break dragging.
// Positions snap to an 8 unit grid. Arrow keys move the focused shape by one grid step.
// Shapes come from the "shapes" JSON attribute or from child <rect> and <circle> elements.

(() => {
  if (customElements.get("rs-draggable-svg")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const GRID = 8;
  const LABEL_HEIGHT = 16;
  const DEFAULT_WIDTH = 440;
  const DEFAULT_HEIGHT = 240;
  const ARROW_STEPS = {
    ArrowLeft: [-GRID, 0],
    ArrowRight: [GRID, 0],
    ArrowUp: [0, -GRID],
    ArrowDown: [0, GRID],
  };

  const CSS = `
rs-draggable-svg {
  display: block;
  max-width: 100%;
}
rs-draggable-svg .rs-draggable-svg__canvas {
  display: block;
  width: 100%;
  height: auto;
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
  shape-rendering: crispEdges;
  touch-action: none;
}
rs-draggable-svg .rs-draggable-svg__grid {
  stroke: var(--rs-grid);
  stroke-width: 1;
}
rs-draggable-svg .rs-draggable-svg__shape {
  cursor: grab;
}
rs-draggable-svg .rs-draggable-svg__shape:focus {
  outline: none;
}
rs-draggable-svg .rs-draggable-svg__body {
  stroke: var(--rs-fg);
  stroke-width: 2;
}
rs-draggable-svg .rs-draggable-svg__shape:not(.rs-draggable-svg__shape--locked):hover .rs-draggable-svg__body {
  stroke-dasharray: 4 2;
}
rs-draggable-svg .rs-draggable-svg__shadow {
  display: none;
  fill: var(--rs-fg);
}
rs-draggable-svg .rs-draggable-svg__shape--dragging {
  cursor: grabbing;
}
rs-draggable-svg .rs-draggable-svg__shape--dragging .rs-draggable-svg__shadow {
  display: block;
}
rs-draggable-svg .rs-draggable-svg__ring {
  display: none;
  fill: none;
  stroke: var(--rs-fg);
  stroke-width: 1;
  stroke-dasharray: 1 2;
}
rs-draggable-svg .rs-draggable-svg__shape:focus-visible .rs-draggable-svg__ring {
  display: block;
}
rs-draggable-svg .rs-draggable-svg__shape--locked {
  cursor: not-allowed;
}
rs-draggable-svg .rs-draggable-svg__shape--locked .rs-draggable-svg__body {
  fill: var(--rs-surface);
  stroke: var(--rs-fg-disabled);
}
rs-draggable-svg .rs-draggable-svg__label {
  fill: var(--rs-fg);
  font: var(--rs-text-sm) var(--rs-font);
  text-anchor: middle;
  shape-rendering: auto;
  pointer-events: none;
}
rs-draggable-svg .rs-draggable-svg__status {
  margin: var(--rs-space-1) 0 0;
  color: var(--rs-fg-muted);
  font: var(--rs-text-sm) var(--rs-font-mono);
}
`;

  const makeSvg = (tag, attributes, parent) => {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    if (parent) parent.append(element);
    return element;
  };

  class RsDraggableSvg extends HTMLElement {
    static observedAttributes = ["width", "height", "shapes"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._shapes = [];
      this._drag = null;
      this._childShapes = null;
    }

    connectedCallback() {
      if (!document.getElementById("rs-draggable-svg-style")) {
        const style = document.createElement("style");
        style.id = "rs-draggable-svg-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;
      // Child <rect>/<circle> are read once, then removed so only our own <svg> is shown
      this._childShapes = this._readChildren();
      this.replaceChildren();

      this._canvas = makeSvg("svg", {
        class: "rs-draggable-svg__canvas",
        role: "application",
        "aria-label": "Draggable shapes. Focus a shape and use the arrow keys to move it.",
      });
      this._status = document.createElement("p");
      this._status.className = "rs-draggable-svg__status";
      this._status.setAttribute("role", "status");
      this.append(this._canvas, this._status);

      this._canvas.addEventListener("pointerdown", (event) => this._onPointerDown(event));
      this._canvas.addEventListener("pointermove", (event) => this._onPointerMove(event));
      ["pointerup", "pointercancel"].forEach((type) => {
        this._canvas.addEventListener(type, (event) => {
          if (this._drag && event.pointerId === this._drag.pointerId) this._endDrag();
        });
      });
      this._canvas.addEventListener("keydown", (event) => this._onKeydown(event));

      this._render();
    }

    attributeChangedCallback() {
      if (this._built) this._render();
    }

    disconnectedCallback() {
      this._endDrag();
    }

    get width() { return this._size("width", DEFAULT_WIDTH); }
    set width(value) { this.setAttribute("width", String(value)); }
    get height() { return this._size("height", DEFAULT_HEIGHT); }
    set height(value) { this.setAttribute("height", String(value)); }
    // Current shapes with their present positions
    get shapes() { return this._shapes.map(({ element, ...data }) => ({ ...data })); }
    set shapes(list) { this.setAttribute("shapes", JSON.stringify(list)); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn(message);
    }

    _size(name, fallback) {
      const value = this.getAttribute(name);
      if (value === null) return fallback;
      if (Number(value) > 0) return Number(value);
      this._warnOnce(name, "rs-draggable-svg: " + name + " must be a number above 0, using " + fallback);
      return fallback;
    }

    // Colours are token names ("accent", "series-2"), never hex values
    _colorOf(value, index) {
      if (value === undefined) return "var(--rs-surface)";
      const token = typeof value === "string" ? "--rs-" + value : "";
      if (/^--rs-[a-z0-9-]+$/.test(token) && getComputedStyle(this).getPropertyValue(token).trim() !== "") {
        return "var(" + token + ")";
      }
      this._warnOnce("color" + index, "rs-draggable-svg: color must be an existing token name like accent, using surface");
      return "var(--rs-surface)";
    }

    _readChildren() {
      return Array.from(this.children).map((child) => {
        const tag = child.tagName.toLowerCase();
        if (tag === "circle") {
          const radius = Number(child.getAttribute("r")) || GRID;
          return {
            type: "circle", w: radius * 2, h: radius * 2,
            x: (Number(child.getAttribute("cx")) || 0) - radius,
            y: (Number(child.getAttribute("cy")) || 0) - radius,
            color: child.getAttribute("fill") || undefined,
            locked: child.hasAttribute("locked"),
            label: child.getAttribute("aria-label") || undefined,
          };
        }
        if (tag !== "rect") return null;
        return {
          type: "rect", x: Number(child.getAttribute("x")) || 0, y: Number(child.getAttribute("y")) || 0,
          w: Number(child.getAttribute("width")) || GRID * 4, h: Number(child.getAttribute("height")) || GRID * 4,
          color: child.getAttribute("fill") || undefined,
          locked: child.hasAttribute("locked"),
          label: child.getAttribute("aria-label") || undefined,
        };
      }).filter(Boolean);
    }

    // The shapes attribute wins; the child elements are the fallback
    _readShapes() {
      const text = this.getAttribute("shapes");
      if (text === null) return this._childShapes;
      try {
        const list = JSON.parse(text);
        if (Array.isArray(list)) {
          const objects = list.filter((entry) => entry !== null && typeof entry === "object");
          if (objects.length !== list.length) this._warnOnce("entries", "rs-draggable-svg: shapes entries must be objects, skipping the others");
          return objects;
        }
      } catch (error) {
        // Falls through to the warning below
      }
      this._warnOnce("shapes", "rs-draggable-svg: shapes must be a JSON array, showing no shapes");
      return [];
    }

    _render() {
      this._endDrag();
      const width = this.width;
      const height = this.height;
      this._canvas.replaceChildren();
      this._canvas.setAttribute("viewBox", "0 0 " + width + " " + height);
      for (let x = 0; x <= width; x += GRID * 5) {
        makeSvg("line", { class: "rs-draggable-svg__grid", x1: x + 0.5, x2: x + 0.5, y1: 0, y2: height }, this._canvas);
      }
      for (let y = 0; y <= height; y += GRID * 5) {
        makeSvg("line", { class: "rs-draggable-svg__grid", x1: 0, x2: width, y1: y + 0.5, y2: y + 0.5 }, this._canvas);
      }
      this._shapes = this._readShapes().map((data, index) => this._makeShape(data, index));
      this._status.textContent = this._shapes.length ? "" : "No shapes.";
    }

    _makeShape(data, index) {
      const isCircle = data.type === "circle";
      const shape = {
        type: isCircle ? "circle" : "rect",
        w: Number(data.w) || GRID * 4,
        h: Number(data.h) || GRID * 4,
        locked: Boolean(data.locked),
        label: data.label || "Shape " + (index + 1),
        color: data.color,
      };
      if (data.type !== "rect" && !isCircle) this._warnOnce("type" + index, 'rs-draggable-svg: type must be "rect" or "circle", using rect');
      const name = shape.label + (shape.locked ? " (locked)" : "");

      const group = makeSvg("g", {
        class: "rs-draggable-svg__shape" + (shape.locked ? " rs-draggable-svg__shape--locked" : ""),
        tabindex: shape.locked ? -1 : 0,
        role: "button",
        "aria-roledescription": "draggable shape",
        "aria-label": name,
      }, this._canvas);
      const outline = (className, extra) => {
        const attributes = isCircle
          ? { cx: shape.w / 2, cy: shape.h / 2, r: shape.w / 2 }
          : { width: shape.w, height: shape.h };
        return makeSvg(isCircle ? "circle" : "rect", { class: className, ...attributes, ...extra }, group);
      };
      outline("rs-draggable-svg__shadow", { transform: "translate(2 2)" });
      const body = outline("rs-draggable-svg__body", {});
      if (!shape.locked) body.style.fill = this._colorOf(shape.color, index);
      makeSvg("rect", {
        class: "rs-draggable-svg__ring", x: -4, y: -4, width: shape.w + 8, height: shape.h + 8,
      }, group);
      makeSvg("text", { class: "rs-draggable-svg__label", x: shape.w / 2, y: shape.h + 14 }, group).textContent = name;

      shape.element = group;
      shape.x = shape.y = 0;
      this._place(shape, Number(data.x) || 0, Number(data.y) || 0);
      return shape;
    }

    // Snaps to the grid and keeps the shape (and its label) inside the canvas
    _place(shape, x, y) {
      const maxX = Math.max(0, this.width - shape.w);
      const maxY = Math.max(0, this.height - shape.h - LABEL_HEIGHT);
      shape.x = Math.min(maxX, Math.max(0, Math.round(x / GRID) * GRID));
      shape.y = Math.min(maxY, Math.max(0, Math.round(y / GRID) * GRID));
      shape.element.setAttribute("transform", "translate(" + shape.x + " " + shape.y + ")");
    }

    // Keyboard moves announce at once; a pointer drag announces once, on drop
    _moveTo(shape, x, y, byKeyboard) {
      const oldX = shape.x;
      const oldY = shape.y;
      this._place(shape, x, y);
      if (shape.x === oldX && shape.y === oldY) {
        if (byKeyboard) this._status.textContent = shape.label + " is at the edge";
        return;
      }
      if (byKeyboard) this._announce(shape);
      this.dispatchEvent(new CustomEvent("rs-shape-move", {
        bubbles: true,
        composed: true,
        detail: { index: this._shapes.indexOf(shape), x: shape.x, y: shape.y },
      }));
    }

    _announce(shape) {
      this._status.textContent = shape.label + ": x " + shape.x + ", y " + shape.y;
    }

    _shapeOf(event) {
      const group = event.target.closest(".rs-draggable-svg__shape");
      return this._shapes.find((shape) => shape.element === group);
    }

    // Screen pixels to SVG units; stays correct when the SVG is scaled or has a viewBox
    _toSvgPoint(event) {
      const matrix = this._canvas.getScreenCTM();
      // null when the svg is not displayed (display: none)
      if (!matrix) return null;
      return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    }

    _onPointerDown(event) {
      const shape = this._shapeOf(event);
      if (!shape || event.button !== 0) return;
      if (shape.locked) {
        this._status.textContent = "Error: " + shape.label + " is locked and cannot be moved.";
        return;
      }
      const start = this._toSvgPoint(event);
      if (!start) return;
      this._drag = { shape, pointerId: event.pointerId, offsetX: shape.x - start.x, offsetY: shape.y - start.y };
      // Last child is drawn on top. Re-append first: it would drop the focus and the capture
      this._canvas.append(shape.element);
      shape.element.focus({ preventScroll: true });
      shape.element.setPointerCapture(event.pointerId);
      shape.element.classList.add("rs-draggable-svg__shape--dragging");
    }

    _onPointerMove(event) {
      if (!this._drag || event.pointerId !== this._drag.pointerId) return;
      const point = this._toSvgPoint(event);
      if (!point) {
        this._endDrag();
        return;
      }
      this._moveTo(this._drag.shape, point.x + this._drag.offsetX, point.y + this._drag.offsetY);
    }

    _endDrag() {
      if (!this._drag) return;
      const shape = this._drag.shape;
      shape.element.classList.remove("rs-draggable-svg__shape--dragging");
      this._drag = null;
      // Called by _render too, where the status text is set afterwards
      this._announce(shape);
    }

    _onKeydown(event) {
      const step = ARROW_STEPS[event.key];
      const shape = this._shapeOf(event);
      if (!step || !shape || shape.locked) return;
      event.preventDefault();
      this._moveTo(shape, shape.x + step[0], shape.y + step[1], true);
    }
  }

  customElements.define("rs-draggable-svg", RsDraggableSvg);
})();
