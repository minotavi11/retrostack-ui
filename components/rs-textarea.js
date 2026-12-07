// rs-textarea — Multi-line input with a live character counter (tech doc §7.1.7)
// Requires: nothing
// Covers: New form elements (textarea, output)

// How it works: a real <label for> and <textarea> are built inside the element. An <output>
// shows "n / max". The native maxlength is NOT used (it would stop typing); instead, going
// over the limit turns the counter red, shows an error and sets a custom validity so a
// form cannot be submitted. The counter text is updated at most every 300 ms so the
// screen reader does not announce every key.

(() => {
  if (customElements.get("rs-textarea")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const COUNTER_DELAY = 300;
  const COPIED = ["name", "placeholder"];
  const FLAGS = ["required", "disabled"];
  let counter = 0;

  const CSS = `
rs-textarea {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-1);
}
rs-textarea [hidden] {
  display: none !important;
}
rs-textarea .rs-textarea__field {
  box-sizing: border-box;
  width: calc(100% - 2 * var(--rs-frame-outset));
  height: 88px;
  margin: var(--rs-frame-outset);
  padding: var(--rs-space-2) var(--rs-space-3);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  font: inherit;
  resize: none;
  box-shadow: var(--rs-frame-inset);
  transition: background var(--rs-duration-fast) var(--rs-ease);
}
rs-textarea .rs-textarea__field::placeholder {
  color: var(--rs-fg-muted);
  opacity: 1;
}
rs-textarea .rs-textarea__field:hover:enabled {
  background: var(--rs-surface-hover);
}
rs-textarea .rs-textarea__field[aria-invalid="true"] {
  outline: var(--rs-border-width) solid var(--rs-danger);
  outline-offset: var(--rs-frame-outset);
}
rs-textarea .rs-textarea__field:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-textarea .rs-textarea__field:disabled {
  background: var(--rs-surface);
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
  box-shadow: var(--rs-frame-flat);
  cursor: not-allowed;
}
rs-textarea .rs-textarea__counter {
  align-self: flex-end;
  font: var(--rs-text-sm) var(--rs-font-mono);
  color: var(--rs-fg-muted);
}
rs-textarea .rs-textarea__counter--over {
  color: var(--rs-danger);
}
rs-textarea .rs-textarea__error {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  font-size: var(--rs-text-sm);
  color: var(--rs-danger);
}
rs-textarea .rs-textarea__icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
`;

  class RsTextarea extends HTMLElement {
    static observedAttributes = ["label", "rows", "maxlength", "value", ...COPIED, ...FLAGS];

    constructor() {
      super();
      this._built = false;
      this._touched = false;
      this._timer = null;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-textarea-style")) {
        const style = document.createElement("style");
        style.id = "rs-textarea-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) {
        // The count may be out of date after the element was moved or reconnected
        this._showCounter();
        return;
      }
      this._built = true;

      counter += 1;
      const id = "rs-textarea-" + counter;

      this._label = document.createElement("label");
      this._label.className = "rs-textarea__label";
      this._label.htmlFor = id;

      this._field = document.createElement("textarea");
      this._field.className = "rs-textarea__field";
      this._field.id = id;

      this._counter = document.createElement("output");
      this._counter.className = "rs-textarea__counter";
      this._counter.setAttribute("aria-live", "polite");
      this._counter.htmlFor.add(id);

      this._error = document.createElement("span");
      this._error.className = "rs-textarea__error";
      this._error.id = id + "-error";
      this._error.setAttribute("aria-live", "polite");
      const icon = document.createElementNS(SVG_NAMESPACE, "svg");
      icon.setAttribute("class", "rs-textarea__icon");
      icon.setAttribute("viewBox", "0 0 16 16");
      icon.setAttribute("width", "16");
      icon.setAttribute("height", "16");
      icon.setAttribute("aria-hidden", "true");
      const shape = document.createElementNS(SVG_NAMESPACE, "path");
      shape.setAttribute("d", "M5 2h6l3 3v6l-3 3H5l-3-3V5zM5.5 5.5l5 5M10.5 5.5l-5 5");
      icon.append(shape);
      this._errorText = document.createElement("span");
      this._error.append(icon, this._errorText);

      this.append(this._label, this._field, this._counter, this._error);

      this._field.addEventListener("input", () => {
        this._check();
        this._scheduleCounter();
        this.dispatchEvent(new CustomEvent("rs-input", {
          bubbles: true,
          composed: true,
          detail: { value: this._field.value },
        }));
      });
      this._field.addEventListener("blur", () => {
        this._touched = true;
        this._check();
      });
      // The browser fires "invalid" when a form is submitted with a bad value
      this._field.addEventListener("invalid", () => {
        this._touched = true;
        this._check();
      });

      RsTextarea.observedAttributes.forEach((name) => this._update(name));
      this._check();
      this._showCounter();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
      this._check();
      this._showCounter();
    }

    disconnectedCallback() {
      clearTimeout(this._timer);
      this._timer = null;
    }

    // Before the element is built there is no <textarea> yet, so use the attribute
    get value() { return this._built ? this._field.value : this.getAttribute("value") || ""; }
    set value(value) {
      if (this._built) {
        this._field.value = value;
        this._check();
        this._showCounter();
      } else {
        this.setAttribute("value", value);
      }
    }
    get required() { return this.hasAttribute("required"); }
    set required(value) { this.toggleAttribute("required", Boolean(value)); }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get rows() { return this.getAttribute("rows") || ""; }
    set rows(value) { this.setAttribute("rows", value); }
    get maxlength() { return this.getAttribute("maxlength") || ""; }
    set maxlength(value) { this.setAttribute("maxlength", value); }
    get name() { return this.getAttribute("name") || ""; }
    set name(value) { this.setAttribute("name", value); }
    get placeholder() { return this.getAttribute("placeholder") || ""; }
    set placeholder(value) { this.setAttribute("placeholder", value); }

    _update(name) {
      const value = this.getAttribute(name);
      if (name === "label") {
        if (!this.label) this._warnOnce("the label attribute is required");
        this._label.textContent = value || "Label missing";
      } else if (name === "rows") {
        const rows = this._number("rows");
        if (rows) {
          this._field.rows = rows;
          this._field.style.height = "auto";
        } else {
          this._field.removeAttribute("rows");
          this._field.style.height = "";
        }
      } else if (name === "value") {
        // defaultValue is what form.reset() restores
        this._field.defaultValue = value || "";
        this._field.value = value || "";
      } else if (FLAGS.includes(name)) {
        this._field[name] = value !== null;
      } else if (COPIED.includes(name)) {
        if (value === null) this._field.removeAttribute(name);
        else this._field.setAttribute(name, value);
      }
    }

    // Returns the whole number from rows / maxlength, or 0 when missing or invalid
    _number(name) {
      const raw = this.getAttribute(name);
      if (raw === null) return 0;
      const number = parseInt(raw, 10);
      if (!Number.isFinite(number) || number < 1) {
        this._warnOnce(`${name} "${raw}" must be a whole number of at least 1, ignoring it`);
        return 0;
      }
      return number;
    }

    _check() {
      const max = this._number("maxlength");
      const over = max ? Math.max(0, this._field.value.length - max) : 0;
      this._field.setCustomValidity(over ? `${over} characters over the limit.` : "");

      // The over-limit error shows at once; other errors only after the field was left
      const showError = over > 0 || (this._touched && !this._field.validity.valid);
      this._field.setAttribute("aria-invalid", String(showError));
      this._error.hidden = !showError;
      this._errorText.textContent = showError ? "Error: " + this._field.validationMessage : "";
      this._counter.classList.toggle("rs-textarea__counter--over", over > 0);

      if (showError) this._field.setAttribute("aria-describedby", this._error.id);
      else this._field.removeAttribute("aria-describedby");
    }

    _scheduleCounter() {
      if (this._timer !== null) return;
      this._timer = setTimeout(() => {
        this._timer = null;
        this._showCounter();
      }, COUNTER_DELAY);
    }

    _showCounter() {
      const max = this._number("maxlength");
      this._counter.hidden = !max;
      this._counter.textContent = max ? `${this._field.value.length} / ${max}` : "";
    }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-textarea: " + message);
    }
  }

  customElements.define("rs-textarea", RsTextarea);
})();
