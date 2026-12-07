// rs-color-picker — Colour input with palette swatches (tech doc §7.1.11)
// Requires: nothing (optionally hears rs-theme-change, tech doc §5.7)
// Covers: New form elements (color)

// How it works: a real <label for> and <input type="color"> are built inside the element,
// next to a row of swatch buttons. Clicking a swatch sets the colour. The default palette
// is read from the --rs-series-* tokens, or from the palette attribute (comma-separated).
// The selected swatch has a pressed frame and a check mark, so colour is not the only signal.

(() => {
  if (customElements.get("rs-color-picker")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const HEX_COLOR = /^#[0-9a-f]{6}$/i;
  // The native colour input starts black when it has no value
  const DEFAULT_VALUE = "#000000";
  const SERIES_TOKENS = ["--rs-series-1", "--rs-series-2", "--rs-series-3", "--rs-series-4", "--rs-series-5", "--rs-series-6"];
  let counter = 0;

  const CSS = `
rs-color-picker {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-1);
}
rs-color-picker .rs-color-picker__row {
  display: flex;
  align-items: center;
  gap: var(--rs-space-2);
}
rs-color-picker .rs-color-picker__field {
  width: var(--rs-control-h);
  height: var(--rs-control-h);
  margin: var(--rs-frame-outset);
  padding: var(--rs-space-1);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
  cursor: pointer;
}
rs-color-picker .rs-color-picker__field:focus-visible,
rs-color-picker .rs-color-picker__swatch:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-color-picker .rs-color-picker__hex {
  font-family: var(--rs-font-mono);
}
rs-color-picker .rs-color-picker__swatches {
  display: flex;
  flex-wrap: wrap;
  gap: var(--rs-space-1);
}
rs-color-picker .rs-color-picker__swatch {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--rs-control-h);
  height: var(--rs-control-h);
  margin: var(--rs-frame-outset);
  padding: 0;
  border: 0;
  border-radius: var(--rs-radius);
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-color-picker .rs-color-picker__swatch:hover:not([aria-pressed="true"]) {
  box-shadow: var(--rs-frame-flat);
}
rs-color-picker .rs-color-picker__swatch[aria-pressed="true"] {
  box-shadow: var(--rs-frame-pressed);
}
rs-color-picker .rs-color-picker__check {
  display: none;
  padding: var(--rs-space-1);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-flat);
  fill: none;
  stroke: currentColor;
  stroke-width: 3;
  shape-rendering: crispEdges;
}
rs-color-picker .rs-color-picker__swatch[aria-pressed="true"] .rs-color-picker__check {
  display: block;
}
`;

  class RsColorPicker extends HTMLElement {
    static observedAttributes = ["label", "value", "palette"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      // The last colour we showed; the native input has already changed when its event fires
      this._value = DEFAULT_VALUE;
      this._onThemeChange = () => {
        if (!this.hasAttribute("palette")) this._buildSwatches();
      };
    }

    connectedCallback() {
      if (!document.getElementById("rs-color-picker-style")) {
        const style = document.createElement("style");
        style.id = "rs-color-picker-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      // Colours come from the theme tokens, which a custom theme can change
      document.addEventListener("rs-theme-change", this._onThemeChange);

      if (this._built) return;
      this._built = true;

      counter += 1;
      const id = "rs-color-picker-" + counter;

      this._label = document.createElement("label");
      this._label.className = "rs-color-picker__label";
      this._label.htmlFor = id;

      this._input = document.createElement("input");
      this._input.type = "color";
      this._input.className = "rs-color-picker__field";
      this._input.id = id;

      this._hex = document.createElement("span");
      this._hex.className = "rs-color-picker__hex";

      const row = document.createElement("div");
      row.className = "rs-color-picker__row";
      row.append(this._input, this._hex);

      this._swatches = document.createElement("div");
      this._swatches.className = "rs-color-picker__swatches";
      this._swatches.setAttribute("role", "group");

      this.append(this._label, row, this._swatches);

      // "change" fires when the native dialog is confirmed, not on every drag
      this._input.addEventListener("change", () => this._pick(this._input.value));
      this._swatches.addEventListener("click", (event) => {
        const swatch = event.target.closest(".rs-color-picker__swatch");
        if (swatch) this._pick(swatch.dataset.color);
      });

      RsColorPicker.observedAttributes.forEach((name) => this._update(name));
      this._buildSwatches();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
      if (name === "palette") this._buildSwatches();
    }

    disconnectedCallback() {
      document.removeEventListener("rs-theme-change", this._onThemeChange);
    }

    // Before the element is built there is no <input> yet, so use the attribute
    get value() { return this._built ? this._input.value : this.getAttribute("value") || DEFAULT_VALUE; }
    set value(value) {
      if (this._built) this._setValue(value);
      else this.setAttribute("value", value);
    }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get palette() { return this.getAttribute("palette") || ""; }
    set palette(value) { this.setAttribute("palette", value); }

    _update(name) {
      const value = this.getAttribute(name);
      if (name === "label") {
        if (value === null) this._warnOnce("label", "the label attribute is required");
        this._label.textContent = value || "Label missing";
        this._swatches.setAttribute("aria-label", (value || "Colour") + " palette");
      } else if (name === "value") {
        this._setValue(value);
      }
    }

    // Shows a colour without firing an event (used for attribute and property changes)
    _setValue(value) {
      let color = DEFAULT_VALUE;
      if (value === null || value === "") {
        color = DEFAULT_VALUE;
      } else if (HEX_COLOR.test(value)) {
        color = value.toLowerCase();
      } else {
        this._warnOnce("value", `invalid value "${value}", use #rrggbb`);
      }
      this._value = color;
      this._input.value = color;
      this._hex.textContent = color;
      this._swatches.querySelectorAll(".rs-color-picker__swatch").forEach((swatch) => {
        swatch.setAttribute("aria-pressed", String(swatch.dataset.color === color));
      });
    }

    // A real user change: show it and tell the page
    _pick(value) {
      const before = this._value;
      this._setValue(value);
      if (this._value !== before) this._emit("rs-change", { value: this._value });
    }

    _paletteColors() {
      const colors = [];
      const attribute = this.getAttribute("palette");
      if (attribute !== null) {
        attribute.split(",").forEach((part) => {
          const color = part.trim().toLowerCase();
          if (HEX_COLOR.test(color)) colors.push(color);
          else this._warnOnce("palette", `ignored invalid palette colour "${part.trim()}"`);
        });
        if (colors.length > 0) return colors;
        this._warnOnce("palette-empty", "palette has no valid colours, using the theme palette");
      }
      const styles = getComputedStyle(this);
      SERIES_TOKENS.forEach((token) => {
        const color = styles.getPropertyValue(token).trim().toLowerCase();
        if (HEX_COLOR.test(color)) colors.push(color);
      });
      return colors;
    }

    _buildSwatches() {
      const swatches = this._paletteColors().map((color) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "rs-color-picker__swatch";
        button.dataset.color = color;
        button.style.background = color;
        button.setAttribute("aria-label", color);
        const check = document.createElementNS(SVG_NAMESPACE, "svg");
        check.setAttribute("class", "rs-color-picker__check");
        check.setAttribute("viewBox", "0 0 16 16");
        check.setAttribute("width", "16");
        check.setAttribute("height", "16");
        check.setAttribute("aria-hidden", "true");
        const mark = document.createElementNS(SVG_NAMESPACE, "path");
        mark.setAttribute("d", "M2 8l4 4 8-8");
        check.append(mark);
        button.append(check);
        return button;
      });
      this._swatches.replaceChildren(...swatches);
      this._setValue(this._input.value);
    }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-color-picker: " + message);
    }

    _emit(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
    }
  }

  customElements.define("rs-color-picker", RsColorPicker);
})();
