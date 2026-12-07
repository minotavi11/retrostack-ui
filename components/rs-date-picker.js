// rs-date-picker — Date input with weekday readout (tech doc §7.1.10)
// Requires: nothing
// Covers: New form elements (date), Date

// How it works: a real <label for> and <input type="date"> are built inside the element.
// The browser decides if the date is valid (input.validity, min and max included).
// Below the field a readout shows the weekday and "in N days", computed with Date.
// The error message appears after the field was left or changed, and clears when valid.

(() => {
  if (customElements.get("rs-date-picker")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
  let counter = 0;

  const CSS = `
rs-date-picker {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-1);
}
rs-date-picker [hidden] {
  display: none !important;
}
rs-date-picker .rs-date-picker__field {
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
rs-date-picker .rs-date-picker__field:hover {
  background: var(--rs-surface-hover);
}
rs-date-picker .rs-date-picker__field[aria-invalid="true"] {
  outline: var(--rs-border-width) solid var(--rs-danger);
  outline-offset: var(--rs-frame-outset);
}
rs-date-picker .rs-date-picker__field:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-date-picker .rs-date-picker__readout {
  font-size: var(--rs-text-sm);
  color: var(--rs-fg-muted);
}
rs-date-picker .rs-date-picker__error {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  font-size: var(--rs-text-sm);
  color: var(--rs-danger);
}
rs-date-picker .rs-date-picker__icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
`;

  // Turns "2026-12-08" into a local Date, or null. Months are 0-based, so we
  // build the Date and compare the parts back to reject days like 2026-02-31.
  function parseIso(text) {
    const match = ISO_DATE.exec(text || "");
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(year, month, day);
    const same = date.getFullYear() === year && date.getMonth() === month && date.getDate() === day;
    return same ? date : null;
  }

  class RsDatePicker extends HTMLElement {
    static observedAttributes = ["label", "min", "max", "name", "required", "value"];

    constructor() {
      super();
      this._built = false;
      this._touched = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-date-picker-style")) {
        const style = document.createElement("style");
        style.id = "rs-date-picker-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      counter += 1;
      const id = "rs-date-picker-" + counter;

      this._label = document.createElement("label");
      this._label.className = "rs-date-picker__label";
      this._label.htmlFor = id;

      this._input = document.createElement("input");
      this._input.type = "date";
      this._input.className = "rs-date-picker__field";
      this._input.id = id;

      this._readout = document.createElement("span");
      this._readout.className = "rs-date-picker__readout";
      this._readout.id = id + "-readout";
      // Read through aria-describedby when the field gets focus, so no aria-live (it would speak twice)

      this._error = document.createElement("span");
      this._error.className = "rs-date-picker__error";
      this._error.id = id + "-error";
      this._error.setAttribute("aria-live", "polite");
      const icon = document.createElementNS(SVG_NAMESPACE, "svg");
      icon.setAttribute("class", "rs-date-picker__icon");
      icon.setAttribute("viewBox", "0 0 16 16");
      icon.setAttribute("width", "16");
      icon.setAttribute("height", "16");
      icon.setAttribute("aria-hidden", "true");
      const shape = document.createElementNS(SVG_NAMESPACE, "path");
      shape.setAttribute("d", "M5 2h6l3 3v6l-3 3H5l-3-3V5zM5.5 5.5l5 5M10.5 5.5l-5 5");
      icon.append(shape);
      this._errorText = document.createElement("span");
      this._error.append(icon, this._errorText);

      this.append(this._label, this._input, this._readout, this._error);

      this._input.addEventListener("input", () => {
        if (this._touched) this._refresh();
        else this._showReadout();
      });
      this._input.addEventListener("blur", () => {
        this._touched = true;
        this._refresh();
      });
      this._input.addEventListener("change", () => {
        this._touched = true;
        this._refresh();
        const value = this._input.value;
        this._emit("rs-change", { value, date: parseIso(value) });
      });
      // The browser fires "invalid" on the field when a form is submitted with a bad value
      this._input.addEventListener("invalid", () => {
        this._touched = true;
        this._refresh();
      });

      RsDatePicker.observedAttributes.forEach((name) => this._update(name));
      this._refresh();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
      this._refresh();
    }

    // Before the element is built there is no <input> yet, so use the attribute
    get value() { return this._built ? this._input.value : this.getAttribute("value") || ""; }
    set value(value) {
      if (this._built) {
        this._input.value = value;
        this._refresh();
      } else {
        this.setAttribute("value", value);
      }
    }
    get date() { return parseIso(this.value); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get name() { return this.getAttribute("name") || ""; }
    set name(value) { this.setAttribute("name", value); }
    get min() { return this.getAttribute("min") || ""; }
    set min(value) { this.setAttribute("min", value); }
    get max() { return this.getAttribute("max") || ""; }
    set max(value) { this.setAttribute("max", value); }
    get required() { return this.hasAttribute("required"); }
    set required(value) { this.toggleAttribute("required", Boolean(value)); }

    _update(name) {
      const value = this.getAttribute(name);
      if (name === "label") {
        if (value === null) this._warnOnce("label", "the label attribute is required");
        this._label.textContent = value || "Label missing";
      } else if (name === "required") {
        this._input.toggleAttribute("required", value !== null);
      } else if (name === "value") {
        const valid = value === null || parseIso(value) !== null;
        if (!valid) this._warnOnce("value", `invalid value "${value}", use YYYY-MM-DD`);
        this._input.value = valid && value !== null ? value : "";
      } else if (value === null) {
        this._input.removeAttribute(name);
      } else if (name !== "name" && parseIso(value) === null) {
        this._warnOnce(name, `invalid ${name} "${value}", use YYYY-MM-DD`);
        this._input.removeAttribute(name);
      } else {
        this._input.setAttribute(name, value);
      }
      if (name === "min" || name === "max") this._checkRange();
    }

    _checkRange() {
      const min = parseIso(this._input.min);
      const max = parseIso(this._input.max);
      if (min && max && min > max) this._warnOnce("range", "min is after max, no date can be valid");
    }

    _refresh() {
      this._showReadout();
      const validity = this._input.validity;
      let message = "";
      if (validity.badInput) message = "that date does not exist. Use YYYY-MM-DD.";
      else if (validity.valueMissing) message = "pick a date.";
      else if (validity.rangeUnderflow) message = "pick a date on or after " + this._input.min + ".";
      else if (validity.rangeOverflow) message = "pick a date on or before " + this._input.max + ".";

      const showError = this._touched && message !== "";
      this._input.setAttribute("aria-invalid", String(showError));
      this._error.hidden = !showError;
      this._errorText.textContent = showError ? "Error: " + message : "";
      const described = [];
      if (!this._readout.hidden) described.push(this._readout.id);
      if (showError) described.push(this._error.id);
      if (described.length) this._input.setAttribute("aria-describedby", described.join(" "));
      else this._input.removeAttribute("aria-describedby");
    }

    _showReadout() {
      const date = parseIso(this._input.value);
      this._readout.hidden = date === null;
      if (date === null) {
        this._readout.textContent = "";
        return;
      }
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      // Round, because a day can be 23 or 25 hours long when the clock changes
      const days = Math.round((date - today) / MS_PER_DAY);
      let when = "in " + days + " days";
      if (days === 0) when = "today";
      else if (days === 1) when = "tomorrow";
      else if (days === -1) when = "yesterday";
      else if (days < 0) when = Math.abs(days) + " days ago";
      this._readout.textContent = WEEKDAYS[date.getDay()] + ", " + when;
    }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-date-picker: " + message);
    }

    _emit(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
    }
  }

  customElements.define("rs-date-picker", RsDatePicker);
})();
