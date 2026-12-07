// rs-toast — Slide-in notification with animated icon, countdown and optional sound (tech doc §7.3.1)
// Requires: nothing
// Covers: SVG animated, audio

// How it works: RsToast.show({ message, type, duration }) creates an <rs-toast> and puts it
// in a fixed stack in the corner. The toast draws its own inline SVG icon (the outline draws
// itself with a CSS animation) and a countdown bar of 8 pixel segments. One setInterval ticks
// every 100 ms and removes segments; hover or focus pauses it. Sound plays only when the
// "sound" attribute is set and the user has already clicked or pressed a key once.

(() => {
  if (customElements.get("rs-toast")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const TYPES = ["info", "success", "warning", "danger"];
  const DEFAULT_DURATION = 4000;
  const SEGMENTS = 8;
  const TICK = 100;
  const OCTAGON = "M5 2h6l3 3v6l-3 3H5l-3-3V5z";

  // Each icon is a list of paths; "line" paths are drawn as outlines, the others are filled
  const ICONS = {
    info: [{ d: OCTAGON, line: true }, { d: "M7 4h2v2H7zM7 7h2v5H7z" }],
    success: [{ d: OCTAGON, line: true }, { d: "M5 8l2 2 4-4", line: true }],
    warning: [{ d: "M8 2l7 12H1z", line: true }, { d: "M7 6h2v4H7zM7 11h2v2H7z" }],
    danger: [{ d: OCTAGON, line: true }, { d: "M5.5 5.5l5 5M10.5 5.5l-5 5", line: true }],
  };
  const CLOSE_ICON = "M3 3l10 10M13 3L3 13";
  const WORDS = { info: "Info", success: "Done", warning: "Warning", danger: "Error" };
  // Recorded by the team (tech doc §10); a missing file is ignored
  const SOUNDS = {
    info: "assets/audio/click.wav",
    warning: "assets/audio/click.wav",
    success: "assets/audio/success.wav",
    danger: "assets/audio/error.wav",
  };

  const CSS = `
rs-toast-stack {
  position: fixed;
  right: var(--rs-space-4);
  bottom: var(--rs-space-4);
  z-index: var(--rs-z-toast);
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-2);
  align-items: flex-end;
  pointer-events: none;
}
rs-toast {
  display: flex;
  width: 340px;
  max-width: 100%;
  margin: 0 var(--rs-border-width) var(--rs-border-width) 0;
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  font: var(--rs-text-md) / var(--rs-leading) var(--rs-font);
  box-shadow: var(--rs-frame-flat), var(--rs-shadow-float);
  pointer-events: auto;
  animation: rs-toast-slide var(--rs-duration-slow) var(--rs-ease);
}
rs-toast[type="info"] { --rs-toast-color: var(--rs-info); }
rs-toast[type="success"] { --rs-toast-color: var(--rs-success); }
rs-toast[type="warning"] { --rs-toast-color: var(--rs-warning); }
rs-toast[type="danger"] { --rs-toast-color: var(--rs-danger); }
rs-toast .rs-toast__status {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  background: var(--rs-toast-color);
  color: var(--rs-on-status);
}
rs-toast .rs-toast__line {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-dasharray: 24;
  animation: rs-toast-draw var(--rs-duration-slow) var(--rs-ease) var(--rs-duration-normal) backwards;
}
rs-toast .rs-toast__fill {
  fill: currentColor;
}
rs-toast .rs-toast__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
rs-toast .rs-toast__message {
  padding: var(--rs-space-2) var(--rs-space-3);
}
rs-toast .rs-toast__bar {
  display: flex;
  gap: var(--rs-space-1);
  padding: 0 var(--rs-space-2) var(--rs-space-1);
}
rs-toast .rs-toast__segment {
  flex: 1;
  height: var(--rs-space-1);
  background: var(--rs-toast-color);
}
rs-toast .rs-toast__segment--off {
  background: none;
  box-shadow: inset 0 0 0 1px var(--rs-line);
}
rs-toast .rs-toast__close {
  align-self: flex-start;
  width: var(--rs-space-5);
  height: var(--rs-space-5);
  margin: var(--rs-space-1);
  padding: 0;
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-toast .rs-toast__close:active {
  box-shadow: var(--rs-frame-pressed);
}
rs-toast .rs-toast__close:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
@media (prefers-reduced-motion: reduce) {
  rs-toast .rs-toast__line { animation: none; }
}
@keyframes rs-toast-slide {
  from { transform: translateX(120%); }
  to { transform: translateX(0); }
}
@keyframes rs-toast-draw {
  from { stroke-dashoffset: 24; }
  to { stroke-dashoffset: 0; }
}
`;

  // Browsers block sound until the user has acted once, so remember the first action
  let userHasActed = false;
  const markUserActed = () => { userHasActed = true; };
  document.addEventListener("pointerdown", markUserActed, { once: true });
  document.addEventListener("keydown", markUserActed, { once: true });

  function makeSvg(size, paths) {
    const svg = document.createElementNS(SVG_NAMESPACE, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("width", size);
    svg.setAttribute("height", size);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("shape-rendering", "crispEdges");
    paths.forEach((item) => {
      const path = document.createElementNS(SVG_NAMESPACE, "path");
      path.setAttribute("d", item.d);
      path.setAttribute("class", item.line ? "rs-toast__line" : "rs-toast__fill");
      svg.append(path);
    });
    return svg;
  }

  class RsToast extends HTMLElement {
    static observedAttributes = ["type", "duration", "sound"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._timer = 0;
      this._closed = false;
      this._onPause = () => { this._pause(); };
      // Stay paused while the pointer is over the toast or focus is inside it
      this._onResume = () => {
        if (!this.matches(":hover, :focus-within")) this._resume();
      };
    }

    connectedCallback() {
      if (!document.getElementById("rs-toast-style")) {
        const style = document.createElement("style");
        style.id = "rs-toast-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        // Text written inside the tag is the message
        this._messageText = this.textContent.trim();
        this.textContent = "";

        this._status = document.createElement("span");
        this._status.className = "rs-toast__status";

        this._message = document.createElement("span");
        this._message.className = "rs-toast__message";
        this._word = document.createElement("strong");
        this._text = document.createElement("span");
        this._message.append(this._word, this._text);

        this._bar = document.createElement("span");
        this._bar.className = "rs-toast__bar";
        this._segments = [];
        for (let index = 0; index < SEGMENTS; index += 1) {
          const segment = document.createElement("i");
          segment.className = "rs-toast__segment";
          this._segments.push(segment);
          this._bar.append(segment);
        }

        const body = document.createElement("span");
        body.className = "rs-toast__body";
        body.append(this._message, this._bar);

        this._closeButton = document.createElement("button");
        this._closeButton.type = "button";
        this._closeButton.className = "rs-toast__close";
        this._closeButton.setAttribute("aria-label", "Close");
        this._closeButton.append(makeSvg(16, [{ d: CLOSE_ICON, line: true }]));
        this._closeButton.addEventListener("click", () => this.close());

        this.append(this._status, body, this._closeButton);
        this._renderType();
        if (this.sound) this._playSound();
      }

      // Listeners and timer are added on every connect so disconnect can remove them all
      this.addEventListener("mouseenter", this._onPause);
      this.addEventListener("mouseleave", this._onResume);
      this.addEventListener("focusin", this._onPause);
      this.addEventListener("focusout", this._onResume);
      this._restartCountdown();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "type") this._renderType();
      if (name === "duration") this._restartCountdown();
    }

    disconnectedCallback() {
      this._stopTimer();
      this.removeEventListener("mouseenter", this._onPause);
      this.removeEventListener("mouseleave", this._onResume);
      this.removeEventListener("focusin", this._onPause);
      this.removeEventListener("focusout", this._onResume);
    }

    get type() {
      const value = this.getAttribute("type");
      if (value === null) return "info";
      if (!TYPES.includes(value)) {
        this._warnOnce(`type "${value}" is not valid, using info`);
        return "info";
      }
      return value;
    }
    set type(value) { this.setAttribute("type", value); }
    get duration() {
      const raw = this.getAttribute("duration");
      if (raw === null) return DEFAULT_DURATION;
      const number = parseInt(raw, 10);
      if (!Number.isFinite(number) || number < 0) {
        this._warnOnce(`duration "${raw}" is not valid, using ${DEFAULT_DURATION}`);
        return DEFAULT_DURATION;
      }
      return number;
    }
    set duration(value) { this.setAttribute("duration", value); }
    get sound() { return this.hasAttribute("sound"); }
    set sound(value) { this.toggleAttribute("sound", Boolean(value)); }

    close() {
      if (this._closed) return;
      this._closed = true;
      this.dispatchEvent(new CustomEvent("rs-toast-close", { bubbles: true, composed: true }));
      const stack = this.parentElement;
      this.remove();
      if (stack && stack.localName === "rs-toast-stack" && !stack.children.length) stack.remove();
    }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-toast: " + message);
    }

    _renderType() {
      const type = this.type;
      // The CSS colour rules read the attribute, so an invalid value must be replaced
      if (this.getAttribute("type") !== type) this.setAttribute("type", type);
      // Non-danger toasts are announced by the stack, which is a polite live region
      if (type === "danger") this.setAttribute("role", "alert");
      else this.removeAttribute("role");
      this._status.replaceChildren(makeSvg(24, ICONS[type]));
      this._word.textContent = WORDS[type] + ": ";
      this._text.textContent = this._messageText;
    }

    _restartCountdown() {
      this._stopTimer();
      this._remaining = this.duration;
      this._paintBar();
      // Duration 0 means the toast stays until it is closed
      if (this.duration === 0) return;
      this._startTimer();
    }

    _startTimer() {
      if (this._timer || this.duration === 0) return;
      // Real clock time, so a throttled background tab cannot stretch the toast
      this._endsAt = Date.now() + this._remaining;
      this._timer = setInterval(() => {
        this._remaining = this._endsAt - Date.now();
        this._paintBar();
        if (this._remaining <= 0) this.close();
      }, TICK);
    }

    _stopTimer() {
      clearInterval(this._timer);
      this._timer = 0;
    }

    _pause() {
      if (this._timer) this._remaining = this._endsAt - Date.now();
      this._stopTimer();
    }
    _resume() { this._startTimer(); }

    _paintBar() {
      const duration = this.duration;
      const left = duration === 0 ? SEGMENTS : Math.ceil((Math.max(this._remaining, 0) / duration) * SEGMENTS);
      this._segments.forEach((segment, index) => {
        segment.classList.toggle("rs-toast__segment--off", index >= left);
      });
    }

    _playSound() {
      if (!userHasActed) return;
      const audio = new Audio(SOUNDS[this.type]);
      const attempt = audio.play();
      // A blocked or missing file must fail quietly
      if (attempt && attempt.catch) attempt.catch(() => {});
    }
  }

  customElements.define("rs-toast", RsToast);

  // The one allowed global: a helper that builds a toast and puts it in the corner stack
  window.RsToast = {
    show({ message = "", type = "info", duration = DEFAULT_DURATION, sound = false } = {}) {
      let stack = document.querySelector("rs-toast-stack");
      if (!stack) {
        stack = document.createElement("rs-toast-stack");
        stack.setAttribute("role", "status");
        document.body.append(stack);
      }
      const toast = document.createElement("rs-toast");
      toast.setAttribute("type", type);
      // Danger needs role="alert" in place before its text arrives, or it is not announced
      if (type === "danger") toast.setAttribute("role", "alert");
      toast.textContent = String(message);
      toast.setAttribute("duration", duration);
      if (sound) toast.setAttribute("sound", "");
      stack.append(toast);
      return toast;
    },
  };
})();
