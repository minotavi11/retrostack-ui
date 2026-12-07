// rs-radio — Radio button with an animated dot (tech doc §7.1.5)
// Requires: nothing
// Covers: SVG animated

// How it works: a real <input type="radio"> sits invisibly on top of the box, so the
// browser handles grouping by "name", arrow keys and forms. The dot is a stepped octagon
// (an SVG path) that CSS scales from 0 to 1 when the input is :checked. When the user picks
// a radio, the "checked" attributes of the whole group are synced to the real state.

(() => {
  if (customElements.get("rs-radio")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  const CSS = `
rs-radio {
  display: inline-flex;
}
rs-radio .rs-radio__row {
  display: inline-flex;
  align-items: center;
  gap: var(--rs-space-2);
  min-height: var(--rs-control-h);
  cursor: pointer;
}
rs-radio[disabled] .rs-radio__row {
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
  cursor: not-allowed;
}
rs-radio .rs-radio__box {
  position: relative;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: calc(var(--rs-space-4) + var(--rs-space-1));
  height: calc(var(--rs-space-4) + var(--rs-space-1));
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-inset);
  transition: background var(--rs-duration-fast) var(--rs-ease);
}
rs-radio .rs-radio__input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;
}
rs-radio:not([disabled]) .rs-radio__row:hover .rs-radio__box {
  background: var(--rs-surface-hover);
}
rs-radio .rs-radio__input:focus-visible + .rs-radio__svg {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-radio[disabled] .rs-radio__box {
  background: var(--rs-surface);
  color: var(--rs-fg-disabled);
  box-shadow: var(--rs-frame-flat);
}
rs-radio .rs-radio__svg {
  width: var(--rs-space-4);
  height: var(--rs-space-4);
  pointer-events: none;
  shape-rendering: crispEdges;
}
rs-radio .rs-radio__dot {
  fill: currentColor;
  transform: scale(0);
  transform-origin: 50% 50%;
  transition: transform var(--rs-duration-normal) var(--rs-ease);
}
rs-radio .rs-radio__input:checked + .rs-radio__svg .rs-radio__dot {
  transform: scale(1);
}
`;

  class RsRadio extends HTMLElement {
    static observedAttributes = ["label", "name", "value", "checked", "disabled"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-radio-style")) {
        const style = document.createElement("style");
        style.id = "rs-radio-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      const row = document.createElement("label");
      row.className = "rs-radio__row";

      const box = document.createElement("span");
      box.className = "rs-radio__box";

      this._input = document.createElement("input");
      this._input.type = "radio";
      this._input.className = "rs-radio__input";

      // Stepped octagon: straight edges only, so nothing is round
      const svg = document.createElementNS(SVG_NAMESPACE, "svg");
      svg.setAttribute("class", "rs-radio__svg");
      svg.setAttribute("viewBox", "0 0 16 16");
      svg.setAttribute("aria-hidden", "true");
      const dot = document.createElementNS(SVG_NAMESPACE, "path");
      dot.setAttribute("class", "rs-radio__dot");
      dot.setAttribute("d", "M6 3h4l3 3v4l-3 3H6l-3-3V6z");
      svg.append(dot);
      box.append(this._input, svg);

      this._text = document.createElement("span");
      this._text.className = "rs-radio__label";
      row.append(box, this._text);
      this.append(row);

      // "change" fires only on the radio that just became selected
      this._input.addEventListener("change", () => {
        this._syncGroup();
        this.dispatchEvent(new CustomEvent("rs-change", {
          bubbles: true,
          composed: true,
          detail: { value: this._input.value },
        }));
      });

      RsRadio.observedAttributes.forEach((name) => this._update(name));
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
    }

    // Before the element is built there is no <input> yet, so use the attribute
    get checked() { return this._built ? this._input.checked : this.hasAttribute("checked"); }
    set checked(value) { this.toggleAttribute("checked", Boolean(value)); }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get name() { return this.getAttribute("name") || ""; }
    set name(value) { this.setAttribute("name", value); }
    get value() { return this._built ? this._input.value : this.getAttribute("value") || "on"; }
    set value(value) { this.setAttribute("value", value); }

    _update(name) {
      if (name === "label") {
        if (!this.label) this._warnOnce("the label attribute is required");
        this._text.textContent = this.label || "Label missing";
      } else if (name === "name") {
        if (!this.name) this._warnOnce("the name attribute is required to form a group");
        this._input.name = this.name;
      } else if (name === "value") {
        this._input.value = this.getAttribute("value") || "on";
      } else {
        this._input[name] = this.hasAttribute(name);
        // Selecting one radio unchecks the others, so their attributes must follow
        if (name === "checked") this._syncGroup();
      }
    }

    // The browser unchecks the other radios of the group (same name, same form);
    // copy the real state of each input into its checked attribute
    _syncGroup() {
      document.querySelectorAll("rs-radio").forEach((radio) => {
        if (!radio._built || radio.name !== this.name) return;
        if (radio._input.form !== this._input.form) return;
        radio.toggleAttribute("checked", radio._input.checked);
      });
    }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-radio: " + message);
    }
  }

  customElements.define("rs-radio", RsRadio);
})();
