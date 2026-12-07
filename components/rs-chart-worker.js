// rs-chart-worker — Chart of a big dataset aggregated in a web worker (tech doc §7.4.4)
// Requires: nothing (listens to rs-theme-change on document to redraw)
// Covers: Web workers, Canvas

// How it works: the aggregate() function makes "points" random numbers and reduces them to
// min, average and max for each bucket. Its source text goes into a Blob, so a worker can run
// it without a separate file (works from file://). The main thread only sends {points, buckets}
// and draws the answer on a canvas, while a counter keeps ticking to show the page is not frozen.
// Without Worker support the same function runs on the main thread, with a note.

(() => {
  if (customElements.get("rs-chart-worker")) return;

  // Runs inside the worker, and on the main thread in the fallback, so it uses no page variables
  function aggregate(points, buckets) {
    const start = performance.now();
    const data = new Float32Array(points);
    for (let index = 0; index < points; index += 1) {
      const wave = 50 + 25 * Math.sin((index / points) * 12);
      data[index] = Math.min(Math.max(wave + (Math.random() - 0.5) * 40, 0), 100);
    }

    const min = new Array(buckets).fill(Infinity);
    const max = new Array(buckets).fill(-Infinity);
    const sum = new Array(buckets).fill(0);
    const count = new Array(buckets).fill(0);
    for (let index = 0; index < points; index += 1) {
      const bucket = Math.floor((index * buckets) / points);
      min[bucket] = Math.min(min[bucket], data[index]);
      max[bucket] = Math.max(max[bucket], data[index]);
      sum[bucket] += data[index];
      count[bucket] += 1;
    }
    const avg = sum.map((total, bucket) => total / count[bucket]);
    return { min, avg, max, ms: performance.now() - start };
  }

  // A function turned into text becomes the body of the worker script
  const WORKER_CODE = aggregate.toString() + `
self.onmessage = (event) => {
  self.postMessage(aggregate(event.data.points, event.data.buckets));
};`;

  const PAD = { left: 38, top: 12, right: 34, bottom: 24 };

  const CSS = `
rs-chart-worker {
  display: block;
}
rs-chart-worker .rs-chart-worker__frame {
  padding: var(--rs-border-width);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-chart-worker .rs-chart-worker__canvas {
  display: block;
  width: 100%;
  height: calc(var(--rs-control-h) * 6);
}
rs-chart-worker .rs-chart-worker__status {
  display: flex;
  gap: var(--rs-space-2);
  margin-top: var(--rs-space-2);
  font-family: var(--rs-font-mono);
  font-size: var(--rs-text-sm);
}
rs-chart-worker .rs-chart-worker__status--error {
  color: var(--rs-danger);
}
rs-chart-worker .rs-chart-worker__note {
  display: block;
  font-size: var(--rs-text-sm);
  color: var(--rs-fg-muted);
}
`;

  class RsChartWorker extends HTMLElement {
    static observedAttributes = ["points", "buckets", "title"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._result = null;
      this._state = "busy";
      this._worker = null;
      this._url = "";
      this._counterTimer = 0;
      this._onThemeChange = () => this._draw();
    }

    connectedCallback() {
      if (!document.getElementById("rs-chart-worker-style")) {
        const style = document.createElement("style");
        style.id = "rs-chart-worker-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        this._build();
      }

      this._resizeObserver = new ResizeObserver(() => this._resize());
      this._resizeObserver.observe(this._canvas);
      document.addEventListener("rs-theme-change", this._onThemeChange);

      // A finished chart is only redrawn; an interrupted calculation starts again
      if (this._result === null) this._run();
    }

    disconnectedCallback() {
      this._stopWork();
      this._resizeObserver.disconnect();
      document.removeEventListener("rs-theme-change", this._onThemeChange);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      this._updateLabel();
      if (name !== "title" && this.isConnected) this._run();
    }

    get points() { return this._settings().points; }
    set points(value) { this.setAttribute("points", value); }
    get buckets() { return this._settings().buckets; }
    set buckets(value) { this.setAttribute("buckets", value); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-chart-worker: " + message);
    }

    _whole(name, fallback, minimum) {
      const raw = this.getAttribute(name);
      if (raw === null) return fallback;
      const number = parseInt(raw, 10);
      if (Number.isNaN(number) || number < minimum) {
        this._warnOnce(`${name} "${raw}" must be a whole number of at least ${minimum}, using ${fallback}`);
        return fallback;
      }
      return number;
    }

    // Every bucket needs at least one point, so points can not be smaller than buckets
    _settings() {
      const points = this._whole("points", 200000, 1);
      const buckets = this._whole("buckets", 60, 2);
      if (points >= buckets) return { points, buckets };
      this._warnOnce("points must be at least buckets, using 200000 and 60");
      return { points: 200000, buckets: 60 };
    }

    _build() {
      this._canvas = document.createElement("canvas");
      this._canvas.className = "rs-chart-worker__canvas";
      this._canvas.setAttribute("role", "img");
      this._context = this._canvas.getContext("2d");

      const frame = document.createElement("div");
      frame.className = "rs-chart-worker__frame";
      frame.append(this._canvas);

      this._status = document.createElement("div");
      this._status.className = "rs-chart-worker__status";
      this._status.setAttribute("role", "status");
      this._message = document.createElement("span");
      // Hidden from screen readers: it changes ten times a second and would flood the live region
      this._counter = document.createElement("span");
      this._counter.setAttribute("aria-hidden", "true");
      this._status.append(this._message, this._counter);

      this._note = document.createElement("span");
      this._note.className = "rs-chart-worker__note";
      this._fallbackNote = document.createElement("span");
      this._fallbackNote.className = "rs-chart-worker__note";

      this.append(frame, this._status, this._note, this._fallbackNote);
    }

    _updateLabel() {
      const title = this.getAttribute("title");
      if (!title) this._warnOnce("the title attribute is required");
      this._note.textContent = title ? "" : "Title missing";
      const details = { busy: "computing", done: "min, average and max per bucket", error: "failed" };
      const detail = details[this._state];
      this._canvas.setAttribute("aria-label", (title || "Title missing") + ": " + detail);
    }

    _show(state, text) {
      this._state = state;
      this._message.textContent = text;
      this._status.classList.toggle("rs-chart-worker__status--error", state === "error");
      if (state !== "busy") this._counter.textContent = "";
      this._updateLabel();
      this._draw();
    }

    // Stops everything a run owns: worker, Blob URL and counter
    _stopWork() {
      clearInterval(this._counterTimer);
      this._counterTimer = 0;
      if (this._worker) this._worker.terminate();
      this._worker = null;
      if (this._url) URL.revokeObjectURL(this._url);
      this._url = "";
    }

    _run() {
      this._stopWork();
      this._result = null;
      this._fallbackNote.textContent = "";
      const { points, buckets } = this._settings();
      this._show("busy", `Computing ${points.toLocaleString()} points...`);

      const startedAt = performance.now();
      this._counterTimer = setInterval(() => {
        this._counter.textContent = ((performance.now() - startedAt) / 1000).toFixed(1) + " s";
      }, 100);

      try {
        this._url = URL.createObjectURL(new Blob([WORKER_CODE], { type: "text/javascript" }));
        this._worker = new Worker(this._url);
      } catch (error) {
        this._stopWork();
        this._runOnMainThread(points, buckets);
        return;
      }
      this._worker.onmessage = (event) => this._finish(event.data, points);
      this._worker.onerror = () => {
        this._stopWork();
        this._show("error", "Error: the worker failed.");
      };
      this._worker.postMessage({ points, buckets });
    }

    _runOnMainThread(points, buckets) {
      this._warnOnce("Worker is not available, computing on the main thread");
      this._fallbackNote.textContent = "Note: no web worker available, computed on the main thread.";
      this._finish(aggregate(points, buckets), points);
    }

    _finish(result, points) {
      this._stopWork();
      this._result = result;
      const ms = Math.round(result.ms);
      this._show("done", `Done: ${points.toLocaleString()} points in ${ms} ms`);
      this.dispatchEvent(new CustomEvent("rs-chart-ready", { bubbles: true, composed: true, detail: { ms } }));
    }

    _resize() {
      const ratio = window.devicePixelRatio || 1;
      this._canvas.width = Math.round(this._canvas.clientWidth * ratio);
      this._canvas.height = Math.round(this._canvas.clientHeight * ratio);
      this._draw();
    }

    _draw() {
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

      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.fillStyle = token("surface-alt");
      context.fillRect(0, 0, width, height);
      context.font = token("text-sm") + " " + token("font");

      this._drawFrame(context, plot, token);
      if (this._result === null) {
        context.fillStyle = token("fg");
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(this._state === "error" ? "No data." : this._message.textContent, plot.x + plot.w / 2, plot.y + plot.h / 2);
        return;
      }
      this._drawResult(context, plot, token);
    }

    _drawFrame(context, plot, token) {
      context.setLineDash([]);
      context.lineWidth = 1;
      context.strokeStyle = token("grid");
      for (let line = 0; line <= 4; line += 1) {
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
      context.strokeStyle = token("fg");
      context.lineWidth = 2;
      context.strokeRect(plot.x, plot.y, plot.w, plot.h);
    }

    // A band from min to max per bucket, dotted min and max lines, a solid average line
    _drawResult(context, plot, token) {
      const { min, avg, max } = this._result;
      const last = avg.length - 1;
      const toX = (bucket) => plot.x + (plot.w * bucket) / last;
      const toY = (value) => plot.y + plot.h * (1 - value / 100);

      context.strokeStyle = token("series-2");
      context.lineWidth = 1;
      avg.forEach((value, bucket) => {
        const x = Math.round(toX(bucket)) + 0.5;
        context.beginPath();
        context.moveTo(x, toY(max[bucket]));
        context.lineTo(x, toY(min[bucket]));
        context.stroke();
      });

      context.strokeStyle = token("series-3");
      context.setLineDash([3, 3]);
      [max, min].forEach((values) => {
        context.beginPath();
        values.forEach((value, bucket) => {
          if (bucket === 0) context.moveTo(toX(bucket), toY(value));
          else context.lineTo(toX(bucket), toY(value));
        });
        context.stroke();
      });

      context.setLineDash([]);
      context.strokeStyle = token("series-1");
      context.fillStyle = token("series-1");
      context.lineWidth = 2;
      context.beginPath();
      avg.forEach((value, bucket) => {
        if (bucket === 0) context.moveTo(toX(bucket), toY(value));
        else context.lineTo(toX(bucket), toY(value));
      });
      context.stroke();
      for (let bucket = 3; bucket <= last; bucket += 11) {
        context.fillRect(toX(bucket) - 3, toY(avg[bucket]) - 3, 6, 6);
      }

      // Direct labels at the right end, so lines differ without colour
      context.fillStyle = token("fg");
      context.textAlign = "left";
      context.textBaseline = "middle";
      context.fillText("max", plot.x + plot.w + 3, toY(max[last]) - 6);
      context.fillText("avg", plot.x + plot.w + 3, toY(avg[last]));
      context.fillText("min", plot.x + plot.w + 3, toY(min[last]) + 6);
    }
  }

  customElements.define("rs-chart-worker", RsChartWorker);
})();
