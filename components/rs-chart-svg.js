// rs-chart-svg — Bar, line and pie chart drawn as SVG (tech doc §7.4.2)
// Requires: nothing (listens to rs-theme-change on document to redraw)
// Covers: Data-driven SVG, createElementNS, SVG interactivity

// How it works: data is a list of { label, value }. For each item the code calculates x, y,
// width and height from the value and creates the shapes with createElementNS. Item number i
// gets series colour i, a fill pattern and a marker shape, so items differ without colour.
// Every mark is focusable; hover or focus shows a tooltip, click or Enter sends rs-chart-select.
// A visually hidden <table> repeats the data for screen readers.

(() => {
  if (customElements.get("rs-chart-svg")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const TYPES = ["bar", "line", "pie"];
  const WIDTH = 440;
  const HEIGHT = 240;
  // Space around the plot area for the axis labels
  const PAD = { left: 40, top: 20, right: 12, bottom: 32 };
  const GRID_STEPS = 5;
  const SIDES = 16;
  const SERIES_COUNT = 6;
  // Marker outlines around (0, 0), moved to the data point with translate
  const MARKERS = ["M-4 -4H4V4H-4Z", "M0 -5L5 0L0 5L-5 0Z", "M0 -5L5 4L-5 4Z"];
  let chartCount = 0;

  const CSS = `
rs-chart-svg {
  display: block;
  max-width: calc(var(--rs-control-h) * 16);
}
rs-chart-svg .rs-chart-svg__frame {
  position: relative;
}
rs-chart-svg .rs-chart-svg__svg {
  display: block;
  width: 100%;
  height: auto;
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
  shape-rendering: crispEdges;
}
rs-chart-svg .rs-chart-svg__text {
  fill: var(--rs-fg);
  font: var(--rs-text-sm) var(--rs-font);
  shape-rendering: auto;
}
rs-chart-svg .rs-chart-svg__grid {
  stroke: var(--rs-grid);
  stroke-width: 1;
}
rs-chart-svg .rs-chart-svg__axis {
  fill: none;
  stroke: var(--rs-fg);
  stroke-width: 2;
}
rs-chart-svg .rs-chart-svg__line {
  fill: none;
  stroke: var(--rs-series-1);
  stroke-width: 2;
}
rs-chart-svg .rs-chart-svg__slice {
  stroke: var(--rs-surface-alt);
  stroke-width: 2;
}
rs-chart-svg .rs-chart-svg__mark {
  cursor: pointer;
}
rs-chart-svg .rs-chart-svg__mark:hover,
rs-chart-svg .rs-chart-svg__mark:focus-visible {
  outline: none;
  stroke: var(--rs-fg);
  stroke-width: 2;
}
rs-chart-svg .rs-chart-svg__mark:focus-visible {
  stroke-dasharray: 3 2;
}
rs-chart-svg .rs-chart-svg__tip {
  position: absolute;
  z-index: var(--rs-z-tooltip);
  translate: -50% -100%;
  padding: var(--rs-space-1) var(--rs-space-2);
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-flat), var(--rs-shadow-float);
  font-size: var(--rs-text-sm);
  white-space: nowrap;
  pointer-events: none;
}
rs-chart-svg .rs-chart-svg__detail {
  fill: var(--rs-surface-alt);
  stroke: var(--rs-surface-alt);
  stroke-width: 2;
}
rs-chart-svg .rs-chart-svg__empty {
  padding: var(--rs-space-6) var(--rs-space-3);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
  color: var(--rs-fg-muted);
  text-align: center;
}
rs-chart-svg .rs-chart-svg__hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
`;

  function createSvg(tag, attributes) {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  }

  // Extra marks drawn over the colour: none (solid), hatch, dots, vertical lines
  const PATTERN_DETAILS = [
    [],
    [["path", { d: "M0 6L6 0" }]],
    [["rect", { x: 1, y: 1, width: 2, height: 2 }], ["rect", { x: 4, y: 4, width: 2, height: 2 }]],
    [["path", { d: "M3 0V6" }]],
  ];

  // Item number i gets series colour i and fill style i
  function createPattern(defs, id, index) {
    const pattern = createSvg("pattern", { id, width: 6, height: 6, patternUnits: "userSpaceOnUse" });
    const base = createSvg("rect", { width: 6, height: 6 });
    base.style.fill = `var(--rs-series-${(index % SERIES_COUNT) + 1})`;
    pattern.append(base);
    PATTERN_DETAILS[index % PATTERN_DETAILS.length].forEach(([tag, attributes]) => {
      pattern.append(createSvg(tag, { ...attributes, class: "rs-chart-svg__detail" }));
    });
    defs.append(pattern);
  }

  function createCell(tag, text, scope) {
    const cell = document.createElement(tag);
    if (scope) cell.scope = scope;
    cell.textContent = text;
    return cell;
  }

  function createText(text, x, y, anchor) {
    const element = createSvg("text", { class: "rs-chart-svg__text", x, y, "text-anchor": anchor });
    element.textContent = text;
    return element;
  }

  // Round up to a "nice" top value so the grid labels are easy to read
  function niceMax(max) {
    if (max <= 0) return 1;
    const magnitude = 10 ** Math.floor(Math.log10(max));
    return [1, 2, 5, 10].map((factor) => factor * magnitude).find((top) => top >= max);
  }

  class RsChartSvg extends HTMLElement {
    static observedAttributes = ["type", "data", "title"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._data = null;
      this._id = 0;
      this._onThemeChange = () => this._draw();
    }

    connectedCallback() {
      if (!document.getElementById("rs-chart-svg-style")) {
        const style = document.createElement("style");
        style.id = "rs-chart-svg-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }
      document.addEventListener("rs-theme-change", this._onThemeChange);

      if (this._built) return;
      this._built = true;
      chartCount += 1;
      this._id = chartCount;
      this._frame = Object.assign(document.createElement("div"), { className: "rs-chart-svg__frame" });
      this.append(this._frame);
      ["mouseover", "focusin"].forEach((name) => this._frame.addEventListener(name, (event) => this._showTip(event)));
      ["mouseout", "focusout"].forEach((name) => this._frame.addEventListener(name, () => this._hideTip()));
      this._frame.addEventListener("click", (event) => this._select(event));
      this._frame.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") this._select(event);
      });
      this._draw();
    }

    attributeChangedCallback() {
      if (this._built) this._draw();
    }

    disconnectedCallback() {
      document.removeEventListener("rs-theme-change", this._onThemeChange);
    }

    get data() { return this._data || this._readAttribute(); }
    set data(value) {
      if (!Array.isArray(value)) this._warnOnce("data must be an array");
      this._data = Array.isArray(value) ? value : [];
      if (this._built) this._draw();
    }
    get type() {
      const type = this.getAttribute("type");
      if (type === null) return "bar";
      if (TYPES.includes(type)) return type;
      this._warnOnce(`type "${type}" is not bar, line or pie, using bar`);
      return "bar";
    }
    set type(value) { this.setAttribute("type", value); }
    get title() { return this.getAttribute("title") || ""; }
    set title(value) { this.setAttribute("title", value); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-chart-svg: " + message);
    }

    _readAttribute() {
      const raw = this.getAttribute("data");
      if (!raw) return [];
      try {
        return JSON.parse(raw);
      } catch (error) {
        this._warnOnce("data is not valid JSON");
        return [];
      }
    }

    // Keeps only items with a number value (others are skipped with one warning); negative values count as 0
    _items() {
      const list = Array.isArray(this.data) ? this.data : [];
      const items = list.filter((item) => item !== null && typeof item === "object" && Number.isFinite(item.value));
      if (items.length < list.length) this._warnOnce("skipped items that are not like {\"label\":\"A\",\"value\":3}");
      return items.map((item) => ({ label: String(item.label ?? ""), value: Math.max(0, item.value) }));
    }

    _draw() {
      this._frame.replaceChildren();
      this._current = this._items();
      const items = this._current;
      const total = items.reduce((sum, item) => sum + item.value, 0);
      if (items.length === 0 || (this.type === "pie" && total === 0)) {
        this._frame.append(Object.assign(document.createElement("div"), { className: "rs-chart-svg__empty", textContent: "No data." }));
        return;
      }

      if (!this.title) this._warnOnce("the title attribute is required");
      const svg = createSvg("svg", {
        class: "rs-chart-svg__svg",
        viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
        role: "group",
        "aria-label": this.title || "Title missing",
      });
      // Line markers use plain series colours, so only bars and pie slices need patterns
      if (this.type !== "line") {
        const defs = createSvg("defs", {});
        items.forEach((item, index) => createPattern(defs, this._patternId(index), index));
        svg.append(defs);
      }

      if (this.type === "pie") this._drawPie(svg, items, total);
      else this._drawAxes(svg, items);
      this._tip = Object.assign(document.createElement("div"), { className: "rs-chart-svg__tip", hidden: true });
      this._tip.setAttribute("role", "tooltip");
      this._frame.append(svg, this._tip, this._buildTable(items));
    }

    _patternId(index) { return `rs-chart-svg-${this._id}-${index}`; }

    // Makes a shape focusable and clickable; the index links it back to the data
    _makeMark(shape, item, index, extraClass) {
      const attributes = { class: "rs-chart-svg__mark " + extraClass, tabindex: 0, role: "button", "aria-label": `${item.label}: ${item.value}` };
      Object.entries(attributes).forEach(([name, value]) => shape.setAttribute(name, value));
      shape.dataset.index = index;
      return shape;
    }

    _drawAxes(svg, items) {
      const plotHeight = HEIGHT - PAD.top - PAD.bottom;
      const top = niceMax(Math.max(...items.map((item) => item.value)));
      const yOf = (value) => PAD.top + plotHeight * (1 - value / top);
      const band = (WIDTH - PAD.left - PAD.right) / items.length;
      // Five equal steps from 0 up to the top value
      for (let step = 0; step <= GRID_STEPS; step += 1) {
        const y = yOf((top * step) / GRID_STEPS) + 0.5;
        const grid = createSvg("line", { class: "rs-chart-svg__grid", x1: PAD.left, x2: WIDTH - PAD.right, y1: y, y2: y });
        // toPrecision drops float noise such as 0.30000000000000004
        svg.append(grid, createText(Number(((top * step) / GRID_STEPS).toPrecision(3)), PAD.left - 6, y + 4, "end"));
      }
      svg.append(createSvg("path", { class: "rs-chart-svg__axis", d: `M${PAD.left + 1} ${PAD.top}V${HEIGHT - PAD.bottom}H${WIDTH - PAD.right}` }));

      const centers = items.map((item, index) => PAD.left + band * index + band / 2);
      if (this.type === "line") {
        const points = items.map((item, index) => `${centers[index]} ${yOf(item.value)}`);
        svg.append(createSvg("path", { class: "rs-chart-svg__line", d: "M" + points.join("L") }));
      }
      items.forEach((item, index) => {
        const y = yOf(item.value);
        let mark;
        if (this.type === "bar") {
          const barWidth = Math.min(band * 0.6, 48);
          mark = createSvg("rect", { x: centers[index] - barWidth / 2, y, width: barWidth, height: HEIGHT - PAD.bottom - y });
          mark.setAttribute("fill", `url(#${this._patternId(index)})`);
        } else {
          mark = createSvg("path", { d: MARKERS[index % MARKERS.length], transform: `translate(${centers[index]} ${y})` });
          mark.style.fill = `var(--rs-series-${(index % SERIES_COUNT) + 1})`;
        }
        svg.append(this._makeMark(mark, item, index, ""));
        // Direct labels: the value above the mark, the name under the axis
        svg.append(createText(item.value, centers[index], y - 8, "middle"), createText(item.label, centers[index], HEIGHT - PAD.bottom + 16, "middle"));
      });
    }

    _drawPie(svg, items, total) {
      const [centerX, centerY, radius] = [WIDTH / 2, HEIGHT / 2, 76];
      let start = -Math.PI / 2;
      items.forEach((item, index) => {
        const fraction = item.value / total;
        if (fraction === 0) return;
        const end = start + 2 * Math.PI * fraction;
        // 16 sides per full circle, at least one edge per slice, so every slice has straight edges
        const steps = Math.max(1, Math.round(SIDES * fraction));
        const points = [`${centerX},${centerY}`];
        for (let step = 0; step <= steps; step += 1) {
          const angle = start + ((end - start) * step) / steps;
          points.push(`${(centerX + radius * Math.cos(angle)).toFixed(1)},${(centerY + radius * Math.sin(angle)).toFixed(1)}`);
        }
        const slice = createSvg("polygon", { points: points.join(" ") });
        slice.setAttribute("fill", `url(#${this._patternId(index)})`);
        svg.append(this._makeMark(slice, item, index, "rs-chart-svg__slice"));

        // Direct label outside the slice, with the share in percent
        const middle = (start + end) / 2;
        const side = Math.cos(middle);
        const anchor = side > 0.2 ? "start" : side < -0.2 ? "end" : "middle";
        const text = `${item.label} ${Math.round(fraction * 100)} %`;
        svg.append(createText(text, centerX + (radius + 12) * side, centerY + (radius + 14) * Math.sin(middle) + 4, anchor));
        start = end;
      });
    }

    // Same data as text, hidden from the eye but not from screen readers
    _buildTable(items) {
      // The wrapper does the hiding because a caption escapes the clipping of its own table
      const wrapper = Object.assign(document.createElement("div"), { className: "rs-chart-svg__hidden" });
      const table = document.createElement("table");
      const caption = Object.assign(document.createElement("caption"), { textContent: this.title || "Title missing" });
      const addRow = (...cells) => {
        const row = document.createElement("tr");
        row.append(...cells);
        table.append(row);
      };
      table.append(caption);
      addRow(createCell("th", "Label", "col"), createCell("th", "Value", "col"));
      items.forEach((item) => addRow(createCell("th", item.label, "row"), createCell("td", item.value)));
      wrapper.append(table);
      return wrapper;
    }

    _markOf(event) {
      return event.target.closest ? event.target.closest(".rs-chart-svg__mark") : null;
    }

    _showTip(event) {
      const mark = this._markOf(event);
      if (!mark) return;
      const item = this._current[Number(mark.dataset.index)];
      const markBox = mark.getBoundingClientRect();
      const frameBox = this._frame.getBoundingClientRect();
      this._tip.textContent = `${item.label}: ${item.value}`;
      this._tip.style.left = markBox.left - frameBox.left + markBox.width / 2 + "px";
      this._tip.style.top = markBox.top - frameBox.top - 6 + "px";
      this._tip.hidden = false;
    }

    _hideTip() {
      if (this._tip) this._tip.hidden = true;
    }

    _select(event) {
      const mark = this._markOf(event);
      if (!mark) return;
      event.preventDefault();
      const index = Number(mark.dataset.index);
      const item = this._current[index];
      const detail = { index, label: item.label, value: item.value };
      this.dispatchEvent(new CustomEvent("rs-chart-select", { bubbles: true, composed: true, detail }));
    }
  }

  customElements.define("rs-chart-svg", RsChartSvg);
})();
