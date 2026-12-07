// rs-checkbox — Checkbox whose checkmark draws itself (tech doc §7.1.4)
// Requires: nothing
// Covers: SVG animated, advanced SVG (clipPath)

// How it works: a real <input type="checkbox"> sits invisibly on top of the box,
// so clicks, Space, forms and focus are all native. CSS reads the input's own
// :checked / :indeterminate state and draws the SVG check by moving stroke-dashoffset.
// A clipPath keeps the strokes inside the box. "required" shows an error after a change
// or a failed form submit.

(() => {
  if (customElements.get("rs-checkbox")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const FLAGS = ["checked", "indeterminate", "disabled", "required"];
  let counter = 0;

  const CSS = `
rs-checkbox {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-1);
}
rs-checkbox [hidden] {
  display: none !important;
}
rs-checkbox .rs-checkbox__row {
  display: inline-flex;
  align-items: center;
  gap: var(--rs-space-2);
  min-height: var(--rs-control-h);
  cursor: pointer;
}
rs-checkbox[disabled] .rs-checkbox__row {
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
  cursor: not-allowed;
}
rs-checkbox .rs-checkbox__box {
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
rs-checkbox .rs-checkbox__input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: inherit;
}
rs-checkbox:not([disabled]) .rs-checkbox__row:hover .rs-checkbox__box {
  background: var(--rs-surface-hover);
}
rs-checkbox .rs-checkbox__input:focus-visible + .rs-checkbox__svg {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-checkbox .rs-checkbox__input[aria-invalid="true"] ~ .rs-checkbox__svg {
  outline: var(--rs-border-width) solid var(--rs-danger);
  outline-offset: var(--rs-frame-outset);
}
rs-checkbox[disabled] .rs-checkbox__box {
  background: var(--rs-surface);
  color: var(--rs-fg-disabled);
  box-shadow: var(--rs-frame-flat);
}
rs-checkbox .rs-checkbox__svg {
  width: var(--rs-space-4);
  height: var(--rs-space-4);
  pointer-events: none;
  shape-rendering: crispEdges;
}
rs-checkbox .rs-checkbox__stroke {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  transition: stroke-dashoffset var(--rs-duration-normal) var(--rs-ease);
}
rs-checkbox .rs-checkbox__input:checked ~ .rs-checkbox__svg .rs-checkbox__check,
rs-checkbox .rs-checkbox__input:indeterminate ~ .rs-checkbox__svg .rs-checkbox__dash {
  stroke-dashoffset: 0;
}
rs-checkbox .rs-checkbox__input:indeterminate ~ .rs-checkbox__svg .rs-checkbox__check {
  stroke-dashoffset: 1;
}
rs-checkbox .rs-checkbox__error {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  font-size: var(--rs-text-sm);
  color: var(--rs-danger);
}
rs-checkbox .rs-checkbox__icon {
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
`;

  function svgElement(tag, attributes) {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    Object.keys(attributes).forEach((name) => element.setAttribute(name, attributes[name]));
    return element;
  }

  class RsCheckbox extends HTMLElement {
    static observedAttributes = ["label", "name", ...FLAGS];

    constructor() {
      super();
      this._built = false;
      this._touched = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-checkbox-style")) {
        const style = document.createElement("style");
        style.id = "rs-checkbox-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      counter += 1;
      const id = "rs-checkbox-" + counter;

      const row = document.createElement("label");
      row.className = "rs-checkbox__row";

      const box = document.createElement("span");
      box.className = "rs-checkbox__box";

      this._input = document.createElement("input");
      this._input.type = "checkbox";
      this._input.className = "rs-checkbox__input";

      // The clipPath keeps the strokes inside the box interior; pathLength="1" makes
      // the dash length 1 for any path, so the animation needs no measuring
      const svg = svgElement("svg", { class: "rs-checkbox__svg", viewBox: "0 0 16 16", "aria-hidden": "true" });
      const clip = svgElement("clipPath", { id: id + "-clip" });
      clip.append(svgElement("rect", { x: "1", y: "1", width: "14", height: "14" }));
      const group = svgElement("g", { "clip-path": "url(#" + id + "-clip)" });
      group.append(
        svgElement("path", { class: "rs-checkbox__stroke rs-checkbox__check", pathLength: "1", d: "M3 8l3 3 7-7" }),
        svgElement("path", { class: "rs-checkbox__stroke rs-checkbox__dash", pathLength: "1", d: "M4 8h8" }),
      );
      svg.append(clip, group);
      box.append(this._input, svg);

      this._text = document.createElement("span");
      this._text.className = "rs-checkbox__label";
      row.append(box, this._text);

      this._error = document.createElement("span");
      this._error.className = "rs-checkbox__error";
      this._error.id = id + "-error";
      this._error.setAttribute("aria-live", "polite");
      const icon = svgElement("svg", { class: "rs-checkbox__icon", viewBox: "0 0 16 16", width: "16", height: "16", "aria-hidden": "true" });
      icon.append(svgElement("path", { d: "M5 2h6l3 3v6l-3 3H5l-3-3V5zM5.5 5.5l5 5M10.5 5.5l-5 5" }));
      this._errorText = document.createElement("span");
      this._error.append(icon, this._errorText);

      this.append(row, this._error);

      this._input.addEventListener("change", () => {
        // A click always ends the mixed state
        this.toggleAttribute("indeterminate", false);
        this.toggleAttribute("checked", this._input.checked);
        this._touched = true;
        this._validate();
        this.dispatchEvent(new CustomEvent("rs-change", {
          bubbles: true,
          composed: true,
          detail: { checked: this._input.checked },
        }));
      });
      // The browser fires "invalid" when a form is submitted while the box is required but empty
      this._input.addEventListener("invalid", () => {
        this._touched = true;
        this._validate();
      });

      RsCheckbox.observedAttributes.forEach((name) => this._update(name));
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._update(name);
    }

    // Before the element is built there is no <input> yet, so use the attribute
    get checked() { return this._built ? this._input.checked : this.hasAttribute("checked"); }
    set checked(value) { this.toggleAttribute("checked", Boolean(value)); }
    get indeterminate() { return this.hasAttribute("indeterminate"); }
    set indeterminate(value) { this.toggleAttribute("indeterminate", Boolean(value)); }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
    get required() { return this.hasAttribute("required"); }
    set required(value) { this.toggleAttribute("required", Boolean(value)); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get name() { return this.getAttribute("name") || ""; }
    set name(value) { this.setAttribute("name", value); }

    _update(name) {
      if (name === "label") {
        if (!this.label) this._warnOnce("the label attribute is required");
        this._text.textContent = this.label || "Label missing";
      } else if (name === "name") {
        this._input.name = this.name;
      } else {
        this._input[name] = this.hasAttribute(name);
        // The default value is what form.reset() restores, so it follows the attribute
        if (name === "checked") this._input.defaultChecked = this.hasAttribute(name);
      }
      this._validate();
    }

    _validate() {
      const showError = this._touched && !this._input.validity.valid;
      this._input.setAttribute("aria-invalid", String(showError));
      this._error.hidden = !showError;
      this._errorText.textContent = showError ? "Error: " + this._input.validationMessage : "";
      if (showError) this._input.setAttribute("aria-describedby", this._error.id);
      else this._input.removeAttribute("aria-describedby");
    }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-checkbox: " + message);
    }
  }

  customElements.define("rs-checkbox", RsCheckbox);
})();
