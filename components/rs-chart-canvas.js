// rs-chart-canvas — Live line chart drawn on a canvas (tech doc §7.4.3)
// Requires: nothing (listens to rs-theme-change on document to redraw)
// Covers: Canvas

// How it works: three series of numbers (0 to 100) are kept in arrays. A timer adds random
// samples (src="random") or the page calls push(). New data only sets a "dirty" flag and asks
// for one requestAnimationFrame, which clears the canvas and draws grid, lines and markers.
// Colours are read from the tokens at every draw. A ResizeObserver keeps the canvas sharp, an
// IntersectionObserver stops the timer and the drawing while the chart is off screen.

(() => {
  if (customElements.get("rs-chart-canvas")) return;

  // Series differ by line pattern AND marker shape, never by colour alone
  const SERIES = [
    { name: "A", dash: [], marker: "square", words: "solid, square" },
    { name: "B", dash: [8, 4], marker: "diamond", words: "dashed, diamond" },
    { name: "C", dash: [2, 3], marker: "triangle", words: "dotted, triangle" },
  ];
  // Space around the plot area for the axis labels and the end labels
  const PAD = { left: 38, top: 12, right: 34, bottom: 24 };
  const MARKER_EVERY = 10;

  const CSS = `
rs-chart-canvas {
  display: block;
}
rs-chart-canvas .rs-chart-canvas__frame {
  padding: var(--rs-border-width);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-chart-canvas .rs-chart-canvas__canvas {
  display: block;
  width: 100%;
  height: calc(var(--rs-control-h) * 6);
}
rs-chart-canvas .rs-chart-canvas__legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--rs-space-1) var(--rs-space-4);
  margin-top: var(--rs-space-2);
  font-size: var(--rs-text-sm);
}
rs-chart-canvas .rs-chart-canvas__note {
  font-size: var(--rs-text-sm);
  color: var(--rs-fg-muted);
}
`;

  class RsChartCanvas extends HTMLElement {
    static observedAttributes = ["max-points", "interval", "src", "title"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._series = SERIES.map(() => []);
      this._total = 0;
      this._visible = true;
      this._dirty = true;
      this._frame = 0;
      this._timer = 0;
      this._onThemeChange = () => this._requestDraw();
    }

    connectedCallback() {
      if (!document.getElementById("rs-chart-canvas-style")) {
        const style = document.createElement("style");
        style.id = "rs-chart-canvas-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        this._build();
      }

      // Observers and listeners are added on every connect, because disconnect removes them
      this._resizeObserver = new ResizeObserver(() => this._resize());
      this._resizeObserver.observe(this._canvas);
      this._visibilityObserver = new IntersectionObserver((entries) => {
        this._visible = entries[entries.length - 1].isIntersecting;
        this._syncTimer();
        this._requestDraw();
      });
      this._visibilityObserver.observe(this);
      document.addEventListener("rs-theme-change", this._onThemeChange);

      this._syncTimer();
      this._requestDraw();
    }

    disconnectedCallback() {
      clearInterval(this._timer);
      this._timer = 0;
      cancelAnimationFrame(this._frame);
      this._frame = 0;
      this._resizeObserver.disconnect();
      this._visibilityObserver.disconnect();
      document.removeEventListener("rs-theme-change", this._onThemeChange);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "max-points") this._trim();
      if (name === "interval" || name === "src") this._syncTimer();
      this._updateLabel();
      this._requestDraw();
    }

    get maxPoints() { return this._number("max-points", 60, 2); }
    set maxPoints(value) { this.setAttribute("max-points", value); }
    get interval() { return this._number("interval", 500, 1); }
    set interval(value) { this.setAttribute("interval", value); }
    get src() { return this.getAttribute("src") || "random"; }
    set src(value) { this.setAttribute("src", value); }

    // One number adds a point to series A; an array adds one point per series (A, B, C)
    push(value) {
      const values = Array.isArray(value) ? value : [value];
      if (!values.every((item) => typeof item === "number" && Number.isFinite(item))) {
        this._warnOnce("push needs a number or an array of numbers");
        return;
      }
      values.slice(0, SERIES.length).forEach((item, index) => {
        this._series[index].push(Math.min(Math.max(item, 0), 100));
      });
      this._total += 1;
      this._trim();
      this._updateLabel();
      this._requestDraw();
    }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-chart-canvas: " + message);
    }

    _number(name, fallback, minimum) {
      const raw = this.getAttribute(name);
      if (raw === null) return fallback;
      const number = parseInt(raw, 10);
      if (!Number.isFinite(number) || number < minimum) {
        this._warnOnce(`${name} "${raw}" must be a whole number of at least ${minimum}, using ${fallback}`);
        return fallback;
      }
      return number;
    }

    _build() {
      this._canvas = document.createElement("canvas");
      this._canvas.className = "rs-chart-canvas__canvas";
      this._canvas.setAttribute("role", "img");
      this._context = this._canvas.getContext("2d");

      const frame = document.createElement("div");
      frame.className = "rs-chart-canvas__frame";
      frame.append(this._canvas);

      const legend = document.createElement("div");
      legend.className = "rs-chart-canvas__legend";
      SERIES.forEach((series) => {
        const item = document.createElement("span");
        item.textContent = `${series.name} ${series.words}`;
        legend.append(item);
      });

      this._note = document.createElement("span");
      this._note.className = "rs-chart-canvas__note";

      this.append(frame, legend, this._note);
      this._updateLabel();
    }

    _trim() {
      const limit = this.maxPoints;
      this._series.forEach((points) => {
        if (points.length > limit) points.splice(0, points.length - limit);
      });
    }

    // Random mode runs a timer; any other src value waits for push(). Off screen: no timer.
    _syncTimer() {
      clearInterval(this._timer);
      this._timer = 0;
      if (!this._visible || this.src !== "random") return;
      this._timer = setInterval(() => this._addRandomSample(), this.interval);
    }

    // Each series takes a small random step from its last value
    _addRandomSample() {
      const sample = this._series.map((points, index) => {
        const last = points.length > 0 ? points[points.length - 1] : 25 + index * 25;
        return last + (Math.random() - 0.5) * 16;
      });
      this.push(sample);
    }

    _updateLabel() {
      if (!this._built) return;
      const title = this.getAttribute("title");
      if (!title) this._warnOnce("the title attribute is required");
      this._note.textContent = title ? "" : "Title missing";
      // Name first, filter second, so each value keeps its own series letter
      const latest = this._series
        .map((points, index) => ({ name: SERIES[index].name, points }))
        .filter((series) => series.points.length > 0)
        .map((series) => `${series.name} ${Math.round(series.points[series.points.length - 1])}`);
      const text = latest.length > 0 ? "latest values " + latest.join(", ") : "no data";
      this._canvas.setAttribute("aria-label", (title || "Title missing") + ", " + text);
    }

    // The drawing itself waits for the next frame, so many pushes cost one draw
    _requestDraw() {
      this._dirty = true;
      if (this._frame || !this._visible || !this.isConnected) return;
      this._frame = requestAnimationFrame(() => {
        this._frame = 0;
        if (this._dirty && this._visible) this._draw();
      });
    }

    // Canvas pixels = CSS pixels x devicePixelRatio, otherwise the chart looks blurry
    _resize() {
      const ratio = window.devicePixelRatio || 1;
      this._canvas.width = Math.round(this._canvas.clientWidth * ratio);
      this._canvas.height = Math.round(this._canvas.clientHeight * ratio);
      this._requestDraw();
    }

    _draw() {
      this._dirty = false;
      const width = this._canvas.clientWidth;
      const height = this._canvas.clientHeight;
      if (width === 0 || height === 0) return;

      const context = this._context;
      const ratio = window.devicePixelRatio || 1;
      const style = getComputedStyle(this);
      const token = (name) => style.getPropertyValue("--rs-" + name).trim();
      const plot = {
        x: PAD.left,
        y: PAD.top,
        w: width - PAD.left - PAD.right,
        h: height - PAD.top - PAD.bottom,
      };

      // Setting the transform and clearing first means nothing from the last frame stays
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.fillStyle = token("surface-alt");
      context.fillRect(0, 0, width, height);
      context.font = token("text-sm") + " " + token("font");

      this._drawGrid(context, plot, token);
      if (this._series.every((points) => points.length === 0)) {
        context.fillStyle = token("fg");
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText("No data.", plot.x + plot.w / 2, plot.y + plot.h / 2);
        return;
      }
      this._drawSeries(context, plot, token);
    }

    _drawGrid(context, plot, token) {
      context.setLineDash([]);
      context.lineWidth = 1;
      context.strokeStyle = token("grid");
      for (let line = 0; line <= 4; line += 1) {
        // The 0.5 puts a 1px line on a whole pixel, so it stays crisp
        const y = Math.round(plot.y + (plot.h * line) / 4) + 0.5;
        context.beginPath();
        context.moveTo(plot.x, y);
        context.lineTo(plot.x + plot.w, y);
        context.stroke();
      }

      context.fillStyle = token("fg");
      context.textAlign = "right";
      context.textBaseline = "middle";
      [0, 50, 100].forEach((value) => context.fillText(String(value), plot.x - 6, plot.y + plot.h * (1 - value / 100)));

      const seconds = Math.round((this.interval * (this.maxPoints - 1)) / 1000);
      context.textAlign = "center";
      context.textBaseline = "top";
      [[`-${seconds}s`, 0], [`-${Math.round(seconds / 2)}s`, 0.5], ["now", 1]].forEach(([text, fraction]) => {
        context.fillText(text, plot.x + plot.w * fraction, plot.y + plot.h + 7);
      });

      context.strokeStyle = token("fg");
      context.lineWidth = 2;
      context.strokeRect(plot.x, plot.y, plot.w, plot.h);
    }

    _drawSeries(context, plot, token) {
      const step = plot.w / (this.maxPoints - 1);
      const ends = [];
      this._series.forEach((points, index) => {
        if (points.length === 0) return;
        const color = token("series-" + (index + 1));
        // The newest point sits at the right edge; older points go to the left
        const toX = (position) => plot.x + plot.w - (points.length - 1 - position) * step;
        const toY = (value) => plot.y + plot.h * (1 - value / 100);

        context.strokeStyle = color;
        context.fillStyle = color;
        context.lineWidth = 2;
        context.setLineDash(SERIES[index].dash);
        context.beginPath();
        points.forEach((value, position) => {
          if (position === 0) context.moveTo(toX(position), toY(value));
          else context.lineTo(toX(position), toY(value));
        });
        context.stroke();
        context.setLineDash([]);

        // Markers use the running sample count, so they travel with the data instead of jumping
        points.forEach((value, position) => {
          const age = points.length - 1 - position;
          if ((this._total - age) % MARKER_EVERY === 0) this._drawMarker(context, SERIES[index].marker, toX(position), toY(value));
        });
        ends.push({ name: SERIES[index].name, y: toY(points[points.length - 1]) });
      });

      // Direct end labels, pushed apart so they never overlap
      ends.sort((first, second) => first.y - second.y);
      for (let index = 1; index < ends.length; index += 1) {
        if (ends[index].y - ends[index - 1].y < 12) ends[index].y = ends[index - 1].y + 12;
      }
      context.fillStyle = token("fg");
      context.textAlign = "left";
      context.textBaseline = "middle";
      ends.forEach((end) => context.fillText(end.name, plot.x + plot.w + 8, end.y));
    }

    _drawMarker(context, shape, x, y) {
      if (shape === "square") {
        context.fillRect(x - 3, y - 3, 6, 6);
        return;
      }
      context.beginPath();
      if (shape === "diamond") {
        context.moveTo(x, y - 4);
        context.lineTo(x + 4, y);
        context.lineTo(x, y + 4);
        context.lineTo(x - 4, y);
      } else {
        context.moveTo(x, y - 4);
        context.lineTo(x + 4, y + 3);
        context.lineTo(x - 4, y + 3);
      }
      context.closePath();
      context.fill();
    }
  }

  customElements.define("rs-chart-canvas", RsChartCanvas);
})();
