// rs-icon-button — Button whose SVG icon morphs on click (tech doc §7.1.2)
// Requires: nothing
// Covers: SVG basics, SVG animated (SMIL, CSS, JS), inline SVG, createElementNS

// How it works: a real <button> holds an inline SVG built with createElementNS.
// Each "morph" uses a different animation method: menu-close uses SMIL <animate>,
// play-pause uses a CSS transition, plus-minus uses requestAnimationFrame.
// The "active" attribute is the state. With reduced motion the end shape is set
// at once.

(() => {
  if (customElements.get("rs-icon-button")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const MORPHS = ["menu-close", "play-pause", "plus-minus"];
  const SIZES = ["16", "24", "32"];
  const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

  // Both shapes of one line use the same path commands, so SMIL can blend them
  const MENU_CLOSE_LINES = [
    ["M2 4L14 4", "M3 3L13 13"],
    ["M2 8L14 8", "M8 8L8 8"],
    ["M2 12L14 12", "M3 13L13 3"],
  ];

  const CSS = `
rs-icon-button {
  display: inline-flex;
}
rs-icon-button .rs-icon-button__inner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: var(--rs-control-h);
  min-height: var(--rs-control-h);
  padding: var(--rs-space-1);
  margin: var(--rs-frame-outset);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-icon-button .rs-icon-button__inner[aria-pressed="true"],
rs-icon-button .rs-icon-button__inner:active:enabled {
  box-shadow: var(--rs-frame-pressed);
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
}
rs-icon-button .rs-icon-button__inner:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-icon-button .rs-icon-button__inner:disabled {
  background: var(--rs-surface);
  color: var(--rs-fg-disabled);
  box-shadow: var(--rs-frame-flat);
  cursor: not-allowed;
}
rs-icon-button .rs-icon-button__icon {
  display: block;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
rs-icon-button .rs-icon-button__play,
rs-icon-button .rs-icon-button__pause {
  fill: currentColor;
  stroke: none;
  transform-box: fill-box;
  transform-origin: center;
  transition: transform var(--rs-duration-normal) var(--rs-ease);
}
rs-icon-button .rs-icon-button__pause {
  transform: scale(0);
}
rs-icon-button[active] .rs-icon-button__play {
  transform: rotate(90deg) scale(0);
}
rs-icon-button[active] .rs-icon-button__pause {
  transform: scale(1);
}
`;

  const svgElement = (tag, attributes) => {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  };

  class RsIconButton extends HTMLElement {
    static observedAttributes = ["active", "label", "size", "disabled"];

    constructor() {
      super();
      this._built = false;
      this._progress = 0;
      this._frame = 0;
      this._morphWarned = false;
    }

    connectedCallback() {
      if (!document.getElementById("rs-icon-button-style")) {
        const style = document.createElement("style");
        style.id = "rs-icon-button-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      // "morph" is read once here; it is not observed
      this._morph = this.getAttribute("morph");
      if (!MORPHS.includes(this._morph)) {
        console.warn(`rs-icon-button: morph must be one of ${MORPHS.join(", ")}, using "menu-close"`);
        this._morph = "menu-close";
      }

      this._button = document.createElement("button");
      this._button.type = "button";
      this._button.className = "rs-icon-button__inner";
      this._icon = svgElement("svg", { class: "rs-icon-button__icon", viewBox: "0 0 16 16", "aria-hidden": "true" });
      this._buildShapes();
      this._button.append(this._icon);
      this.append(this._button);

      this._button.addEventListener("click", () => this._onClick());
      ["label", "size", "disabled"].forEach((name) => this._update(name));
      this._show(false);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
    }

    disconnectedCallback() {
      cancelAnimationFrame(this._frame);
      // Finish the shape so reconnecting never shows a half state
      if (this._morph === "plus-minus") {
        this._progress = this.active ? 1 : 0;
        this._drawVertical();
      }
    }

    get active() { return this.hasAttribute("active"); }
    set active(value) { this.toggleAttribute("active", Boolean(value)); }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
    get morph() { return this.getAttribute("morph") || ""; }
    // morph is read once when the element connects; changing it later has no effect
    set morph(value) {
      if (this._built && !this._morphWarned) {
        console.warn("rs-icon-button: morph is read once, changing it after connect has no effect");
        this._morphWarned = true;
      }
      this.setAttribute("morph", value);
    }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get size() { return this.getAttribute("size") || "24"; }
    set size(value) { this.setAttribute("size", value); }

    _buildShapes() {
      if (this._morph === "menu-close") {
        // One <path> per line, each with a SMIL <animate> that waits for beginElement()
        this._lines = MENU_CLOSE_LINES.map(() => {
          const path = svgElement("path", {});
          const animate = svgElement("animate", { attributeName: "d", begin: "indefinite" });
          path.append(animate);
          this._icon.append(path);
          return { path, animate };
        });
      }
      if (this._morph === "play-pause") {
        // Stepped play triangle and two pause bars; CSS scales one out and the other in
        this._icon.append(
          svgElement("path", { class: "rs-icon-button__play", d: "M4 2h2v12H4zM6 3h2v10H6zM8 5h2v6H8zM10 6h2v4h-2z" }),
          svgElement("path", { class: "rs-icon-button__pause", d: "M4 3h3v10H4zM9 3h3v10H9z" })
        );
      }
      if (this._morph === "plus-minus") {
        // The horizontal bar stays; the vertical bar shrinks to nothing
        this._vertical = svgElement("path", {});
        this._icon.append(svgElement("path", { d: "M3 8L13 8" }), this._vertical);
      }
    }

    _update(name) {
      if (name === "label") {
        const label = this.getAttribute("label");
        if (!label) console.warn("rs-icon-button: the label attribute is required");
        this._button.setAttribute("aria-label", label || "Label missing");
      }
      if (name === "size") {
        let size = this.getAttribute("size") || "24";
        if (!SIZES.includes(size)) {
          console.warn("rs-icon-button: size must be 16, 24 or 32, using 24");
          size = "24";
        }
        this._icon.setAttribute("width", size);
        this._icon.setAttribute("height", size);
      }
      if (name === "disabled") this._button.disabled = this.disabled;
      if (name === "active") this._show(true);
    }

    _show(animate) {
      const moving = animate && !window.matchMedia(REDUCED_MOTION).matches;
      this._button.setAttribute("aria-pressed", String(this.active));
      if (this._morph === "menu-close") this._showMenuClose(moving);
      if (this._morph === "plus-minus") this._showPlusMinus(moving);
      // play-pause needs no JS: the CSS reads the [active] attribute
    }

    _showMenuClose(moving) {
      const duration = getComputedStyle(this).getPropertyValue("--rs-duration-normal").trim();
      MENU_CLOSE_LINES.forEach(([menu, close], index) => {
        const { path, animate } = this._lines[index];
        const from = this.active ? menu : close;
        const to = this.active ? close : menu;
        // The end shape is set first; SMIL only plays the way there
        path.setAttribute("d", to);
        if (!moving || !duration) return;
        animate.setAttribute("dur", duration);
        animate.setAttribute("from", from);
        animate.setAttribute("to", to);
        animate.beginElement();
      });
    }

    _showPlusMinus(moving) {
      cancelAnimationFrame(this._frame);
      const target = this.active ? 1 : 0;
      const duration = parseFloat(getComputedStyle(this).getPropertyValue("--rs-duration-normal"));
      // A missing or zero duration token (NaN or 0) jumps straight to the end state
      if (!moving || !(duration > 0)) {
        this._progress = target;
        this._drawVertical();
        return;
      }
      const from = this._progress;
      const start = performance.now();
      const step = (now) => {
        const done = Math.min((now - start) / duration, 1);
        this._progress = from + (target - from) * done;
        this._drawVertical();
        if (done < 1) this._frame = requestAnimationFrame(step);
      };
      this._frame = requestAnimationFrame(step);
    }

    _drawVertical() {
      // progress 0 = plus (line from 3 to 13), progress 1 = minus (line collapsed at 8)
      const top = 3 + 5 * this._progress;
      const bottom = 13 - 5 * this._progress;
      this._vertical.setAttribute("d", `M8 ${top}L8 ${bottom}`);
    }

    _onClick() {
      this.active = !this.active;
      this.dispatchEvent(new CustomEvent("rs-toggle", {
        bubbles: true,
        composed: true,
        detail: { active: this.active },
      }));
    }
  }

  customElements.define("rs-icon-button", RsIconButton);
})();
