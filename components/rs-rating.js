// rs-rating — Clickable stars with fill animation (tech doc §7.1.12)
// Requires: nothing
// Covers: SVG interactivity, SVG animated

// How it works: a div with role="slider" holds one SVG star per point (a <polygon>) and
// a readout "n / max". Hovering a star previews the value, clicking sets it, and the
// arrow keys change it. The fill is animated by a CSS transition on fill and transform.
// The readout shows the number, so the value never depends on colour alone.
// A smaller max cuts the value down to fit. User changes are copied to the value attribute.

(() => {
  if (customElements.get("rs-rating")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const DEFAULT_MAX = 5;
  // More stars than this make no sense as a rating
  const MAX_STARS = 20;
  const STAR_POINTS = "8,1 10,6 15,6 11,9.5 12.5,15 8,11.5 3.5,15 5,9.5 1,6 6,6";

  const CSS = `
rs-rating {
  display: inline-flex;
  align-items: center;
  gap: var(--rs-space-3);
}
rs-rating .rs-rating__stars {
  display: inline-flex;
  gap: var(--rs-space-1);
}
rs-rating .rs-rating__stars:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-rating .rs-rating__star {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--rs-control-h);
  height: var(--rs-control-h);
  cursor: pointer;
}
rs-rating .rs-rating__star.is-hover {
  box-shadow: var(--rs-frame-flat);
}
rs-rating[readonly] .rs-rating__star {
  cursor: default;
}
rs-rating .rs-rating__shape {
  fill: transparent;
  stroke: var(--rs-fg);
  stroke-width: 1;
  shape-rendering: crispEdges;
  transform: scale(0.7);
  transform-box: fill-box;
  transform-origin: center;
  transition: fill var(--rs-duration-normal) var(--rs-ease), transform var(--rs-duration-normal) var(--rs-ease);
}
rs-rating .rs-rating__star.is-on .rs-rating__shape {
  fill: var(--rs-accent);
  transform: scale(1);
}
rs-rating .rs-rating__number {
  font-family: var(--rs-font-mono);
}
`;

  class RsRating extends HTMLElement {
    // "max" comes before "value" so the value is clamped against the right maximum
    static observedAttributes = ["label", "max", "value", "readonly"];

    constructor() {
      super();
      this._built = false;
      this._value = 0;
      this._max = DEFAULT_MAX;
      this._hover = 0;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-rating-style")) {
        const style = document.createElement("style");
        style.id = "rs-rating-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      this._stars = document.createElement("div");
      this._stars.className = "rs-rating__stars";
      this._stars.setAttribute("role", "slider");
      this._stars.setAttribute("tabindex", "0");
      this._stars.setAttribute("aria-valuemin", "0");

      this._number = document.createElement("span");
      this._number.className = "rs-rating__number";

      this.append(this._stars, this._number);

      this._stars.addEventListener("click", (event) => {
        const star = event.target.closest(".rs-rating__star");
        if (star && !this.readonly) this._change(Number(star.dataset.index));
      });
      this._stars.addEventListener("pointerover", (event) => {
        const star = event.target.closest(".rs-rating__star");
        if (star && !this.readonly) this._previewStar(Number(star.dataset.index));
      });
      this._stars.addEventListener("pointerleave", () => this._previewStar(0));
      this._stars.addEventListener("keydown", (event) => this._onKeydown(event));

      this._update("label");
      this._update("max");
      this._update("value");
      this._update("readonly");
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
      // A smaller max cuts the current value down to fit
      if (name === "max") {
        this._value = Math.min(this._value, this._max);
        this._paint();
      }
    }

    // Before the element is built there is no state yet, so use the attribute
    get value() { return this._built ? this._value : Number(this.getAttribute("value")) || 0; }
    set value(value) { this.setAttribute("value", value); }
    get max() { return this._built ? this._max : Number(this.getAttribute("max")) || DEFAULT_MAX; }
    set max(value) { this.setAttribute("max", value); }
    get readonly() { return this.hasAttribute("readonly"); }
    set readonly(value) { this.toggleAttribute("readonly", Boolean(value)); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }

    _update(name) {
      const raw = this.getAttribute(name);
      if (name === "label") {
        this._stars.setAttribute("aria-label", raw || "Rating");
      } else if (name === "max") {
        this._max = this._parseNumber("max", raw, 1, MAX_STARS, DEFAULT_MAX);
        this._stars.setAttribute("aria-valuemax", String(this._max));
        this._buildStars();
      } else if (name === "value") {
        this._value = this._parseNumber("value", raw, 0, this._max, 0);
        this._paint();
      } else if (name === "readonly") {
        this._stars.setAttribute("aria-readonly", String(raw !== null));
        this._previewStar(0);
      }
    }

    // Whole numbers in [min, limit]; anything else warns once and uses the fallback
    _parseNumber(name, raw, min, limit, fallback) {
      if (raw === null) return fallback;
      const number = Number(raw);
      if (raw === "" || !Number.isInteger(number) || number < min || number > limit) {
        this._warnOnce(name, `invalid ${name} "${raw}", using ${fallback}`);
        return fallback;
      }
      return number;
    }

    _buildStars() {
      const stars = [];
      for (let index = 1; index <= this._max; index++) {
        const star = document.createElement("span");
        star.className = "rs-rating__star";
        star.dataset.index = String(index);
        const svg = document.createElementNS(SVG_NAMESPACE, "svg");
        svg.setAttribute("viewBox", "0 0 16 16");
        svg.setAttribute("width", "20");
        svg.setAttribute("height", "20");
        svg.setAttribute("aria-hidden", "true");
        const shape = document.createElementNS(SVG_NAMESPACE, "polygon");
        shape.setAttribute("class", "rs-rating__shape");
        shape.setAttribute("points", STAR_POINTS);
        svg.append(shape);
        star.append(svg);
        stars.push(star);
      }
      this._stars.replaceChildren(...stars);
      this._paint();
    }

    _onKeydown(event) {
      if (this.readonly) return;
      const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
      let next = null;
      if (event.key in steps) next = this._value + steps[event.key];
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = this._max;
      if (next === null) return;
      event.preventDefault();
      this._change(Math.min(this._max, Math.max(0, next)));
    }

    // A real user change: show it and tell the page, only if it differs
    _change(value) {
      if (value === this._value) return;
      this._value = value;
      this._paint();
      // Same value as _value, so the attribute callback fires no second event
      this.setAttribute("value", value);
      this._emit("rs-change", { value });
    }

    _previewStar(index) {
      this._hover = index;
      this._paint();
    }

    _paint() {
      // While hovering, the stars up to the hovered one show a preview
      const shown = this._hover || this._value;
      Array.from(this._stars.children).forEach((star, position) => {
        star.classList.toggle("is-on", position < shown);
        star.classList.toggle("is-hover", position + 1 === this._hover);
      });
      this._stars.setAttribute("aria-valuenow", String(this._value));
      this._stars.setAttribute("aria-valuetext", this._value + " of " + this._max);
      this._number.textContent = this._value + " / " + this._max;
    }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-rating: " + message);
    }

    _emit(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
    }
  }

  customElements.define("rs-rating", RsRating);
})();
