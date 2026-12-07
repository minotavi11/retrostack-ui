// rs-taskbar — Bottom bar with one button per window and a clock (tech doc §7.2.4)
// Requires: rs-window events (rs-window-focus, -minimize, -close) on document
// Covers: JS+HTML5+CSS3, timers

// How it works: rs-window sends bubbling events with the window id. The taskbar keeps one
// button per id (a Map) and marks the focused one as pressed. A click on a button restores
// or raises that window and fires rs-taskbar-select. A setInterval refreshes the clock
// every second; it stops when the element leaves the page.

(() => {
  if (customElements.get("rs-taskbar")) return;

  const CSS = `
rs-taskbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: var(--rs-z-menu);
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  padding: var(--rs-space-1);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
}
rs-taskbar .rs-taskbar__button {
  display: flex;
  align-items: center;
  flex: 0 1 calc(var(--rs-control-h) * 6);
  min-width: 0;
  height: var(--rs-control-h);
  padding: 0 var(--rs-space-2);
  margin: var(--rs-frame-outset);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  font: inherit;
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-taskbar .rs-taskbar__button[aria-pressed="true"] {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  font-weight: 700;
  box-shadow: var(--rs-frame-pressed);
}
rs-taskbar .rs-taskbar__start:active {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
}
rs-taskbar .rs-taskbar__button:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-taskbar .rs-taskbar__start {
  flex: none;
  font-weight: 700;
}
rs-taskbar .rs-taskbar__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
rs-taskbar .rs-taskbar__windows {
  display: flex;
  flex: 1;
  gap: var(--rs-space-1);
  min-width: 0;
  margin-left: var(--rs-space-2);
}
rs-taskbar .rs-taskbar__clock {
  flex: none;
  display: flex;
  align-items: center;
  height: calc(var(--rs-control-h) - var(--rs-space-1));
  padding: 0 var(--rs-space-3);
  background: var(--rs-surface);
  font-family: var(--rs-font-mono);
  box-shadow: var(--rs-frame-inset);
}
rs-taskbar [hidden] {
  display: none !important;
}
`;

  class RsTaskbar extends HTMLElement {
    static observedAttributes = ["clock", "format"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._buttons = new Map();
      this._activeId = null;
      this._timer = null;
      this._onWindowEvent = (event) => this._handleWindowEvent(event);
    }

    connectedCallback() {
      if (!document.getElementById("rs-taskbar-style")) {
        const style = document.createElement("style");
        style.id = "rs-taskbar-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        this._build();
      }

      ["rs-window-focus", "rs-window-minimize", "rs-window-close"].forEach((name) => {
        document.addEventListener(name, this._onWindowEvent);
      });
      this._startClock();
    }

    disconnectedCallback() {
      ["rs-window-focus", "rs-window-minimize", "rs-window-close"].forEach((name) => {
        document.removeEventListener(name, this._onWindowEvent);
      });
      this._stopClock();
    }

    attributeChangedCallback() {
      if (!this._built || !this.isConnected) return;
      this._startClock();
    }

    get clock() { return this.getAttribute("clock") !== "false"; }
    set clock(value) { this.setAttribute("clock", String(Boolean(value))); }
    get format() {
      const value = this.getAttribute("format");
      if (value === null || value === "24h") return "24h";
      if (value === "12h") return "12h";
      this._warnOnce("format", "format must be \"24h\" or \"12h\", using \"24h\"");
      return "24h";
    }
    set format(value) { this.setAttribute("format", value); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-taskbar: " + message);
    }

    _build() {
      this._start = document.createElement("button");
      this._start.type = "button";
      this._start.className = "rs-taskbar__button rs-taskbar__start";
      this._start.textContent = "Start";

      this._windows = document.createElement("div");
      this._windows.className = "rs-taskbar__windows";
      this._windows.setAttribute("role", "group");
      this._windows.setAttribute("aria-label", "Open windows");

      this._clockBox = document.createElement("time");
      this._clockBox.className = "rs-taskbar__clock";

      this.append(this._start, this._windows, this._clockBox);
      this._windows.addEventListener("click", (event) => this._onButtonClick(event));

      // Windows that were already on the page before this taskbar existed
      document.querySelectorAll("rs-window[id]").forEach((win) => {
        if (win.getAttribute("open") !== "false") this._addButton(win.id, win.getAttribute("title"));
      });
      this._updatePressed();
    }

    _addButton(id, title) {
      let button = this._buttons.get(id);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "rs-taskbar__button";
        button.dataset.id = id;
        const label = document.createElement("span");
        label.className = "rs-taskbar__label";
        button.append(label);
        this._buttons.set(id, button);
        this._windows.append(button);
      }
      const text = title || id;
      button.firstChild.textContent = text;
      // The title attribute shows the full text when the label is cut with an ellipsis
      button.title = text;
      return button;
    }

    _handleWindowEvent(event) {
      const id = event.detail && event.detail.id;
      if (!id) return;

      if (event.type === "rs-window-close") {
        // The window only closes when nobody cancelled the event
        if (event.defaultPrevented) return;
        const button = this._buttons.get(id);
        if (button) button.remove();
        this._buttons.delete(id);
        if (this._activeId === id) this._activeId = null;
      } else {
        // A window opened later (or reopened) shows up the first time it is focused or minimized
        this._addButton(id, event.target.getAttribute("title"));
        if (event.type === "rs-window-focus") this._activeId = id;
        else if (!event.detail.minimized) this._activeId = id;
        else if (this._activeId === id) this._activeId = null;
      }
      this._updatePressed();
    }

    _updatePressed() {
      this._buttons.forEach((button, id) => {
        button.setAttribute("aria-pressed", String(id === this._activeId));
      });
    }

    _onButtonClick(event) {
      const button = event.target.closest("button");
      if (!button) return;
      const id = button.dataset.id;
      const win = document.getElementById(id);
      if (win) {
        // Only public attributes are changed; rs-window raises itself when it reopens or restores
        if (win.getAttribute("open") === "false") win.setAttribute("open", "true");
        else if (win.hasAttribute("minimized")) win.removeAttribute("minimized");
        else {
          // rs-window raises itself on a pointerdown on its host, so we send one (no private code is called)
          const type = "pointerdown";
          win.dispatchEvent(typeof PointerEvent === "function" ? new PointerEvent(type, { bubbles: true }) : new Event(type, { bubbles: true }));
        }
      }
      this.dispatchEvent(new CustomEvent("rs-taskbar-select", {
        bubbles: true,
        composed: true,
        detail: { id },
      }));
    }

    _startClock() {
      this._stopClock();
      this._clockBox.hidden = !this.clock;
      if (!this.clock) return;
      this._showTime();
      this._timer = setInterval(() => this._showTime(), 1000);
    }

    _stopClock() {
      if (this._timer === null) return;
      clearInterval(this._timer);
      this._timer = null;
    }

    _showTime() {
      const now = new Date();
      const minutes = String(now.getMinutes()).padStart(2, "0");
      let text;
      if (this.format === "12h") {
        const hours = now.getHours() % 12 || 12;
        text = hours + ":" + minutes + (now.getHours() < 12 ? " AM" : " PM");
      } else {
        text = String(now.getHours()).padStart(2, "0") + ":" + minutes;
      }
      if (this._clockBox.textContent !== text) this._clockBox.textContent = text;
    }
  }

  customElements.define("rs-taskbar", RsTaskbar);
})();
