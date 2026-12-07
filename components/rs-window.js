// rs-window — Draggable window with title bar, minimize, maximize, resize and close (tech doc §7.2.1)
// Requires: nothing
// Covers: Drag&Drop (Pointer Events), JS+HTML5+CSS3

// How it works: the element is a fixed-position box. Its children move into a body part.
// Dragging the title bar (or the corner grip, which resizes) uses Pointer Events with
// setPointerCapture, so no document listener is needed. Arrow keys move by 8px, Shift+arrows resize.
// "minimized" hides the body, "maximized" fills the viewport by CSS and keeps the old x/y/size.
// The last window raised is "active"; its z-index is --rs-z-window plus a counter.

(() => {
  if (customElements.get("rs-window")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  // Own glyphs (16x16 grid), so the window does not depend on the rs-icon sprite
  const GLYPHS = {
    close: { d: "M3 3l10 10M13 3L3 13", stroke: true },
    minimize: { d: "M3 11h10v2H3z", stroke: false },
    maximize: { d: "M2 2h12v12H2zM4 6v6h8V6z", stroke: false },
    restore: { d: "M6 2h8v8h-2V4H6zM2 6h8v8H2zM4 8v4h4V8z", stroke: false },
    grip: { d: "M4 3h3v3H4zM9 3h3v3H9zM4 7h3v3H4zM9 7h3v3H9zM4 11h3v3H4zM9 11h3v3H9z", stroke: false },
  };

  const KEY_STEP = 8;
  const KEY_DIRECTIONS = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };

  // Shared by all windows: which one is active, and how many raises happened
  let activeWindow = null;
  let raiseCount = 0;

  const CSS = `
rs-window {
  position: fixed;
  z-index: var(--rs-z-window);
  display: flex;
  flex-direction: column;
  max-width: 100vw;
  margin: 0 var(--rs-border-width) var(--rs-border-width) 0;
  padding: var(--rs-border-width);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-window);
}
rs-window[hidden],
rs-window .rs-window__button[hidden],
rs-window .rs-window__grip[hidden] {
  display: none !important;
}
rs-window[minimized] {
  height: auto !important;
}
rs-window[maximized] {
  top: 0 !important;
  left: 0 !important;
  width: 100% !important;
  height: 100% !important;
  max-width: none;
  margin: 0;
}
rs-window[minimized] .rs-window__body,
rs-window[minimized] .rs-window__grip,
rs-window[maximized] .rs-window__grip {
  display: none;
}
rs-window[maximized] .rs-window__titlebar {
  cursor: default;
}
rs-window .rs-window__titlebar {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  height: var(--rs-control-h);
  padding: 0 var(--rs-space-2);
  background: var(--rs-title-bg);
  color: var(--rs-title-fg);
  cursor: move;
  touch-action: none;
  user-select: none;
}
rs-window.is-inactive .rs-window__titlebar {
  background: var(--rs-title-bg-inactive);
}
rs-window .rs-window__titlebar:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-window .rs-window__title {
  flex: 1;
  overflow: hidden;
  font: var(--rs-text-md) / 1 var(--rs-font-heading);
  font-weight: var(--rs-heading-weight);
  text-transform: var(--rs-heading-transform);
  white-space: nowrap;
  text-overflow: ellipsis;
}
rs-window.is-inactive .rs-window__title::after {
  content: " (inactive)";
}
rs-window .rs-window__button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: calc(var(--rs-control-h) - var(--rs-space-2));
  height: calc(var(--rs-control-h) - var(--rs-space-2));
  margin: var(--rs-frame-outset);
  padding: 0;
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-window .rs-window__glyph {
  display: block;
  fill: currentColor;
  shape-rendering: crispEdges;
}
rs-window .rs-window__glyph path {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
}
rs-window .rs-window__glyph path.is-filled {
  fill: currentColor;
  stroke: none;
}
rs-window .rs-window__button:active {
  box-shadow: var(--rs-frame-pressed);
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
}
rs-window.is-inactive .rs-window__button {
  color: var(--rs-fg-disabled);
  box-shadow: var(--rs-frame-flat);
}
rs-window .rs-window__grip {
  position: absolute;
  right: var(--rs-border-width);
  bottom: var(--rs-border-width);
  width: var(--rs-space-4);
  height: var(--rs-space-4);
  color: var(--rs-fg-muted);
  cursor: nwse-resize;
  touch-action: none;
}
rs-window .rs-window__body {
  flex: 1;
  overflow: auto;
  padding: var(--rs-space-4);
}
`;

  class RsWindow extends HTMLElement {
    static observedAttributes = ["title", "x", "y", "width", "height", "closable", "minimizable", "open", "minimized",
      "maximizable", "maximized", "resizable"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._drag = null;
      this._order = 0;
      this._writingBack = false;
      // Was each of the last two pointerdowns on a title button? (double-click check)
      this._buttonDowns = [false, false];
      this._wasMinimized = false;
      this._wasMaximized = false;
      this._onResize = () => this._keepInViewport();
    }

    connectedCallback() {
      if (!document.getElementById("rs-window-style")) {
        const style = document.createElement("style");
        style.id = "rs-window-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      // Added on every connect, removed on every disconnect
      window.addEventListener("resize", this._onResize);

      if (this._built) return;
      this._built = true;

      this._body = document.createElement("div");
      this._body.className = "rs-window__body";
      this._body.append(...this.childNodes);

      this._titleText = document.createElement("span");
      this._titleText.className = "rs-window__title";
      this._minimizeButton = this._makeButton();
      this._maximizeButton = this._makeButton();
      this._closeButton = this._makeButton();
      this._closeButton.setAttribute("aria-label", "Close");
      this._grip = document.createElement("span");
      this._grip.className = "rs-window__grip";
      this._grip.setAttribute("aria-hidden", "true");
      this._grip.append(this._makeGlyph("grip"));

      this._titlebar = document.createElement("div");
      this._titlebar.className = "rs-window__titlebar";
      this._titlebar.tabIndex = 0;
      this._titlebar.setAttribute("role", "group");
      this._titlebar.append(this._titleText, this._minimizeButton, this._maximizeButton, this._closeButton);
      this.append(this._titlebar, this._body, this._grip);

      // These listeners sit on our own parts, so they go away with the element
      this.addEventListener("pointerdown", () => this._raise());
      this.addEventListener("focusin", () => this._raise());
      this._titlebar.addEventListener("pointerdown", (event) => this._onTitleDown(event));
      this._grip.addEventListener("pointerdown", (event) => this._startDrag(event, this._grip, "resize"));
      // Title bar and grip share the handlers. pointerup and pointercancel both end in lostpointercapture
      [this._titlebar, this._grip].forEach((part) => {
        part.addEventListener("pointermove", (event) => this._onPointerMove(event));
        part.addEventListener("lostpointercapture", (event) => this._onPointerEnd(event));
      });
      this._titlebar.addEventListener("dblclick", () => this._onDoubleClick());
      this._titlebar.addEventListener("keydown", (event) => this._onKeyDown(event));
      this._minimizeButton.addEventListener("click", () => { this.minimized = !this.minimized; });
      this._maximizeButton.addEventListener("click", () => { this.maximized = !this.maximized; });
      this._closeButton.addEventListener("click", () => this._close());

      // The two states exclude each other; maximized wins if both are written
      if (this.maximized) this.toggleAttribute("minimized", false);
      this._wasMinimized = this.minimized;
      this._wasMaximized = this.maximized;
      this._updateTitle();
      this._updateButtons();
      this._updateSize();
      this._updatePosition();
      this.hidden = !this.open;
      if (this.open && !this.minimized) this._activate();
    }

    disconnectedCallback() {
      window.removeEventListener("resize", this._onResize);
      this._drag = null;
      if (activeWindow === this) activeWindow = null;
    }

    attributeChangedCallback(name) {
      if (!this._built || this._writingBack) return;
      if (name === "title") this._updateTitle();
      if (["closable", "minimizable", "maximizable", "resizable"].includes(name)) this._updateButtons();
      if (name === "width" || name === "height") this._updateSize();
      if (name === "x" || name === "y") this._updatePosition();
      if (name === "open") this._updateOpen();
      if (name === "minimized") this._updateMinimized();
      if (name === "maximized") this._updateMaximized();
    }

    get title() { return this.getAttribute("title") || ""; }
    set title(value) { this.setAttribute("title", value); }
    get x() { return this._number("x"); }
    set x(value) { this.setAttribute("x", value); }
    get y() { return this._number("y"); }
    set y(value) { this.setAttribute("y", value); }
    get width() { return this._number("width"); }
    set width(value) { this.setAttribute("width", value); }
    get height() { return this._number("height"); }
    set height(value) { this.setAttribute("height", value); }
    // Default true: only the text "false" turns these off
    get closable() { return this.getAttribute("closable") !== "false"; }
    set closable(value) { this.setAttribute("closable", String(Boolean(value))); }
    get minimizable() { return this.getAttribute("minimizable") !== "false"; }
    set minimizable(value) { this.setAttribute("minimizable", String(Boolean(value))); }
    get maximizable() { return this.getAttribute("maximizable") !== "false"; }
    set maximizable(value) { this.setAttribute("maximizable", String(Boolean(value))); }
    get resizable() { return this.getAttribute("resizable") !== "false"; }
    set resizable(value) { this.setAttribute("resizable", String(Boolean(value))); }
    get open() { return this.getAttribute("open") !== "false"; }
    set open(value) { this.setAttribute("open", String(Boolean(value))); }
    get minimized() { return this.hasAttribute("minimized"); }
    set minimized(value) { this.toggleAttribute("minimized", Boolean(value)); }
    get maximized() { return this.hasAttribute("maximized"); }
    set maximized(value) { this.toggleAttribute("maximized", Boolean(value)); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-window: " + message);
    }

    // A number from an attribute, or null when it is missing or not a number
    _number(name) {
      const text = this.getAttribute(name);
      if (text === null) return null;
      const value = Number(text);
      if (text.trim() === "" || Number.isNaN(value)) {
        this._warnOnce(name, name + " must be a number, ignoring it");
        return null;
      }
      return value;
    }

    _makeButton() {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "rs-window__button";
      button.append(this._makeGlyph("close"));
      return button;
    }

    // No icon-size token exists, so the glyph is 16 (its viewBox size)
    _makeGlyph(glyphName) {
      const glyph = document.createElementNS(SVG_NAMESPACE, "svg");
      glyph.setAttribute("class", "rs-window__glyph");
      glyph.setAttribute("viewBox", "0 0 16 16");
      glyph.setAttribute("width", "16");
      glyph.setAttribute("height", "16");
      glyph.setAttribute("aria-hidden", "true");
      glyph.append(document.createElementNS(SVG_NAMESPACE, "path"));
      this._setGlyph(glyph, glyphName);
      return glyph;
    }

    _setGlyph(glyph, glyphName) {
      const path = glyph.firstChild;
      path.setAttribute("d", GLYPHS[glyphName].d);
      path.setAttribute("fill-rule", "evenodd");
      // Stroked glyphs use the CSS stroke; filled ones need the is-filled class
      path.setAttribute("class", GLYPHS[glyphName].stroke ? "" : "is-filled");
    }

    _canResize() {
      return this.resizable && !this.minimized && !this.maximized;
    }

    // Glyphs, button labels and the title bar hint follow the current state
    _updateState() {
      const buttons = [
        [this._minimizeButton, this.minimized, "minimize", "Minimize", "Restore"],
        [this._maximizeButton, this.maximized, "maximize", "Maximize", "Restore size"],
      ];
      buttons.forEach(([button, isOn, glyphName, label, onLabel]) => {
        this._setGlyph(button.firstChild, isOn ? "restore" : glyphName);
        button.setAttribute("aria-label", isOn ? onLabel : label);
      });
      let hint = "";
      if (!this.maximized) {
        hint = ", arrow keys move the window" + (this._canResize() ? ", shift plus arrow keys resize it" : "");
      }
      this._titlebar.setAttribute("aria-label", this._titleText.textContent + hint);
    }

    _updateTitle() {
      if (!this.title) this._warnOnce("title", "the title attribute is required");
      this._titleText.textContent = this.title || "Title missing";
      this.setAttribute("role", "group");
      this.setAttribute("aria-label", this._titleText.textContent);
      this._updateState();
    }

    _updateButtons() {
      this._minimizeButton.hidden = !this.minimizable;
      this._maximizeButton.hidden = !this.maximizable;
      this._grip.hidden = !this.resizable;
      this._closeButton.hidden = !this.closable;
      this._updateState();
    }

    _updateSize() {
      const width = this.width;
      const height = this.height;
      this.style.width = width === null ? "" : width + "px";
      this.style.height = height === null ? "" : height + "px";
    }

    _updateOpen() {
      const wasHidden = this.hidden;
      const hadFocus = this.contains(document.activeElement);
      this.hidden = !this.open;
      if (this.hidden) {
        if (activeWindow === this) activeWindow = null;
        // Hand keyboard focus to the topmost other window, if there is one
        const others = Array.from(document.querySelectorAll("rs-window")).filter((win) => win !== this && !win.hidden && win._titlebar);
        if (hadFocus && others.length > 0) others.reduce((top, win) => (win._order > top._order ? win : top))._titlebar.focus();
      } else if (wasHidden) {
        this._keepInViewport();
        this._raise();
      }
    }

    // Fires rs-window-minimize for every change, whether from the button, the attribute or the property
    _updateMinimized() {
      if (this.minimized === this._wasMinimized) return;
      this._wasMinimized = this.minimized;
      // Collapse in place: leave the maximized state first
      if (this.minimized) this.maximized = false;
      this._updateState();
      // Focus inside the body would be lost when the body is hidden
      if (this.minimized && this._body.contains(document.activeElement)) this._titlebar.focus();
      if (!this.minimized) this._raise();
      this._send("rs-window-minimize", { id: this.id, minimized: this.minimized });
    }

    // CSS does the maximizing; the x/y/size attributes still hold the old geometry
    _updateMaximized() {
      if (this.maximized === this._wasMaximized) return;
      this._wasMaximized = this.maximized;
      if (this.maximized) this.minimized = false;
      else {
        this._updatePosition();
        this._keepInViewport();
      }
      this._updateState();
      this._send("rs-window-maximize", { id: this.id, maximized: this.maximized });
    }

    // Also used before a drag or key press, so a window that was hidden gets clamped late
    _keepInViewport() {
      const rect = this.getBoundingClientRect();
      // A zero-size rect means the window or a parent is hidden (e.g. another route)
      if (this.maximized || (rect.width === 0 && rect.height === 0)) return;
      this._place(rect.left, rect.top);
    }

    _updatePosition() {
      const x = this.x;
      const y = this.y;
      if (this.maximized || (x === null && y === null)) return;
      const rect = this.getBoundingClientRect();
      this._place(x === null ? rect.left : x, y === null ? rect.top : y);
    }

    // Keeps the whole title bar inside the viewport
    _place(x, y) {
      // Zero size means a hidden parent: place raw, clamp on the next move
      if (this.offsetWidth === 0 && this._titlebar.offsetHeight === 0) {
        this.style.left = x + "px";
        this.style.top = y + "px";
        return;
      }
      const maxLeft = Math.max(0, document.documentElement.clientWidth - this.offsetWidth);
      const maxTop = Math.max(0, document.documentElement.clientHeight - this._titlebar.offsetHeight);
      this.style.left = Math.min(Math.max(x, 0), maxLeft) + "px";
      this.style.top = Math.min(Math.max(y, 0), maxTop) + "px";
    }

    // Smallest size: room for the buttons and a short title, and the title bar plus one control
    _resizeTo(width, height) {
      const rect = this.getBoundingClientRect();
      const barHeight = this._titlebar.offsetHeight;
      const frame = parseFloat(getComputedStyle(this).paddingTop) * 2;
      const maxWidth = document.documentElement.clientWidth - rect.left;
      const maxHeight = document.documentElement.clientHeight - rect.top;
      this.style.width = Math.min(Math.max(width, barHeight * 6 + frame), maxWidth) + "px";
      this.style.height = Math.min(Math.max(height, barHeight * 2 + frame), maxHeight) + "px";
    }

    _activate() {
      if (activeWindow && activeWindow !== this) activeWindow.classList.add("is-inactive");
      activeWindow = this;
      this.classList.remove("is-inactive");
    }

    // Does nothing for the active window, so one click or restore sends one rs-window-focus
    _raise() {
      if (activeWindow === this) return;
      this._activate();
      raiseCount += 1;
      this._order = raiseCount;
      this.style.zIndex = "calc(var(--rs-z-window) + " + raiseCount + ")";
      this._send("rs-window-focus", { id: this.id });
    }

    _send(name, detail, cancelable = false) {
      if (!this.id) this._warnOnce("id", "an id is needed so rs-taskbar can list this window");
      const event = new CustomEvent(name, { bubbles: true, composed: true, cancelable, detail });
      this.dispatchEvent(event);
      return event;
    }

    _close() {
      const event = this._send("rs-window-close", { id: this.id }, true);
      if (!event.defaultPrevented) this.open = false;
    }

    _onTitleDown(event) {
      const onButton = event.target.closest("button") !== null;
      this._buttonDowns = [this._buttonDowns[1], onButton];
      if (onButton || this.maximized) return;
      this._startDrag(event, this._titlebar, "move");
    }

    // kind is "move" (title bar) or "resize" (grip); both are dragged the same way
    _startDrag(event, part, kind) {
      // Mouse: left button only. Ignore a second pointer while a drag runs
      if (event.button !== 0 || this._drag || (kind === "resize" && !this._canResize())) return;
      this._keepInViewport();
      this._drag = {
        kind,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        rect: this.getBoundingClientRect(),
        before: this._measure(kind),
      };
      part.setPointerCapture(event.pointerId);
    }

    _onPointerMove(event) {
      const drag = this._drag;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (drag.kind === "move") this._place(drag.rect.left + dx, drag.rect.top + dy);
      else this._resizeTo(drag.rect.width + dx, drag.rect.height + dy);
    }

    _onPointerEnd(event) {
      const drag = this._drag;
      if (!drag || event.pointerId !== drag.pointerId) return;
      this._drag = null;
      this._announce(drag.kind, drag.before);
    }

    _onDoubleClick() {
      // Ignore it when either click of the pair was on a title button
      if (this._buttonDowns.some(Boolean)) return;
      if (this.minimized) this.minimized = false;
      else if (this.maximizable) this.maximized = !this.maximized;
    }

    _onKeyDown(event) {
      const direction = KEY_DIRECTIONS[event.key];
      // Ignore keys pressed on the title buttons
      if (!direction || event.target !== this._titlebar || this.maximized) return;
      event.preventDefault();
      const kind = event.shiftKey ? "resize" : "move";
      if (kind === "resize" && !this._canResize()) return;
      this._keepInViewport();
      const before = this._measure(kind);
      const rect = this.getBoundingClientRect();
      const dx = direction[0] * KEY_STEP;
      const dy = direction[1] * KEY_STEP;
      if (kind === "move") this._place(rect.left + dx, rect.top + dy);
      else this._resizeTo(rect.width + dx, rect.height + dy);
      this._announce(kind, before);
    }

    // The values an event reports: x/y for a move, width/height for a resize
    _measure(kind) {
      const rect = this.getBoundingClientRect();
      if (kind === "move") return { x: Math.round(rect.left), y: Math.round(rect.top) };
      return { width: Math.round(rect.width), height: Math.round(rect.height) };
    }

    // Writes the attributes back and sends the event, but only if the values changed
    _announce(kind, before) {
      const now = this._measure(kind);
      if (Object.keys(now).every((name) => now[name] === before[name])) return;
      // The flag stops attributeChangedCallback from re-applying one value while the other is written
      this._writingBack = true;
      Object.keys(now).forEach((name) => this.setAttribute(name, now[name]));
      this._writingBack = false;
      this._send(kind === "move" ? "rs-window-move" : "rs-window-resize", { id: this.id, ...now });
    }
  }

  customElements.define("rs-window", RsWindow);
})();
