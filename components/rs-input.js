// rs-input — Text input with label, hint and validation message (tech doc §7.1.6)
// Requires: nothing
// Covers: New form elements, forms best practices

// How it works: a real <label for> and <input> are built inside the element, and
// the attributes are copied onto the <input>. The browser's Constraint Validation
// API (input.validity) decides if the value is valid. The message appears only
// after the field was left (blur) or a form was submitted, and clears when valid.

(() => {
  if (customElements.get("rs-input")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const TYPES = ["text", "email", "url", "tel", "search", "password", "number"];
  // Keyboard hint for mobile; text and password need none
  const INPUT_MODES = { email: "email", url: "url", tel: "tel", search: "search", number: "decimal" };
  const COPIED = ["name", "placeholder", "pattern", "minlength", "maxlength", "autocomplete"];
  const FLAGS = ["required", "disabled"];
  const STRINGS = ["label", "hint", "type", ...COPIED];
  let counter = 0;

  const CSS = `
rs-input {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-1);
}
rs-input [hidden] {
  display: none !important;
}
rs-input .rs-input__field {
  width: calc(100% - 2 * var(--rs-frame-outset));
  height: var(--rs-control-h);
  margin: var(--rs-frame-outset);
  padding: 0 var(--rs-space-3);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  font: inherit;
  box-shadow: var(--rs-frame-inset);
  transition: background var(--rs-duration-fast) var(--rs-ease);
}
rs-input .rs-input__field::placeholder {
  color: var(--rs-fg-muted);
  opacity: 1;
}
rs-input .rs-input__field:hover:enabled {
  background: var(--rs-surface-hover);
}
rs-input .rs-input__field[aria-invalid="true"] {
  outline: var(--rs-border-width) solid var(--rs-danger);
  outline-offset: var(--rs-frame-outset);
}
rs-input .rs-input__field:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-input .rs-input__field:disabled {
  background: var(--rs-surface);
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
  box-shadow: var(--rs-frame-flat);
  cursor: not-allowed;
}
rs-input .rs-input__hint {
  font-size: var(--rs-text-sm);
  color: var(--rs-fg-muted);
}
rs-input .rs-input__error {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  font-size: var(--rs-text-sm);
  color: var(--rs-danger);
}
rs-input .rs-input__icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
`;

  class RsInput extends HTMLElement {
    // "type" comes first so it is set before "value"
    static observedAttributes = ["label", "hint", "type", "value", ...COPIED, ...FLAGS];

    constructor() {
      super();
      this._built = false;
      this._touched = false;
      this._labelWarned = false;
    }

    connectedCallback() {
      if (!document.getElementById("rs-input-style")) {
        const style = document.createElement("style");
        style.id = "rs-input-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      counter += 1;
      const id = "rs-input-" + counter;

      this._label = document.createElement("label");
      this._label.className = "rs-input__label";
      this._label.htmlFor = id;

      this._input = document.createElement("input");
      this._input.className = "rs-input__field";
      this._input.id = id;

      this._hint = document.createElement("span");
      this._hint.className = "rs-input__hint";
      this._hint.id = id + "-hint";

      this._error = document.createElement("span");
      this._error.className = "rs-input__error";
      this._error.id = id + "-error";
      // Announces the message when it appears after blur
      this._error.setAttribute("aria-live", "polite");
      const icon = document.createElementNS(SVG_NAMESPACE, "svg");
      icon.setAttribute("class", "rs-input__icon");
      icon.setAttribute("viewBox", "0 0 16 16");
      icon.setAttribute("width", "16");
      icon.setAttribute("height", "16");
      icon.setAttribute("aria-hidden", "true");
      const shape = document.createElementNS(SVG_NAMESPACE, "path");
      shape.setAttribute("d", "M5 2h6l3 3v6l-3 3H5l-3-3V5zM5.5 5.5l5 5M10.5 5.5l-5 5");
      icon.append(shape);
      this._errorText = document.createElement("span");
      this._error.append(icon, this._errorText);

      this.append(this._label, this._input, this._hint, this._error);

      this._input.addEventListener("input", () => {
        if (this._touched) this._validate();
        this._emit("rs-input", { value: this._input.value });
      });
      this._input.addEventListener("blur", () => {
        this._touched = true;
        this._validate();
      });
      this._input.addEventListener("change", () => {
        this._emit("rs-change", { value: this._input.value, valid: this._validate() });
      });
      // The browser fires "invalid" on the field when a form is submitted with a bad value
      this._input.addEventListener("invalid", () => {
        this._touched = true;
        this._validate();
      });

      RsInput.observedAttributes.forEach((name) => this._update(name));
      this._validate();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
      this._validate();
    }

    // Before the element is built there is no <input> yet, so use the attribute
    get value() { return this._built ? this._input.value : this.getAttribute("value") || ""; }
    set value(value) {
      if (this._built) this._input.value = value;
      else this.setAttribute("value", value);
    }
    get required() { return this.hasAttribute("required"); }
    set required(value) { this.toggleAttribute("required", Boolean(value)); }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }

    _update(name) {
      const value = this.getAttribute(name);
      if (name === "label") {
        if (value === null && !this._labelWarned) {
          console.warn("rs-input: the label attribute is required");
          this._labelWarned = true;
        }
        this._label.textContent = value || "Label missing";
      } else if (name === "hint") {
        this._hint.textContent = value || "";
        this._hint.hidden = !value;
      } else if (name === "type") {
        this._setType(value);
      } else if (name === "value") {
        this._input.value = value || "";
      } else if (FLAGS.includes(name)) {
        this._input.toggleAttribute(name, value !== null);
      } else if (value === null) {
        this._input.removeAttribute(name);
      } else {
        this._input.setAttribute(name, value);
      }
    }

    _setType(value) {
      let type = value || "text";
      if (!TYPES.includes(type)) {
        console.warn(`rs-input: invalid type "${type}", using "text"`);
        type = "text";
      }
      this._input.type = type;
      if (INPUT_MODES[type]) this._input.setAttribute("inputmode", INPUT_MODES[type]);
      else this._input.removeAttribute("inputmode");
    }

    _validate() {
      const valid = this._input.validity.valid;
      const showError = this._touched && !valid;
      this._input.setAttribute("aria-invalid", String(showError));
      this._error.hidden = !showError;
      this._errorText.textContent = showError ? "Error: " + this._input.validationMessage : "";

      // Only point at the elements that are visible
      const described = [];
      if (!this._hint.hidden) described.push(this._hint.id);
      if (showError) described.push(this._error.id);
      if (described.length) this._input.setAttribute("aria-describedby", described.join(" "));
      else this._input.removeAttribute("aria-describedby");
      return valid;
    }

    _emit(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
    }
  }

  STRINGS.forEach((name) => {
    Object.defineProperty(RsInput.prototype, name, {
      get() { return this.getAttribute(name) || ""; },
      set(value) { this.setAttribute(name, value); },
    });
  });

  customElements.define("rs-input", RsInput);
})();
