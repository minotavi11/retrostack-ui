// rs-slider — Range input with a live value readout (tech doc §7.1.8)
// Requires: nothing
// Covers: New form elements (range, output)

// How it works: a native <input type="range"> does the dragging and keyboard.
// Its own track is made transparent, and CSS draws the thumb with frame tokens.
// A separate inset track with an accent <i> shows the filled part. An <output>
// shows the value plus the unit. A <datalist> with ticks is added when step > 1.

(() => {
  if (customElements.get("rs-slider")) return;

  const MAX_TICKS = 20;
  let counter = 0;

  const CSS = `
rs-slider {
  display: block;
}
rs-slider[disabled] {
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
}
rs-slider .rs-slider__top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
rs-slider .rs-slider__output {
  font-family: var(--rs-font-mono);
}
rs-slider .rs-slider__well {
  position: relative;
  height: var(--rs-control-h);
}
rs-slider .rs-slider__track {
  position: absolute;
  left: var(--rs-space-2);
  right: var(--rs-space-2);
  top: 50%;
  height: calc(var(--rs-space-2) + var(--rs-border-width));
  transform: translateY(-50%);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-slider .rs-slider__fill {
  display: block;
  height: 100%;
  background: var(--rs-accent);
}
rs-slider[disabled] .rs-slider__track {
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-flat);
}
rs-slider[disabled] .rs-slider__fill {
  background: var(--rs-fg-disabled);
}
rs-slider .rs-slider__input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  background: transparent;
  -webkit-appearance: none;
  appearance: none;
  cursor: pointer;
}
rs-slider .rs-slider__input:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-slider .rs-slider__input:disabled {
  cursor: not-allowed;
}
rs-slider .rs-slider__input::-webkit-slider-runnable-track {
  height: var(--rs-control-h);
  border: 0;
  background: transparent;
}
rs-slider .rs-slider__input::-moz-range-track {
  height: var(--rs-control-h);
  border: 0;
  background: transparent;
}
rs-slider .rs-slider__input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: var(--rs-space-4);
  height: var(--rs-control-h);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-raised);
}
rs-slider .rs-slider__input::-moz-range-thumb {
  width: var(--rs-space-4);
  height: var(--rs-control-h);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-raised);
}
rs-slider .rs-slider__input:active:enabled::-webkit-slider-thumb {
  background: var(--rs-surface-active);
  box-shadow: var(--rs-frame-pressed);
}
rs-slider .rs-slider__input:active:enabled::-moz-range-thumb {
  background: var(--rs-surface-active);
  box-shadow: var(--rs-frame-pressed);
}
rs-slider .rs-slider__input:disabled::-webkit-slider-thumb {
  box-shadow: var(--rs-frame-flat);
}
rs-slider .rs-slider__input:disabled::-moz-range-thumb {
  box-shadow: var(--rs-frame-flat);
}
rs-slider .rs-slider__ticks {
  position: relative;
  height: var(--rs-space-2);
  margin: 0 var(--rs-space-2);
}
rs-slider .rs-slider__ticks i {
  position: absolute;
  top: 0;
  width: var(--rs-border-width);
  height: 100%;
  transform: translateX(-50%);
  background: var(--rs-fg-muted);
}
`;

  class RsSlider extends HTMLElement {
    static observedAttributes = ["label", "min", "max", "step", "value", "unit", "disabled"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._tickKey = "";
    }

    connectedCallback() {
      if (!document.getElementById("rs-slider-style")) {
        const style = document.createElement("style");
        style.id = "rs-slider-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      counter += 1;
      const id = "rs-slider-" + counter;

      this._label = document.createElement("label");
      this._label.htmlFor = id;

      this._output = document.createElement("output");
      this._output.className = "rs-slider__output";
      this._output.setAttribute("for", id);

      const top = document.createElement("div");
      top.className = "rs-slider__top";
      top.append(this._label, this._output);

      this._fill = document.createElement("i");
      this._fill.className = "rs-slider__fill";
      const track = document.createElement("div");
      track.className = "rs-slider__track";
      track.append(this._fill);

      this._input = document.createElement("input");
      this._input.type = "range";
      this._input.id = id;
      this._input.className = "rs-slider__input";

      const well = document.createElement("div");
      well.className = "rs-slider__well";
      well.append(track, this._input);

      this._datalist = document.createElement("datalist");
      this._datalist.id = id + "-ticks";
      this._ticks = document.createElement("div");
      this._ticks.className = "rs-slider__ticks";
      this._ticks.setAttribute("aria-hidden", "true");

      this.append(top, well, this._ticks, this._datalist);

      this._input.addEventListener("input", () => {
        this._render();
        this._emit("rs-input", { value: Number(this._input.value) });
      });
      this._input.addEventListener("change", () => {
        this._emit("rs-change", { value: Number(this._input.value) });
      });

      this._apply(true);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      // Only a new "value" attribute may overwrite what the user dragged to
      this._apply(name === "value");
    }

    // Before the element is built there is no <input> yet, so use the attribute
    get value() { return this._built ? Number(this._input.value) : this.getAttribute("value") || ""; }
    set value(value) {
      if (!this._built) {
        this.setAttribute("value", value);
        return;
      }
      this._input.value = value;
      this._render();
    }
    get disabled() { return this.hasAttribute("disabled"); }
    set disabled(value) { this.toggleAttribute("disabled", Boolean(value)); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get min() { return this.getAttribute("min") || "0"; }
    set min(value) { this.setAttribute("min", value); }
    get max() { return this.getAttribute("max") || "100"; }
    set max(value) { this.setAttribute("max", value); }
    get step() { return this.getAttribute("step") || "1"; }
    set step(value) { this.setAttribute("step", value); }
    get unit() { return this.getAttribute("unit") || ""; }
    set unit(value) { this.setAttribute("unit", value); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-slider: " + message);
    }

    _number(name, fallback) {
      const raw = this.getAttribute(name);
      if (raw === null) return fallback;
      const number = parseFloat(raw);
      if (Number.isNaN(number)) {
        this._warnOnce(`${name} "${raw}" is not a number, ignoring it`);
        return fallback;
      }
      return number;
    }

    // Min, max and step are set before value so the value is not clamped wrongly
    _apply(resetValue) {
      const min = this._number("min", 0);
      const max = this._number("max", 100);
      const step = this._number("step", 1);
      if (!this.hasAttribute("label")) this._warnOnce("the label attribute is required");
      this._label.textContent = this.getAttribute("label") || "Label missing";
      this._input.min = min;
      this._input.max = max;
      this._input.step = step;
      // No value attribute: keep the native default (the midpoint)
      const value = this._number("value", null);
      if (resetValue && value !== null) this._input.value = value;
      this._input.disabled = this.disabled;
      const key = [min, max, step].join();
      if (key !== this._tickKey) {
        this._tickKey = key;
        this._drawTicks(min, max, step);
      }
      this._render();
    }

    _drawTicks(min, max, step) {
      this._datalist.replaceChildren();
      this._ticks.replaceChildren();
      this._input.removeAttribute("list");
      // Ticks only when step > 1, and only when they stay few enough to read
      const count = Math.floor((max - min) / step) + 1;
      if (step <= 1 || max <= min || count > MAX_TICKS) return;
      this._input.setAttribute("list", this._datalist.id);
      for (let index = 0; index < count; index += 1) {
        const tick = min + index * step;
        const option = document.createElement("option");
        option.value = tick;
        this._datalist.append(option);
        const mark = document.createElement("i");
        mark.style.left = ((tick - min) / (max - min)) * 100 + "%";
        this._ticks.append(mark);
      }
    }

    _render() {
      const min = Number(this._input.min);
      const max = Number(this._input.max);
      const percent = max > min ? ((Number(this._input.value) - min) / (max - min)) * 100 : 0;
      this._fill.style.width = percent + "%";
      this._output.textContent = this._input.value + (this.unit ? " " + this.unit : "");
    }

    _emit(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
    }
  }

  customElements.define("rs-slider", RsSlider);
})();
