// rs-gauge — Half-circle dial with zones and an animated needle (tech doc §7.4.1)
// Requires: nothing
// Covers: SVG animated, data-driven SVG, SVG transforms, inline SVG

// How it works: an SVG 160 by 104 with the dial centre at (80, 80). Ticks and zone arcs are
// calculated from numbers and created with createElementNS. The "zones" attribute (JSON) gives
// one arc per zone, drawn as a stroked arc whose class sets the status colour and dash pattern.
// The needle is a line turned with a CSS transform (0 to 180 degrees); a CSS transition animates it.

(() => {
  if (customElements.get("rs-gauge")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const CENTER = 80;
  const ZONE_RADIUS = 62;
  const TICK_COUNT = 10;
  // Only these status names have a dash pattern (see the CSS), so zones never rely on colour alone
  const ZONE_COLORS = ["success", "warning", "danger"];

  const CSS = `
rs-gauge {
  display: inline-block;
}
rs-gauge .rs-gauge__svg {
  display: block;
}
rs-gauge .rs-gauge__zone {
  fill: none;
  stroke-width: 12;
}
rs-gauge .rs-gauge__zone--success {
  stroke: var(--rs-success);
}
rs-gauge .rs-gauge__zone--warning {
  stroke: var(--rs-warning);
  stroke-dasharray: 6 3;
}
rs-gauge .rs-gauge__zone--danger {
  stroke: var(--rs-danger);
  stroke-dasharray: 2 3;
}
rs-gauge .rs-gauge__tick {
  stroke: var(--rs-fg);
  stroke-width: 2;
}
rs-gauge .rs-gauge__needle {
  stroke: var(--rs-fg);
  stroke-width: 3;
  transform-origin: 80px 80px;
  transition: transform var(--rs-duration-slow) var(--rs-ease);
}
rs-gauge .rs-gauge__hub {
  fill: var(--rs-fg);
}
rs-gauge .rs-gauge__text {
  fill: var(--rs-fg);
  font-family: var(--rs-font);
}
rs-gauge .rs-gauge__end {
  font-size: var(--rs-text-sm);
}
rs-gauge .rs-gauge__readout {
  font-size: var(--rs-text-lg);
}
rs-gauge .rs-gauge__note {
  display: block;
  font-size: var(--rs-text-sm);
  color: var(--rs-fg-muted);
}
`;

  // A point on the dial: fraction 0 is the left end, 1 the right end, going over the top
  function pointOnDial(fraction, radius) {
    const angle = Math.PI * (1 - fraction);
    return {
      x: (CENTER + radius * Math.cos(angle)).toFixed(1),
      y: (CENTER - radius * Math.sin(angle)).toFixed(1),
    };
  }

  function createSvg(tag, attributes) {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  }

  class RsGauge extends HTMLElement {
    static observedAttributes = ["value", "min", "max", "unit", "label", "zones"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-gauge-style")) {
        const style = document.createElement("style");
        style.id = "rs-gauge-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      this._svg = createSvg("svg", {
        class: "rs-gauge__svg",
        viewBox: "0 0 160 104",
        width: 160,
        height: 104,
        role: "meter",
        "shape-rendering": "crispEdges",
      });

      // Zones go first so the ticks and the needle are drawn on top of them
      this._zones = createSvg("g", {});
      this._svg.append(this._zones);

      for (let index = 0; index <= TICK_COUNT; index += 1) {
        const fraction = index / TICK_COUNT;
        // Every fifth tick is longer
        const inner = index % 5 === 0 ? pointOnDial(fraction, 44) : pointOnDial(fraction, 48);
        const outer = pointOnDial(fraction, 54);
        this._svg.append(createSvg("line", {
          class: "rs-gauge__tick",
          x1: inner.x,
          y1: inner.y,
          x2: outer.x,
          y2: outer.y,
        }));
      }

      this._needle = createSvg("line", { class: "rs-gauge__needle", x1: 80, y1: 80, x2: 30, y2: 80 });
      const hub = createSvg("rect", { class: "rs-gauge__hub", x: 76, y: 76, width: 8, height: 8 });
      this._svg.append(this._needle, hub);

      // LOW and HIGH sit under the dial ends so zones can be read without colour
      [["LOW", 22], ["HIGH", 138]].forEach(([word, x]) => {
        const end = createSvg("text", {
          class: "rs-gauge__text rs-gauge__end",
          x,
          y: 100,
          "text-anchor": "middle",
        });
        end.textContent = word;
        this._svg.append(end);
      });

      this._readout = createSvg("text", {
        class: "rs-gauge__text rs-gauge__readout",
        x: 80,
        y: 100,
        "text-anchor": "middle",
      });
      this._svg.append(this._readout);

      this._note = document.createElement("span");
      this._note.className = "rs-gauge__note";

      this.append(this._svg, this._note);
      this._drawZones();
      this._showValue();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      // Zones depend on min, max and zones only; the needle depends on everything
      if (name === "zones" || name === "min" || name === "max") this._drawZones();
      this._showValue();
    }

    get value() { return this._number("value", null); }
    set value(value) { this.setAttribute("value", value); }
    get min() { return this._range().min; }
    set min(value) { this.setAttribute("min", value); }
    get max() { return this._range().max; }
    set max(value) { this.setAttribute("max", value); }
    get unit() { return this.getAttribute("unit") || ""; }
    set unit(value) { this.setAttribute("unit", value); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    get zones() { return this.getAttribute("zones") || ""; }
    set zones(value) { this.setAttribute("zones", value); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-gauge: " + message);
    }

    _number(name, fallback) {
      const raw = this.getAttribute(name);
      if (raw === null) return fallback;
      const number = parseFloat(raw);
      if (!Number.isFinite(number)) {
        this._warnOnce(`${name} "${raw}" is not a number, ignoring it`);
        return fallback;
      }
      return number;
    }

    _range() {
      const min = this._number("min", 0);
      const max = this._number("max", 100);
      if (max > min) return { min, max };
      this._warnOnce("max must be larger than min, using 0 and 100");
      return { min: 0, max: 100 };
    }

    // Returns a list of { to, color }, or an empty list when the JSON is missing or wrong
    _parseZones() {
      const raw = this.getAttribute("zones");
      if (!raw) return [];
      let zones = [];
      try {
        zones = JSON.parse(raw);
      } catch (error) {
        zones = null;
      }
      const valid = Array.isArray(zones) && zones.every((zone) => {
        return zone !== null && Number.isFinite(zone.to) && ZONE_COLORS.includes(zone.color);
      });
      if (valid) return zones;
      this._warnOnce("zones must be JSON like [{\"to\":60,\"color\":\"success\"}] with color success, warning or danger");
      return [];
    }

    _drawZones() {
      const { min, max } = this._range();
      this._zones.replaceChildren();
      // Each zone starts where the one before it ended
      let start = 0;
      this._parseZones().forEach((zone) => {
        const end = Math.min((zone.to - min) / (max - min), 1);
        if (end <= start) return;
        const from = pointOnDial(start, ZONE_RADIUS);
        const to = pointOnDial(end, ZONE_RADIUS);
        // "A" draws an arc: radius, radius, no rotation, small arc, clockwise, end point
        const path = `M${from.x} ${from.y} A${ZONE_RADIUS} ${ZONE_RADIUS} 0 0 1 ${to.x} ${to.y}`;
        this._zones.append(createSvg("path", {
          class: "rs-gauge__zone rs-gauge__zone--" + zone.color,
          d: path,
        }));
        start = end;
      });
    }

    _showValue() {
      const { min, max } = this._range();
      const value = this.value;
      const hasValue = value !== null;
      const shown = hasValue ? Math.min(Math.max(value, min), max) : min;

      // 0 degrees points at the left end, 180 degrees at the right end
      const degrees = ((shown - min) / (max - min)) * 180;
      this._needle.style.transform = `rotate(${degrees}deg)`;

      this._svg.setAttribute("aria-valuemin", min);
      this._svg.setAttribute("aria-valuemax", max);
      if (hasValue) this._svg.setAttribute("aria-valuenow", shown);
      else this._svg.removeAttribute("aria-valuenow");
      // The needle stops at the ends, but the text tells the real value
      this._readout.textContent = hasValue ? value + (this.unit ? " " + this.unit : "") : "No data.";

      if (!this.label) this._warnOnce("the label attribute is required");
      this._svg.setAttribute("aria-label", this.label || "Label missing");
      this._note.textContent = this.label ? "" : "Label missing";
    }
  }

  customElements.define("rs-gauge", RsGauge);
})();
