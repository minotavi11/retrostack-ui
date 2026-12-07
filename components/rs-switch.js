// rs-switch — On/off toggle with an animated SVG knob (tech doc §7.1.3)
// Requires: nothing
// Covers: SVG animated, localStorage

// How it works: a track with role="switch" holds the ON/OFF text and an SVG knob.
// The "checked" attribute is the state; CSS slides the knob when it changes.
// A hidden checkbox carries the value into forms. With "remember" and an "id"
// the state is saved in localStorage under rs:switch:<id>.

(() => {
  if (customElements.get("rs-switch")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  const CSS = `
rs-switch {
  display: inline-flex;
  align-items: center;
  gap: var(--rs-space-3);
  cursor: pointer;
}
rs-switch[disabled] {
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
  cursor: not-allowed;
}
rs-switch .rs-switch__track {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  width: calc(var(--rs-control-h) * 2.2);
  height: var(--rs-control-h);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  color: var(--rs-fg-muted);
  box-shadow: var(--rs-frame-inset);
  font-size: var(--rs-text-sm);
}
rs-switch[checked] .rs-switch__track {
  background: var(--rs-accent);
  color: var(--rs-accent-fg);
}
rs-switch[disabled] .rs-switch__track {
  background: var(--rs-surface);
  color: var(--rs-fg-disabled);
  box-shadow: var(--rs-frame-flat);
}
rs-switch .rs-switch__track:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-switch .rs-switch__text {
  flex: 1;
  text-align: center;
}
rs-switch:not([checked]) .rs-switch__on,
rs-switch[checked] .rs-switch__off {
  visibility: hidden;
}
rs-switch .rs-switch__knob {
  position: absolute;
  top: var(--rs-border-width);
  left: var(--rs-border-width);
  width: calc(50% - var(--rs-border-width));
  height: calc(100% - 2 * var(--rs-border-width));
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
  transition: transform var(--rs-duration-fast) var(--rs-ease);
}
rs-switch[checked] .rs-switch__knob {
  transform: translateX(100%);
}
rs-switch[disabled] .rs-switch__knob {
  color: var(--rs-fg-disabled);
  box-shadow: var(--rs-frame-flat);
}
rs-switch .rs-switch__knob rect {
  fill: var(--rs-surface);
}
rs-switch:hover:not([disabled]) .rs-switch__knob rect {
  fill: var(--rs-surface-hover);
}
rs-switch .rs-switch__check {
  overflow: visible;
  visibility: hidden;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
rs-switch[checked] .rs-switch__check {
  visibility: visible;
}
`;

  class RsSwitch extends HTMLElement {
    static observedAttributes = ["label", "checked", "disabled", "name"];

    constructor() {
      super();
      this._built = false;
      this._warned = false;
      this._labelWarned = false;
    }

    connectedCallback() {
      if (!document.getElementById("rs-switch-style")) {
        const style = document.createElement("style");
        style.id = "rs-switch-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      // Load first: the checked change must not reach _update before the DOM exists
      this._load();
      this._built = true;

      this._input = document.createElement("input");
      this._input.type = "checkbox";
      this._input.hidden = true;

      this._track = document.createElement("span");
      this._track.className = "rs-switch__track";
      this._track.setAttribute("role", "switch");

      const on = document.createElement("span");
      on.className = "rs-switch__text rs-switch__on";
      on.textContent = "ON";
      const off = document.createElement("span");
      off.className = "rs-switch__text rs-switch__off";
      off.textContent = "OFF";

      // The knob is an <svg> so CSS can give it the raised frame; its <rect> is the face
      const knob = document.createElementNS(SVG_NAMESPACE, "svg");
      knob.setAttribute("class", "rs-switch__knob");
      const face = document.createElementNS(SVG_NAMESPACE, "rect");
      face.setAttribute("width", "100%");
      face.setAttribute("height", "100%");
      // A nested <svg> at 50% / 50% puts the origin in the knob centre, so the check is centred
      const check = document.createElementNS(SVG_NAMESPACE, "svg");
      check.setAttribute("class", "rs-switch__check");
      check.setAttribute("x", "50%");
      check.setAttribute("y", "50%");
      const tick = document.createElementNS(SVG_NAMESPACE, "path");
      tick.setAttribute("d", "M-6 0L-2 4L6 -4");
      check.append(tick);
      knob.append(face, check);

      this._track.append(on, off, knob);

      this._text = document.createElement("span");
      this._text.className = "rs-switch__label";
      // The track carries the accessible name, so the visible copy is hidden from readers
      this._text.setAttribute("aria-hidden", "true");

      this.append(this._input, this._track, this._text);

      this.addEventListener("click", (event) => {
        // A wrapping <label> forwards its click to the hidden checkbox; ignore that second click
        if (event.target === this._input) return;
        this._toggle();
      });
      this._track.addEventListener("keydown", (event) => {
        // Space toggles; Enter does not (switch convention)
        if (event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) this._toggle();
      });

      RsSwitch.observedAttributes.forEach((name) => this._update(name));
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
    }

    get checked() { return this.hasAttribute("checked"); }
    set checked(value) { this.toggleAttribute("checked", Boolean(value)); }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
    get remember() { return this.hasAttribute("remember"); }
    set remember(value) { this.toggleAttribute("remember", Boolean(value)); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get name() { return this.getAttribute("name") || ""; }
    set name(value) { this.setAttribute("name", value); }

    _update(name) {
      if (name === "label") {
        if (!this.label && !this._labelWarned) {
          console.warn("rs-switch: the label attribute is required");
          this._labelWarned = true;
        }
        const text = this.label || "Label missing";
        this._text.textContent = text;
        this._track.setAttribute("aria-label", text);
      }
      if (name === "checked") {
        this._track.setAttribute("aria-checked", String(this.checked));
        this._input.checked = this.checked;
      }
      if (name === "disabled") {
        this._track.tabIndex = this.disabled ? -1 : 0;
        this._track.setAttribute("aria-disabled", String(this.disabled));
        this._input.disabled = this.disabled;
      }
      if (name === "name") this._input.name = this.name;
    }

    _toggle() {
      if (this.disabled) return;
      this.checked = !this.checked;
      this._save();
      this.dispatchEvent(new CustomEvent("rs-change", {
        bubbles: true,
        composed: true,
        detail: { checked: this.checked },
      }));
    }

    _canRemember() {
      if (!this.remember) return false;
      if (this.id) return true;
      if (!this._warned) {
        console.warn("rs-switch: remember needs an id, so the state is not saved");
        this._warned = true;
      }
      return false;
    }

    _load() {
      if (!this._canRemember()) return;
      try {
        const saved = localStorage.getItem("rs:switch:" + this.id);
        if (saved !== null) this.checked = saved === "1";
      } catch (error) {
        // Storage can be disabled; the switch still works without saving
      }
    }

    _save() {
      if (!this._canRemember()) return;
      try {
        localStorage.setItem("rs:switch:" + this.id, this.checked ? "1" : "0");
      } catch (error) {
        // Storage can be disabled or full; the switch still works without saving
      }
    }
  }

  customElements.define("rs-switch", RsSwitch);
})();
