// rs-button — Retro button with variants and a click ripple (tech doc §7.1.1)
// Requires: nothing
// Covers: SVG animated, SVG interactivity

// How it works: the element moves its own children into a real <button> (an <a> if href is set), so
// keyboard, focus and form submit work natively. On click it draws an SVG
// <circle> at the pointer position. A CSS animation grows and fades the circle,
// and "animationend" removes it. With reduced motion no ripple is drawn.

(() => {
  if (customElements.get("rs-button")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const VARIANTS = ["default", "primary", "danger"];
  const TYPES = ["button", "submit", "reset"];

  const CSS = `
rs-button {
  display: inline-flex;
}
rs-button .rs-button__inner {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--rs-space-2);
  height: var(--rs-control-h);
  min-width: var(--rs-control-h);
  padding: 0 var(--rs-space-4);
  margin: var(--rs-frame-outset);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  font: inherit;
  letter-spacing: inherit;
  text-decoration: none;
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-button[variant="primary"] .rs-button__inner {
  background: var(--rs-accent);
  color: var(--rs-accent-fg);
}
rs-button[variant="danger"] .rs-button__inner {
  background: var(--rs-danger);
  color: var(--rs-on-status);
}
rs-button[variant="primary"] .rs-button__inner:hover:not([aria-disabled="true"]),
rs-button[variant="danger"] .rs-button__inner:hover:not([aria-disabled="true"]) {
  text-decoration: underline;
}
rs-button .rs-button__inner:active:not([aria-disabled="true"]) {
  box-shadow: var(--rs-frame-pressed);
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  text-decoration: none;
}
rs-button .rs-button__inner:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-button .rs-button__inner[aria-disabled="true"] {
  background: var(--rs-surface);
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
  box-shadow: var(--rs-frame-flat);
  cursor: not-allowed;
  text-decoration: none;
}
rs-button .rs-button__ripple {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
rs-button .rs-button__ripple circle {
  fill: currentColor;
  animation: rs-button-ripple var(--rs-duration-slow) var(--rs-ease) forwards;
}
@keyframes rs-button-ripple {
  from { r: 0; opacity: 0.4; }
  to { r: calc(var(--rs-control-h) * 2); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  rs-button .rs-button__ripple { display: none; }
}
`;

  class RsButton extends HTMLElement {
    static observedAttributes = ["variant", "disabled", "type", "href"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-button-style")) {
        const style = document.createElement("style");
        style.id = "rs-button-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      this._ripple = document.createElementNS(SVG_NAMESPACE, "svg");
      this._ripple.setAttribute("class", "rs-button__ripple");
      this._ripple.setAttribute("aria-hidden", "true");

      this._render();
      // On the host, so it keeps working when _render swaps the inner element
      this.addEventListener("click", (event) => this._onClick(event));
    }

    attributeChangedCallback() {
      if (!this._built) return;
      this._render();
    }

    get variant() { return this.getAttribute("variant") || "default"; }
    set variant(value) { this.setAttribute("variant", value); }
    get type() { return this.getAttribute("type") || "button"; }
    set type(value) { this.setAttribute("type", value); }
    get href() { return this.getAttribute("href") || ""; }
    set href(value) { this.setAttribute("href", value); }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-button: " + message);
    }

    _warnIfInvalid(name, allowed) {
      const value = this.getAttribute(name);
      if (value !== null && !allowed.includes(value)) {
        this._warnOnce(`invalid ${name} "${value}", using the default`);
      }
    }

    // An empty string means "render a plain button"
    _safeHref() {
      const href = this.getAttribute("href");
      if (!href) return "";
      if (href.trim().toLowerCase().startsWith("javascript:")) {
        this._warnOnce("javascript: URLs are refused, rendering a plain button");
        return "";
      }
      return href;
    }

    // A link when href is usable, a real <button> otherwise; children and ripple move across
    _render() {
      const href = this._safeHref();
      const tag = href ? "a" : "button";
      if (!this._inner || this._inner.localName !== tag) {
        const inner = document.createElement(tag);
        inner.className = "rs-button__inner";
        const source = this._inner || this;
        while (source.firstChild) inner.append(source.firstChild);
        if (this._inner) {
          this._inner.replaceWith(inner);
        } else {
          inner.append(this._ripple);
          this.append(inner);
        }
        this._inner = inner;
      }

      this._warnIfInvalid("variant", VARIANTS);
      this._warnIfInvalid("type", TYPES);
      const disabled = this.disabled;
      if (tag === "button") {
        this._inner.type = TYPES.includes(this.type) ? this.type : "button";
        this._inner.disabled = disabled;
      } else if (disabled) {
        // A link has no disabled state, so remove what makes it a link
        this._inner.removeAttribute("href");
        this._inner.tabIndex = -1;
      } else {
        this._inner.setAttribute("href", href);
        this._inner.removeAttribute("tabindex");
      }
      if (disabled) this._inner.setAttribute("aria-disabled", "true");
      else this._inner.removeAttribute("aria-disabled");
    }

    _onClick(event) {
      if (this.disabled) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const box = this._inner.getBoundingClientRect();
      // A keyboard click has detail 0 and no pointer position, so use the centre
      const fromKeyboard = event.detail === 0;
      const circle = document.createElementNS(SVG_NAMESPACE, "circle");
      circle.setAttribute("cx", fromKeyboard ? box.width / 2 : event.clientX - box.left);
      circle.setAttribute("cy", fromKeyboard ? box.height / 2 : event.clientY - box.top);
      circle.addEventListener("animationend", () => circle.remove());
      this._ripple.append(circle);
    }
  }

  customElements.define("rs-button", RsButton);
})();
