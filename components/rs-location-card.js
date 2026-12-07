// rs-location-card — "You are here" card with an animated pin and a fallback (tech doc §7.5.6)
// Requires: nothing
// Covers: Geolocation, SVG animated

// How it works: the "Locate me" button calls navigator.geolocation.getCurrentPosition, so the
// browser only asks after a user action (the "auto" attribute asks on load instead). The result
// is one of four states: idle, locating, found or error. Each error code and the missing or
// insecure API has its own message. The pin is an inline SVG that CSS bounces. There is no map
// and no network call: only the coordinates and the accuracy are shown.

(() => {
  if (customElements.get("rs-location-card")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  // Without a limit the browser may wait forever and the timeout error never comes
  const TIMEOUT_MS = 10000;
  const IDLE_TEXT = "Press the button to find your position.";
  const HOSTED_HINT = " On a local file, use the hosted (HTTPS) version.";
  // Keys are the GeolocationPositionError codes
  const ERROR_TEXT = {
    1: "permission denied. Allow location access in the browser, then try again.",
    2: "position unavailable. Try again.",
    3: "the request timed out. Try again.",
  };

  const CSS = `
rs-location-card {
  display: flex;
  gap: var(--rs-space-3);
  align-items: flex-start;
  padding: var(--rs-space-3);
  margin: 0 var(--rs-border-width) var(--rs-border-width) 0;
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-window);
}
rs-location-card [hidden] {
  display: none !important;
}
rs-location-card .rs-location-card__pin {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: calc(var(--rs-space-6) + var(--rs-space-4));
  height: calc(var(--rs-space-6) + var(--rs-space-4));
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-location-card .rs-location-card__pin svg {
  width: var(--rs-space-6);
  height: var(--rs-space-6);
  fill: currentColor;
  shape-rendering: crispEdges;
  animation: rs-location-card-bounce var(--rs-duration-slow) var(--rs-ease) infinite alternate;
}
@keyframes rs-location-card-bounce {
  to { transform: translateY(calc(-1 * var(--rs-space-2))); }
}
@media (prefers-reduced-motion: reduce) {
  rs-location-card .rs-location-card__pin svg { animation: none; }
}
rs-location-card .rs-location-card__body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--rs-space-2);
  min-width: 0;
}
rs-location-card .rs-location-card__body p {
  margin: 0;
}
rs-location-card .rs-location-card__title {
  font-weight: var(--rs-heading-weight);
}
rs-location-card .rs-location-card__message--ok {
  color: var(--rs-success);
}
rs-location-card .rs-location-card__message--error {
  color: var(--rs-danger);
}
rs-location-card .rs-location-card__coords {
  padding-top: var(--rs-space-2);
  font-family: var(--rs-font-mono);
}
rs-location-card .rs-location-card__button {
  height: var(--rs-control-h);
  min-width: var(--rs-control-h);
  padding: 0 var(--rs-space-4);
  margin: var(--rs-frame-outset);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  font: inherit;
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-location-card .rs-location-card__button:active {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
}
rs-location-card .rs-location-card__button:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
`;

  class RsLocationCard extends HTMLElement {
    static observedAttributes = ["fallback"];

    constructor() {
      super();
      this._built = false;
      this._state = "idle";
      this._request = 0;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-location-card-style")) {
        const style = document.createElement("style");
        style.id = "rs-location-card-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) {
        // Reconnected while still idle: ask again once, as on the first connect
        if (this.auto && this._state === "idle") this._locate();
        return;
      }
      this._built = true;

      const pin = document.createElement("div");
      pin.className = "rs-location-card__pin";
      pin.append(this._makePin());

      this._title = document.createElement("p");
      this._title.className = "rs-location-card__title";
      this._title.textContent = "You are here";
      // A live region, so a screen reader speaks each state change
      this._status = document.createElement("div");
      this._status.setAttribute("role", "status");
      this._message = document.createElement("p");
      this._coords = document.createElement("p");
      this._coords.className = "rs-location-card__coords";
      this._status.append(this._message, this._coords);
      this._fallback = document.createElement("p");
      this._button = document.createElement("button");
      this._button.type = "button";
      this._button.className = "rs-location-card__button";
      this._button.addEventListener("click", () => this._locate());

      const body = document.createElement("div");
      body.className = "rs-location-card__body";
      body.append(this._title, this._status, this._fallback, this._button);
      this.append(pin, body);

      this._show("idle", IDLE_TEXT);
      if (this.auto) this._locate();
    }

    attributeChangedCallback(name) {
      if (!this._built || name !== "fallback") return;
      this._showFallback();
    }

    disconnectedCallback() {
      // A request that is still open must not write into a card that is gone
      this._request += 1;
      if (this._state === "locating") this._show("idle", IDLE_TEXT);
    }

    get auto() { return this.hasAttribute("auto"); }
    set auto(value) { this.toggleAttribute("auto", Boolean(value)); }
    get highAccuracy() { return this.hasAttribute("high-accuracy"); }
    set highAccuracy(value) { this.toggleAttribute("high-accuracy", Boolean(value)); }
    get fallback() { return this.getAttribute("fallback") || ""; }
    set fallback(value) { this.setAttribute("fallback", value); }

    _makePin() {
      const svg = document.createElementNS(SVG_NAMESPACE, "svg");
      svg.setAttribute("viewBox", "0 0 16 16");
      svg.setAttribute("aria-hidden", "true");
      const shape = document.createElementNS(SVG_NAMESPACE, "path");
      shape.setAttribute("fill-rule", "evenodd");
      shape.setAttribute("d", "M6 1h4v1h2v2h1v4h-1v2h-2v2H9v3H7v-3H6v-2H4V8H3V4h1V2h2zM7 4v3h2V4z");
      svg.append(shape);
      return svg;
    }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn(message);
    }

    _locate() {
      // Pressing again while locating is allowed: a dismissed prompt never answers, and the
      // request counter below makes the older answer harmless
      // First, so a plain HTTP page gets the HTTPS hint even where the API is hidden
      if (window.isSecureContext === false) {
        this._warnOnce("secure", "rs-location-card: geolocation needs a secure (HTTPS) page");
        this._fail(2, "geolocation needs a secure (HTTPS) page.");
        return;
      }
      if (!navigator.geolocation) {
        this._warnOnce("api", "rs-location-card: this browser has no geolocation");
        this._fail(2, "this browser has no geolocation.");
        return;
      }
      this._show("locating", "Locating…");
      this._request += 1;
      const request = this._request;
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (request === this._request) this._succeed(position.coords);
        },
        (error) => {
          if (request === this._request) this._fail(error.code, ERROR_TEXT[error.code] || error.message);
        },
        { enableHighAccuracy: this.highAccuracy, timeout: TIMEOUT_MS },
      );
    }

    _succeed(coords) {
      this._coords.textContent = coords.latitude.toFixed(4) + ", " + coords.longitude.toFixed(4)
        + " (accuracy " + Math.round(coords.accuracy) + " m)";
      this._show("found", "Position found");
      this.dispatchEvent(new CustomEvent("rs-location", {
        bubbles: true,
        composed: true,
        detail: { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy },
      }));
    }

    _fail(code, text) {
      const message = location.protocol === "file:" ? text + HOSTED_HINT : text;
      this._show("error", "Error: " + message);
      this.dispatchEvent(new CustomEvent("rs-location-error", {
        bubbles: true,
        composed: true,
        detail: { code, message },
      }));
    }

    _show(state, text) {
      this._state = state;
      this._message.textContent = text;
      this._message.className = state === "found" ? "rs-location-card__message--ok"
        : state === "error" ? "rs-location-card__message--error" : "";
      this._title.hidden = state !== "found";
      this._coords.hidden = state !== "found";
      this._button.textContent = state === "found" ? "Locate again"
        : state === "error" ? "Try again" : "Locate me";
      this._showFallback();
    }

    _showFallback() {
      this._fallback.hidden = this._state !== "error" || !this.fallback;
      this._fallback.textContent = "Fallback: " + this.fallback;
    }
  }

  customElements.define("rs-location-card", RsLocationCard);
})();
