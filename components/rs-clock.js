// rs-clock — Analog SVG clock with a digital readout (tech doc §7.4.7)
// Requires: nothing
// Covers: Timers, Date, SVG animated

// How it works: the face, ticks and numerals are drawn once with createElementNS. A timer fires
// at the start of every second, reads the time (Intl.DateTimeFormat gives the hours, minutes and
// seconds of the chosen timezone) and turns the three hands with rotate(). The hands jump once
// per second and never sweep, so reduced motion needs no special case.

(() => {
  if (customElements.get("rs-clock")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const CENTER = 80;
  // Octagon face: a stepped shape because the design system allows no round edges
  const FACE_PATH = "M56 6h48l24 24 24 24v52l-24 24-24 24H56l-24-24-24-24V54l24-24z";

  const CSS = `
rs-clock {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: var(--rs-space-2);
}
rs-clock .rs-clock__svg {
  display: block;
  width: calc(var(--rs-control-h) * 6);
  height: calc(var(--rs-control-h) * 6);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
  shape-rendering: crispEdges;
}
rs-clock .rs-clock__face {
  fill: var(--rs-surface);
  stroke: var(--rs-fg);
  stroke-width: 2;
}
rs-clock .rs-clock__tick {
  stroke: var(--rs-fg);
  stroke-width: 2;
}
rs-clock .rs-clock__tick--minor {
  stroke: var(--rs-fg-muted);
  stroke-width: 1;
}
rs-clock .rs-clock__numeral {
  fill: var(--rs-fg);
  font: var(--rs-heading-weight) var(--rs-text-sm) var(--rs-font);
  text-anchor: middle;
  shape-rendering: auto;
}
rs-clock .rs-clock__hand {
  stroke: var(--rs-fg);
}
rs-clock .rs-clock__hand--hour {
  stroke-width: 5;
}
rs-clock .rs-clock__hand--minute {
  stroke-width: 3;
}
rs-clock .rs-clock__hand--second {
  stroke: var(--rs-accent);
  stroke-width: 1;
}
rs-clock .rs-clock__hub {
  fill: var(--rs-fg);
}
rs-clock .rs-clock__time {
  padding: var(--rs-space-1) var(--rs-space-3);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
  color: var(--rs-fg);
  font: var(--rs-text-lg) var(--rs-font-mono);
}
`;

  function createSvg(tag, attributes) {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  }

  // A point on the face: angle in degrees, 0 is 12 o'clock, going clockwise
  function pointOnFace(degrees, radius) {
    const radians = (degrees * Math.PI) / 180;
    return {
      x: (CENTER + radius * Math.sin(radians)).toFixed(1),
      y: (CENTER - radius * Math.cos(radians)).toFixed(1),
    };
  }

  class RsClock extends HTMLElement {
    static observedAttributes = ["timezone", "seconds", "label"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._timer = 0;
      this._formatter = null;
      this._onVisibility = () => {
        if (document.hidden) this._stop();
        else this._tick();
      };
    }

    connectedCallback() {
      if (!document.getElementById("rs-clock-style")) {
        const style = document.createElement("style");
        style.id = "rs-clock-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        this._buildFace();
        this._time = document.createElement("time");
        this._time.className = "rs-clock__time";
        this.setAttribute("role", "group");
        this.append(this._svg, this._time);
        this._applyLabel();
        this._makeFormatter();
      }
      document.addEventListener("visibilitychange", this._onVisibility);
      if (!document.hidden) this._tick();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "label") this._applyLabel();
      if (name === "timezone") this._makeFormatter();
      this._showTime();
    }

    disconnectedCallback() {
      document.removeEventListener("visibilitychange", this._onVisibility);
      this._stop();
    }

    get timezone() { return this.getAttribute("timezone") || ""; }
    set timezone(value) { this.setAttribute("timezone", value); }
    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    // Default true; only seconds="false" turns the second hand off
    get seconds() { return this.getAttribute("seconds") !== "false"; }
    set seconds(value) { this.setAttribute("seconds", value ? "true" : "false"); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-clock: " + message);
    }

    _buildFace() {
      // Decorative: the <time> element carries the time for screen readers
      this._svg = createSvg("svg", { class: "rs-clock__svg", viewBox: "0 0 160 160", "aria-hidden": "true" });
      this._svg.append(createSvg("path", { class: "rs-clock__face", d: FACE_PATH }));

      for (let index = 0; index < 60; index += 1) {
        const isHour = index % 5 === 0;
        const inner = pointOnFace(index * 6, isHour ? 58 : 64);
        const outer = pointOnFace(index * 6, 70);
        this._svg.append(createSvg("line", {
          class: "rs-clock__tick" + (isHour ? "" : " rs-clock__tick--minor"),
          x1: inner.x,
          y1: inner.y,
          x2: outer.x,
          y2: outer.y,
        }));
      }

      [["12", 80, 46], ["3", 124, 84], ["6", 80, 128], ["9", 36, 84]].forEach(([word, x, y]) => {
        const numeral = createSvg("text", { class: "rs-clock__numeral", x, y });
        numeral.textContent = word;
        this._svg.append(numeral);
      });

      // Hands point at 12 o'clock; rotate() turns them around the centre
      this._hour = createSvg("line", { class: "rs-clock__hand rs-clock__hand--hour", x1: 80, y1: 80, x2: 80, y2: 52 });
      this._minute = createSvg("line", { class: "rs-clock__hand rs-clock__hand--minute", x1: 80, y1: 80, x2: 80, y2: 34 });
      this._second = createSvg("line", { class: "rs-clock__hand rs-clock__hand--second", x1: 80, y1: 92, x2: 80, y2: 28 });
      const hub = createSvg("rect", { class: "rs-clock__hub", x: 76, y: 76, width: 8, height: 8 });
      this._svg.append(this._hour, this._minute, this._second, hub);
    }

    _applyLabel() {
      if (!this.label) this._warnOnce("the label attribute is required");
      this.setAttribute("aria-label", this.label || "Label missing");
    }

    // An empty timezone means local time; a wrong name falls back to local time
    _makeFormatter() {
      const options = { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" };
      try {
        if (this.timezone) options.timeZone = this.timezone;
        this._formatter = new Intl.DateTimeFormat("en-GB", options);
      } catch (error) {
        this._warnOnce(`timezone "${this.timezone}" is not an IANA name, using local time`);
        delete options.timeZone;
        this._formatter = new Intl.DateTimeFormat("en-GB", options);
      }
    }

    _showTime() {
      const parts = {};
      this._formatter.formatToParts(new Date()).forEach((part) => {
        parts[part.type] = part.value;
      });
      const hours = Number(parts.hour);
      const minutes = Number(parts.minute);
      const seconds = Number(parts.second);

      const showSeconds = this.seconds;
      this._second.style.display = showSeconds ? "" : "none";
      // The hour hand moves 30 degrees per hour, the others 6 degrees per step
      this._hour.setAttribute("transform", `rotate(${(hours % 12) * 30 + minutes / 2} 80 80)`);
      this._minute.setAttribute("transform", `rotate(${minutes * 6 + seconds / 10} 80 80)`);
      this._second.setAttribute("transform", `rotate(${seconds * 6} 80 80)`);

      const text = `${parts.hour}:${parts.minute}` + (showSeconds ? `:${parts.second}` : "");
      this._time.textContent = text;
      this._time.setAttribute("datetime", `${parts.hour}:${parts.minute}:${parts.second}`);
    }

    _stop() {
      clearTimeout(this._timer);
      this._timer = 0;
    }

    // Draw now, then wait for the start of the next second; the extra 5 ms keeps the timer
    // from firing a hair early and drawing the same second twice
    _tick() {
      this._stop();
      this._showTime();
      this._timer = setTimeout(() => this._tick(), 1000 - (Date.now() % 1000) + 5);
    }
  }

  customElements.define("rs-clock", RsClock);
})();
