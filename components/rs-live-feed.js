// rs-live-feed — List of live updates from a server stream or a simulation (tech doc §7.4.6)
// Requires: nothing
// Covers: Server-sent events, timers

// How it works: with a src attribute an EventSource reads a server-sent events stream; without
// it a setInterval makes fake sensor lines. Both paths call the same _handleMessage(), which
// adds the newest line at the top, trims the list to "max" and fires rs-feed-item. A status line
// shows the connection state. The Pause button closes the stream or timer, Resume opens it again.

(() => {
  if (customElements.get("rs-live-feed")) return;

  const STATUS_TEXT = {
    open: "Connected",
    error: "Error: connection lost",
    closed: "Closed",
    paused: "Paused",
  };

  const CSS = `
rs-live-feed {
  display: block;
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-inset);
}
rs-live-feed .rs-live-feed__bar {
  display: flex;
  align-items: center;
  gap: var(--rs-space-2);
  padding: var(--rs-space-1) var(--rs-space-2);
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-flat);
  font-size: var(--rs-text-sm);
}
rs-live-feed .rs-live-feed__status {
  flex: 1;
}
rs-live-feed .rs-live-feed__status--error {
  color: var(--rs-danger);
}
rs-live-feed .rs-live-feed__button {
  height: calc(var(--rs-control-h) - var(--rs-space-2));
  min-width: calc(var(--rs-control-h) * 2);
  padding: 0 var(--rs-space-2);
  margin: var(--rs-frame-outset);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  font: inherit;
  font-size: var(--rs-text-sm);
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-live-feed .rs-live-feed__button:active {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
}
rs-live-feed .rs-live-feed__button:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-live-feed .rs-live-feed__list {
  list-style: none;
  margin: 0;
  padding: var(--rs-space-1) var(--rs-space-2);
}
rs-live-feed .rs-live-feed__item {
  display: flex;
  gap: var(--rs-space-2);
  padding: var(--rs-space-1) 0;
  border-bottom: var(--rs-border-width) solid var(--rs-line);
  font-size: var(--rs-text-sm);
}
rs-live-feed .rs-live-feed__item:last-child {
  border-bottom: 0;
}
rs-live-feed .rs-live-feed__time {
  flex: none;
  font-family: var(--rs-font-mono);
  color: var(--rs-fg-muted);
}
rs-live-feed .rs-live-feed__empty {
  margin: 0;
  padding: var(--rs-space-1) var(--rs-space-2);
  font-size: var(--rs-text-sm);
  color: var(--rs-fg-muted);
}
`;

  class RsLiveFeed extends HTMLElement {
    static observedAttributes = ["src", "max", "interval"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._paused = false;
      this._source = null;
      this._timer = 0;
      this._state = "";
    }

    connectedCallback() {
      if (!document.getElementById("rs-live-feed-style")) {
        const style = document.createElement("style");
        style.id = "rs-live-feed-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        this._build();
      }

      // Moving the element disconnects and reconnects it; the feed picks up again unless paused
      if (!this._paused) this._connect();
    }

    disconnectedCallback() {
      this._disconnect();
      // Forget the state, so a later reconnect reports "open" again
      this._state = "";
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "max") this._trim();
      // The interval only matters to the simulation; a real stream keeps running
      const restarts = name === "src" || (name === "interval" && !this.src);
      if (restarts && this.isConnected && !this._paused) this._connect();
    }

    get src() { return this.getAttribute("src") || ""; }
    set src(value) { this.setAttribute("src", value); }
    get max() { return this._whole("max", 20); }
    set max(value) { this.setAttribute("max", value); }
    get interval() { return this._whole("interval", 2000); }
    set interval(value) { this.setAttribute("interval", value); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-live-feed: " + message);
    }

    _whole(name, fallback) {
      const raw = this.getAttribute(name);
      if (raw === null) return fallback;
      const number = parseInt(raw, 10);
      if (!Number.isFinite(number) || number < 1) {
        this._warnOnce(`${name} "${raw}" must be a whole number of at least 1, using ${fallback}`);
        return fallback;
      }
      return number;
    }

    _build() {
      this._status = document.createElement("span");
      this._status.className = "rs-live-feed__status";
      this._status.setAttribute("role", "status");

      this._button = document.createElement("button");
      this._button.type = "button";
      this._button.className = "rs-live-feed__button";
      this._button.textContent = "Pause";
      this._button.addEventListener("click", () => this._togglePause());

      const bar = document.createElement("div");
      bar.className = "rs-live-feed__bar";
      bar.append(this._status, this._button);

      this._empty = document.createElement("p");
      this._empty.className = "rs-live-feed__empty";
      this._empty.textContent = "No data.";

      this._list = document.createElement("ol");
      this._list.className = "rs-live-feed__list";
      this._list.setAttribute("role", "log");
      this._list.setAttribute("aria-live", "polite");

      this.append(bar, this._empty, this._list);
    }

    // Starts the stream or the simulation, closing the old one first
    _connect() {
      this._disconnect();
      // Forget the old state, so the next _setState("open") updates the text and fires the event
      this._state = "";
      this._showStatus("Connecting...", false);

      if (this.src && typeof EventSource === "undefined") {
        this._warnOnce("EventSource is not available, using the simulated feed");
      } else if (this.src) {
        try {
          this._source = new EventSource(this.src);
        } catch (error) {
          this._warnOnce(`src "${this.src}" is not a valid URL`);
          this._setState("error");
          return;
        }
        this._source.onopen = () => this._setState("open");
        this._source.onmessage = (event) => this._handleMessage(event.data, "sse");
        this._source.onerror = () => this._setState("error");
        return;
      }

      this._setState("open");
      this._timer = setInterval(() => this._handleMessage(this._simulatedLine(), "simulated"), this.interval);
    }

    // Closes the EventSource and stops the timer; nothing is left running
    _disconnect() {
      if (this._source) this._source.close();
      this._source = null;
      clearInterval(this._timer);
      this._timer = 0;
    }

    _togglePause() {
      this._paused = !this._paused;
      this._button.textContent = this._paused ? "Resume" : "Pause";
      if (this._paused) {
        this._disconnect();
        this._setState("closed", "paused");
      } else {
        this._connect();
      }
    }

    _simulatedLine() {
      const sensor = Math.floor(Math.random() * 3) + 1;
      return `sensor-${sensor} reading ${(15 + Math.random() * 10).toFixed(1)}`;
    }

    // The one place where a line arrives, whether it came from the server or the timer
    _handleMessage(data, source) {
      const item = document.createElement("li");
      item.className = "rs-live-feed__item";
      const time = document.createElement("time");
      time.className = "rs-live-feed__time";
      time.textContent = new Date().toTimeString().slice(0, 8);
      const text = document.createElement("span");
      text.textContent = data;
      item.append(time, text);

      // Newest first
      this._list.prepend(item);
      this._trim();
      this.dispatchEvent(new CustomEvent("rs-feed-item", {
        bubbles: true,
        composed: true,
        detail: { data, source },
      }));
    }

    _trim() {
      while (this._list.children.length > this.max) this._list.lastElementChild.remove();
      this._empty.hidden = this._list.children.length > 0;
    }

    _showStatus(text, isError) {
      this._status.textContent = text;
      this._status.classList.toggle("rs-live-feed__status--error", isError);
    }

    // Tells the page only when the state really changes
    _setState(state, textKey = state) {
      if (state === this._state) return;
      this._state = state;
      this._showStatus(STATUS_TEXT[textKey], state === "error");
      this.dispatchEvent(new CustomEvent("rs-feed-status", {
        bubbles: true,
        composed: true,
        detail: { state },
      }));
    }
  }

  customElements.define("rs-live-feed", RsLiveFeed);
})();
