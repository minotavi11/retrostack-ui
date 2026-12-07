// rs-tooltip — Hover and focus bubble with an SVG arrow (tech doc §7.2.9)
// Requires: nothing
// Covers: SVG interactivity

// How it works: the element wraps one child (the target). It adds a hidden bubble with role="tooltip" and
// links it to the target with aria-describedby. Pointer enter and focus show it; pointer leave, blur and
// Esc hide it. After showing, the bubble is measured; if it sticks out of the window it flips to the
// opposite side. The arrow is an SVG <polygon> whose points depend on the side.

(() => {
  if (customElements.get("rs-tooltip")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  let tooltipCount = 0;

  // Smallest gap between the bubble and the window edge, in px
  const EDGE_GAP = 4;
  const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" };
  // Stepped arrows. width/height first, then polygon points. "top" means the bubble is above the target.
  const ARROWS = {
    top: { size: [12, 6], points: "0,0 12,0 12,1 11,1 11,2 9,2 9,3 8,3 8,4 7,4 7,5 5,5 5,4 4,4 4,3 3,3 3,2 1,2 1,1 0,1" },
    bottom: { size: [12, 6], points: "0,6 12,6 12,5 11,5 11,4 9,4 9,3 8,3 8,2 7,2 7,1 5,1 5,2 4,2 4,3 3,3 3,4 1,4 1,5 0,5" },
    left: { size: [6, 12], points: "0,0 0,12 1,12 1,11 2,11 2,9 3,9 3,8 4,8 4,7 5,7 5,5 4,5 4,4 3,4 3,3 2,3 2,1 1,1 1,0" },
    right: { size: [6, 12], points: "6,0 6,12 5,12 5,11 4,11 4,9 3,9 3,8 2,8 2,7 1,7 1,5 2,5 2,4 3,4 3,3 4,3 4,1 5,1 5,0" },
  };

  const CSS = `
rs-tooltip {
  position: relative;
  display: inline-block;
}
rs-tooltip .rs-tooltip__bubble {
  position: absolute;
  z-index: var(--rs-z-tooltip);
  width: max-content;
  max-width: calc(var(--rs-space-6) * 7);
  padding: var(--rs-space-1) var(--rs-space-2);
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  border-radius: var(--rs-radius);
  box-shadow: var(--rs-frame-flat), var(--rs-shadow-float);
  font-size: var(--rs-text-sm);
  font-weight: normal;
  pointer-events: none;
  animation: rs-tooltip-in var(--rs-duration-fast) var(--rs-ease);
}
rs-tooltip .rs-tooltip__arrow {
  position: absolute;
  fill: var(--rs-surface-alt);
  shape-rendering: crispEdges;
}
rs-tooltip .rs-tooltip__bubble[data-placement="top"] {
  bottom: calc(100% + var(--rs-space-2));
  left: 50%;
  translate: -50% 0;
}
rs-tooltip .rs-tooltip__bubble[data-placement="bottom"] {
  top: calc(100% + var(--rs-space-2));
  left: 50%;
  translate: -50% 0;
}
rs-tooltip .rs-tooltip__bubble[data-placement="left"] {
  right: calc(100% + var(--rs-space-2));
  top: 50%;
  translate: 0 -50%;
}
rs-tooltip .rs-tooltip__bubble[data-placement="right"] {
  left: calc(100% + var(--rs-space-2));
  top: 50%;
  translate: 0 -50%;
}
rs-tooltip [data-placement="top"] .rs-tooltip__arrow {
  top: 100%;
  left: 50%;
  translate: -50% 0;
}
rs-tooltip [data-placement="bottom"] .rs-tooltip__arrow {
  bottom: 100%;
  left: 50%;
  translate: -50% 0;
}
rs-tooltip [data-placement="left"] .rs-tooltip__arrow {
  left: 100%;
  top: 50%;
  translate: 0 -50%;
}
rs-tooltip [data-placement="right"] .rs-tooltip__arrow {
  right: 100%;
  top: 50%;
  translate: 0 -50%;
}
@keyframes rs-tooltip-in {
  from { transform: translateY(2px); }
  to { transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  rs-tooltip .rs-tooltip__bubble {
    animation: none;
  }
}
`;

  class RsTooltip extends HTMLElement {
    static observedAttributes = ["text", "placement"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._shown = false;
      // The bubble stays while the pointer is over the target OR focus is inside it
      this._hovered = false;
      this._focused = false;
      this._onKeyDown = (event) => {
        if (event.key === "Escape") this._hide();
      };
    }

    connectedCallback() {
      if (!document.getElementById("rs-tooltip-style")) {
        const style = document.createElement("style");
        style.id = "rs-tooltip-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      tooltipCount += 1;
      const target = this.firstElementChild;
      if (!target) this._warnOnce("child", "needs one child element to describe");

      this._textNode = document.createElement("span");
      this._arrow = document.createElementNS(SVG_NAMESPACE, "svg");
      this._arrow.setAttribute("class", "rs-tooltip__arrow");
      this._arrow.setAttribute("aria-hidden", "true");
      this._polygon = document.createElementNS(SVG_NAMESPACE, "polygon");
      this._arrow.append(this._polygon);

      this._bubble = document.createElement("span");
      this._bubble.className = "rs-tooltip__bubble";
      this._bubble.id = "rs-tooltip-" + tooltipCount;
      this._bubble.setAttribute("role", "tooltip");
      this._bubble.hidden = true;
      this._bubble.append(this._textNode, this._arrow);
      this.append(this._bubble);

      if (target) {
        const existing = target.getAttribute("aria-describedby");
        target.setAttribute("aria-describedby", existing ? existing + " " + this._bubble.id : this._bubble.id);
      }

      // These listeners sit on our own element, so they go away with it
      this.addEventListener("pointerenter", () => { this._hovered = true; this._show(); });
      this.addEventListener("focusin", () => { this._focused = true; this._show(); });
      this.addEventListener("pointerleave", () => {
        this._hovered = false;
        if (!this._focused) this._hide();
      });
      this.addEventListener("focusout", () => {
        this._focused = false;
        if (!this._hovered) this._hide();
      });
      this._updateText();
    }

    disconnectedCallback() {
      this._hovered = false;
      this._focused = false;
      this._hide();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "text") this._updateText();
      if (name === "placement" && this._shown) this._place();
    }

    get text() { return this.getAttribute("text") || ""; }
    set text(value) { this.setAttribute("text", value); }
    get placement() {
      const value = this.getAttribute("placement");
      if (value === null) return "top";
      if (OPPOSITE[value]) return value;
      this._warnOnce("placement", "placement must be top, bottom, left or right, using top");
      return "top";
    }
    set placement(value) { this.setAttribute("placement", value); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-tooltip: " + message);
    }

    _updateText() {
      if (!this.text) this._warnOnce("text", "the text attribute is required");
      this._textNode.textContent = this.text;
      if (!this.text) this._hide();
    }

    _show() {
      if (this._shown || !this.text) return;
      this._shown = true;
      this._bubble.hidden = false;
      this._place();
      // Esc must work while the pointer hovers, even without focus, so this listens on the document
      document.addEventListener("keydown", this._onKeyDown);
    }

    _hide() {
      if (!this._shown) return;
      this._shown = false;
      this._bubble.hidden = true;
      document.removeEventListener("keydown", this._onKeyDown);
    }

    // Try the wanted side; flip only if the opposite side has more room; then slide back into the window
    _place() {
      const wanted = this.placement;
      this._setSide(wanted);
      if (this._room(wanted) < 0) {
        const other = OPPOSITE[wanted];
        this._setSide(other);
        if (this._room(other) < this._room(wanted)) this._setSide(wanted);
      }
      this._clamp();
    }

    // Free space between the bubble and the window edge on the given side (negative = sticking out)
    _room(side) {
      const box = this._bubble.getBoundingClientRect();
      const room = {
        top: box.top,
        bottom: document.documentElement.clientHeight - box.bottom,
        left: box.left,
        right: document.documentElement.clientWidth - box.right,
      };
      return room[side];
    }

    // Top/bottom bubbles slide sideways, left/right bubbles slide up or down. The arrow stays on the bubble.
    _clamp() {
      const box = this._bubble.getBoundingClientRect();
      const side = this._bubble.getAttribute("data-placement");
      const sideways = side === "top" || side === "bottom";
      const start = sideways ? box.left : box.top;
      const end = sideways ? box.right : box.bottom;
      const limit = sideways ? document.documentElement.clientWidth : document.documentElement.clientHeight;
      let shift = 0;
      if (start < EDGE_GAP) shift = EDGE_GAP - start;
      else if (end > limit - EDGE_GAP) shift = limit - EDGE_GAP - end;
      if (sideways) this._bubble.style.marginLeft = shift + "px";
      else this._bubble.style.marginTop = shift + "px";
    }

    _setSide(side) {
      this._bubble.setAttribute("data-placement", side);
      this._bubble.style.marginLeft = "";
      this._bubble.style.marginTop = "";
      this._arrow.setAttribute("width", ARROWS[side].size[0]);
      this._arrow.setAttribute("height", ARROWS[side].size[1]);
      this._arrow.setAttribute("viewBox", "0 0 " + ARROWS[side].size[0] + " " + ARROWS[side].size[1]);
      this._polygon.setAttribute("points", ARROWS[side].points);
    }
  }

  customElements.define("rs-tooltip", RsTooltip);
})();
