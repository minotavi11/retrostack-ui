// rs-select — Dropdown with datalist autocomplete (tech doc §7.1.9)
// Requires: nothing
// Covers: New form elements (datalist)

// How it works: a real <input list="..."> is linked to a <datalist>. The browser shows and
// filters the pop-up while the user types. The options come from the "options" attribute
// (comma list) or from child <option> elements, which are read once and then removed.
// With "strict", a value that is not in the list sets a custom validity message.

(() => {
  if (customElements.get("rs-select")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  let counter = 0;

  const CSS = `
rs-select {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-1);
}
rs-select [hidden] {
  display: none !important;
}
rs-select > option {
  display: none;
}
rs-select .rs-select__wrap {
  position: relative;
  margin: var(--rs-frame-outset);
}
rs-select .rs-select__field {
  box-sizing: border-box;
  width: 100%;
  height: var(--rs-control-h);
  padding: 0 calc(var(--rs-control-h) + var(--rs-space-1)) 0 var(--rs-space-3);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  font: inherit;
  box-shadow: var(--rs-frame-inset);
  transition: background var(--rs-duration-fast) var(--rs-ease);
}
rs-select .rs-select__field::placeholder {
  color: var(--rs-fg-muted);
  opacity: 1;
}
/* The browser's own arrow is made invisible but stays clickable beside our chevron */
rs-select .rs-select__field::-webkit-calendar-picker-indicator {
  opacity: 0;
  width: var(--rs-control-h);
  cursor: pointer;
}
rs-select .rs-select__field:hover:enabled {
  background: var(--rs-surface-hover);
}
rs-select .rs-select__field[aria-invalid="true"] {
  outline: var(--rs-border-width) solid var(--rs-danger);
  outline-offset: var(--rs-frame-outset);
}
rs-select .rs-select__field:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-select .rs-select__field:disabled {
  background: var(--rs-surface);
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
  box-shadow: var(--rs-frame-flat);
  cursor: not-allowed;
}
rs-select .rs-select__chevron {
  position: absolute;
  top: 0;
  right: var(--rs-space-2);
  bottom: 0;
  margin: auto 0;
  width: var(--rs-space-4);
  height: var(--rs-space-4);
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  cursor: pointer;
  shape-rendering: crispEdges;
}
rs-select .rs-select__error {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  font-size: var(--rs-text-sm);
  color: var(--rs-danger);
}
rs-select .rs-select__icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
`;

  function svgIcon(className, path, size) {
    const svg = document.createElementNS(SVG_NAMESPACE, "svg");
    svg.setAttribute("class", className);
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", size);
    svg.setAttribute("height", size);
    svg.setAttribute("aria-hidden", "true");
    const shape = document.createElementNS(SVG_NAMESPACE, "path");
    shape.setAttribute("d", path);
    svg.append(shape);
    return svg;
  }

  class RsSelect extends HTMLElement {
    static observedAttributes = ["label", "options", "value", "name", "strict", "disabled"];

    constructor() {
      super();
      this._built = false;
      this._touched = false;
      this._childOptions = [];
      this._onReady = null;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-select-style")) {
        const style = document.createElement("style");
        style.id = "rs-select-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      // The <option> children stay in place (CSS hides them). While the page is still
      // loading they may not be parsed yet, so they are read again once it is ready.
      this._readChildOptions();
      if (document.readyState === "loading") {
        this._onReady = () => {
          this._onReady = null;
          this._readChildOptions();
          this._fillList();
          this._validate();
        };
        document.addEventListener("DOMContentLoaded", this._onReady, { once: true });
      }

      counter += 1;
      const id = "rs-select-" + counter;

      this._label = document.createElement("label");
      this._label.className = "rs-select__label";
      this._label.htmlFor = id;

      const wrap = document.createElement("div");
      wrap.className = "rs-select__wrap";
      this._input = document.createElement("input");
      this._input.className = "rs-select__field";
      this._input.id = id;
      this._input.setAttribute("list", id + "-list");
      this._input.setAttribute("autocomplete", "off");
      this._datalist = document.createElement("datalist");
      this._datalist.id = id + "-list";
      const chevron = svgIcon("rs-select__chevron", "M3 6l5 5 5-5", "16");
      // Outside Chromium the browser draws no clickable arrow, so the chevron focuses the field
      chevron.addEventListener("click", () => {
        this._input.focus();
        try {
          if (typeof this._input.showPicker === "function") this._input.showPicker();
        } catch (error) {
          // showPicker can throw (disabled field, no user gesture); focus alone is enough
        }
      });
      wrap.append(this._input, chevron, this._datalist);

      this._error = document.createElement("span");
      this._error.className = "rs-select__error";
      this._error.id = id + "-error";
      this._error.setAttribute("aria-live", "polite");
      this._errorText = document.createElement("span");
      this._error.append(svgIcon("rs-select__icon", "M5 2h6l3 3v6l-3 3H5l-3-3V5zM5.5 5.5l5 5M10.5 5.5l-5 5", "16"), this._errorText);

      this.append(this._label, wrap, this._error);

      this._input.addEventListener("input", () => this._validate());
      this._input.addEventListener("blur", () => {
        this._touched = true;
        this._validate();
      });
      this._input.addEventListener("change", () => {
        this._touched = true;
        this.dispatchEvent(new CustomEvent("rs-change", {
          bubbles: true,
          composed: true,
          detail: { value: this._input.value, valid: this._validate() },
        }));
      });
      // The browser fires "invalid" when a form is submitted with a bad value
      this._input.addEventListener("invalid", () => {
        this._touched = true;
        this._validate();
      });

      RsSelect.observedAttributes.forEach((name) => this._update(name));
      this._validate();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
      this._validate();
    }

    disconnectedCallback() {
      if (this._onReady) document.removeEventListener("DOMContentLoaded", this._onReady);
      this._onReady = null;
    }

    // Before the element is built there is no <input> yet, so use the attribute
    get value() { return this._built ? this._input.value : this.getAttribute("value") || ""; }
    set value(value) {
      if (this._built) {
        this._input.value = value;
        this._validate();
      } else {
        this.setAttribute("value", value);
      }
    }
    get strict() { return this.hasAttribute("strict"); }
    set strict(value) { this.toggleAttribute("strict", Boolean(value)); }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get options() { return this.getAttribute("options") || ""; }
    set options(value) { this.setAttribute("options", value); }
    get name() { return this.getAttribute("name") || ""; }
    set name(value) { this.setAttribute("name", value); }

    _update(name) {
      if (name === "label") {
        if (!this.label) this._warnOnce("the label attribute is required");
        this._label.textContent = this.label || "Label missing";
      } else if (name === "options") {
        this._fillList();
      } else if (name === "value") {
        this._input.value = this.getAttribute("value") || "";
      } else if (name === "name") {
        this._input.name = this.name;
      } else if (name === "disabled") {
        this._input.disabled = this.disabled;
      }
    }

    _readChildOptions() {
      this._childOptions = Array.from(this.querySelectorAll(":scope > option")).map((option) => {
        const text = option.text.trim();
        // Keep the visible text as a label only when it differs from the value
        return { value: option.value, label: text !== option.value ? text : "" };
      });
    }

    // The options attribute wins; without it the child <option> elements are used
    _items() {
      if (!this.options) return this._childOptions;
      return this.options.split(",")
        .map((item) => item.trim())
        .filter((item) => item !== "")
        .map((item) => ({ value: item, label: "" }));
    }

    _values() {
      return this._items().map((item) => item.value);
    }

    _fillList() {
      this._datalist.replaceChildren();
      this._items().forEach((item) => {
        const option = document.createElement("option");
        option.value = item.value;
        if (item.label) option.label = item.label;
        this._datalist.append(option);
      });
    }

    _validate() {
      const value = this._input.value;
      const unknown = this.strict && value !== "" && !this._values().includes(value);
      this._input.setCustomValidity(unknown ? "Pick a value from the list." : "");

      const valid = this._input.validity.valid;
      const showError = this._touched && !valid;
      this._input.setAttribute("aria-invalid", String(showError));
      this._error.hidden = !showError;
      this._errorText.textContent = showError ? "Error: " + this._input.validationMessage : "";
      if (showError) this._input.setAttribute("aria-describedby", this._error.id);
      else this._input.removeAttribute("aria-describedby");
      return valid;
    }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-select: " + message);
    }
  }

  customElements.define("rs-select", RsSelect);
})();
