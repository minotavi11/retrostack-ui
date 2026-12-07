// rs-accordion — Collapsible panels with an animated SVG arrow (tech doc §7.2.6)
// Requires: nothing
// Covers: SVG animated

// How it works: the author writes <details><summary>Title</summary>Content</details> inside <rs-accordion>.
// The component adds the arrow (inline SVG, turned 90 degrees by a CSS transition) and wraps the
// content so the panel can grow from 0fr to 1fr. Native <details> gives keyboard and open state.
// Without "multiple", opening one item closes the others. Items must exist when the element connects.

(() => {
  if (customElements.get("rs-accordion")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  // Stepped right-pointing arrow on a 12x12 grid
  const ARROW_PATH = "M3 1h2v1h1v1h1v1h1v1h1v2H8v1H7v1H6v1H5v1H3z";

  const CSS = `
rs-accordion {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-1);
  margin: var(--rs-frame-outset);
}
rs-accordion .rs-accordion__header {
  display: flex;
  align-items: center;
  gap: var(--rs-space-2);
  min-height: var(--rs-control-h);
  padding: 0 var(--rs-space-3);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
  list-style: none;
  cursor: pointer;
  user-select: none;
}
rs-accordion .rs-accordion__header::-webkit-details-marker {
  display: none;
}
rs-accordion .rs-accordion__header:hover {
  background: var(--rs-surface-hover);
  text-decoration: underline;
}
rs-accordion .rs-accordion__header:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-accordion .rs-accordion__item[open] > .rs-accordion__header {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
  font-weight: var(--rs-heading-weight);
  text-decoration: none;
}
rs-accordion .rs-accordion__arrow {
  flex: none;
  fill: currentColor;
  shape-rendering: crispEdges;
  transition: transform var(--rs-duration-normal) var(--rs-ease);
}
rs-accordion .rs-accordion__item[open] > .rs-accordion__header .rs-accordion__arrow {
  transform: rotate(90deg);
}
rs-accordion .rs-accordion__panel {
  display: grid;
  grid-template-rows: 1fr;
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-inset);
}
rs-accordion.is-animated .rs-accordion__item[open] > .rs-accordion__panel {
  animation: rs-accordion-open var(--rs-duration-normal) var(--rs-ease);
}
rs-accordion .rs-accordion__clip {
  min-height: 0;
  overflow: hidden;
}
rs-accordion .rs-accordion__body {
  padding: var(--rs-space-3);
}
@keyframes rs-accordion-open {
  from { grid-template-rows: 0fr; }
  to { grid-template-rows: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  rs-accordion .rs-accordion__arrow {
    transition: none;
  }
  rs-accordion.is-animated .rs-accordion__item[open] > .rs-accordion__panel {
    animation: none;
  }
}
`;

  class RsAccordion extends HTMLElement {
    static observedAttributes = ["multiple"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      // Last known open state per item, so rs-toggle fires only on real changes
      this._wasOpen = new Map();
      this._onToggle = (event) => this._handleToggle(event);
    }

    connectedCallback() {
      if (!document.getElementById("rs-accordion-style")) {
        const style = document.createElement("style");
        style.id = "rs-accordion-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      // "toggle" does not bubble, so we listen in the capture phase on the container
      this.addEventListener("toggle", this._onToggle, true);

      if (this._built) return;
      this._built = true;

      const items = this._items();
      items.forEach((item) => this._prepare(item));

      // Without "multiple" only the first open item stays open
      if (!this.multiple) {
        items.filter((item) => item.open).slice(1).forEach((item) => { item.open = false; });
      }
      items.forEach((item) => this._wasOpen.set(item, item.open));
    }

    disconnectedCallback() {
      this.removeEventListener("toggle", this._onToggle, true);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      // Turning "multiple" off keeps only the first open item
      if (name === "multiple" && !this.multiple) {
        this._items().filter((item) => item.open).slice(1).forEach((item) => { item.open = false; });
      }
    }

    get multiple() { return this.hasAttribute("multiple"); }
    set multiple(value) { this.toggleAttribute("multiple", Boolean(value)); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-accordion: " + message);
    }

    _items() {
      return Array.from(this.children).filter((child) => child.tagName === "DETAILS");
    }

    _prepare(item) {
      const summary = item.querySelector(":scope > summary");
      if (!summary) {
        this._warnOnce("summary", "each <details> needs a <summary>");
        return;
      }
      item.classList.add("rs-accordion__item");
      summary.classList.add("rs-accordion__header");
      summary.prepend(this._makeArrow());

      // panel (grid, frame) > clip (hides overflow while it grows) > body (padding)
      const panel = document.createElement("div");
      panel.className = "rs-accordion__panel";
      const clip = document.createElement("div");
      clip.className = "rs-accordion__clip";
      const body = document.createElement("div");
      body.className = "rs-accordion__body";
      body.append(...Array.from(item.childNodes).filter((node) => node !== summary));
      clip.append(body);
      panel.append(clip);
      item.append(panel);
    }

    _makeArrow() {
      const arrow = document.createElementNS(SVG_NAMESPACE, "svg");
      arrow.setAttribute("class", "rs-accordion__arrow");
      arrow.setAttribute("viewBox", "0 0 12 12");
      arrow.setAttribute("width", "12");
      arrow.setAttribute("height", "12");
      arrow.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(SVG_NAMESPACE, "path");
      path.setAttribute("d", ARROW_PATH);
      arrow.append(path);
      return arrow;
    }

    _handleToggle(event) {
      const item = event.target;
      // Ignore items we do not manage (e.g. a <details> inside a panel)
      if (!this._wasOpen.has(item) || item.open === this._wasOpen.get(item)) return;
      this._wasOpen.set(item, item.open);
      // Items that start open must not animate on page load; from the first real toggle on they may
      this.classList.add("is-animated");

      if (item.open && !this.multiple) {
        this._items().forEach((other) => {
          if (other !== item && other.open) other.open = false;
        });
      }
      this.dispatchEvent(new CustomEvent("rs-toggle", {
        bubbles: true,
        composed: true,
        detail: { index: this._items().indexOf(item), open: item.open },
      }));
    }
  }

  customElements.define("rs-accordion", RsAccordion);
})();
