// rs-modal — Dialog with slide animation and dither backdrop (tech doc §7.2.7)
// Requires: nothing
// Covers: JS+HTML5+CSS3

// How it works: the element builds a native <dialog> with a title bar and moves its children into the body.
// showModal() gives the focus trap, Esc and the inert page behind. The ::backdrop is a 2px Ink checker.
// Opening slides in with CSS; closing first plays a short CSS animation, then calls dialog.close().
// The "open" attribute is the switch. Every close reports a reason in rs-modal-close.

(() => {
  if (customElements.get("rs-modal")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  let modalCount = 0;

  const CSS = `
rs-modal {
  display: block;
}
rs-modal .rs-modal__dialog {
  width: 360px;
  max-width: calc(100vw - var(--rs-space-6));
  max-height: calc(100vh - var(--rs-space-6));
  margin: auto;
  padding: var(--rs-border-width);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-window);
}
rs-modal .rs-modal__dialog[open] {
  display: flex;
  flex-direction: column;
  animation: rs-modal-in var(--rs-duration-normal) var(--rs-ease);
}
rs-modal .rs-modal__dialog.is-closing {
  animation: rs-modal-out var(--rs-duration-fast) var(--rs-ease) forwards;
}
rs-modal .rs-modal__dialog::backdrop {
  background: conic-gradient(var(--rs-fg) 25%, transparent 0) 0 0 / 4px 4px;
}
rs-modal .rs-modal__titlebar {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  height: var(--rs-control-h);
  padding: 0 var(--rs-space-2);
  background: var(--rs-title-bg);
  color: var(--rs-title-fg);
}
rs-modal .rs-modal__title {
  flex: 1;
  margin: 0;
  overflow: hidden;
  font: var(--rs-text-md) / 1 var(--rs-font-heading);
  font-weight: var(--rs-heading-weight);
  text-transform: var(--rs-heading-transform);
  white-space: nowrap;
  text-overflow: ellipsis;
}
rs-modal .rs-modal__close {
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
rs-modal .rs-modal__close:active {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
}
rs-modal .rs-modal__close:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-modal .rs-modal__glyph {
  display: block;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
rs-modal .rs-modal__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: var(--rs-space-4);
}
@keyframes rs-modal-in {
  from { transform: translateY(-12px); }
  to { transform: translateY(0); }
}
@keyframes rs-modal-out {
  from { transform: translateY(0); }
  to { transform: translateY(12px); }
}
@media (prefers-reduced-motion: reduce) {
  rs-modal .rs-modal__dialog[open],
  rs-modal .rs-modal__dialog.is-closing {
    animation: none;
  }
}
`;

  class RsModal extends HTMLElement {
    static observedAttributes = ["open", "title", "dismissable"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._opener = null;
      this._reason = "api";
      this._writingBack = false;
      this._onAnimationEnd = (event) => this._handleAnimationEnd(event);
    }

    connectedCallback() {
      if (!document.getElementById("rs-modal-style")) {
        const style = document.createElement("style");
        style.id = "rs-modal-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        this._build();
      }
      if (this.open) this._show();
    }

    disconnectedCallback() {
      // A removed dialog leaves the top layer; drop "open" so a reconnect calls showModal again
      if (this._dialog && this._dialog.open) this.removeAttribute("open");
      this._opener = null;
    }

    attributeChangedCallback(name) {
      if (!this._built || this._writingBack) return;
      if (name === "title") this._updateTitle();
      if (name === "open") {
        if (this.open) this._show();
        else this._close("api");
      }
    }

    get open() { return this.hasAttribute("open"); }
    set open(value) { this.toggleAttribute("open", Boolean(value)); }
    // Note: the browser also shows a native tooltip for the title attribute over the whole modal
    get title() { return this.getAttribute("title") || ""; }
    set title(value) { this.setAttribute("title", value); }
    // Default true: only the text "false" turns it off
    get dismissable() { return this.getAttribute("dismissable") !== "false"; }
    set dismissable(value) { this.setAttribute("dismissable", String(Boolean(value))); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-modal: " + message);
    }

    _build() {
      modalCount += 1;
      const titleId = "rs-modal-title-" + modalCount;

      this._body = document.createElement("div");
      this._body.className = "rs-modal__body";
      this._body.append(...this.childNodes);

      this._titleText = document.createElement("h2");
      this._titleText.className = "rs-modal__title";
      this._titleText.id = titleId;

      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "rs-modal__close";
      closeButton.setAttribute("aria-label", "Close");
      closeButton.append(this._makeCross());

      const titlebar = document.createElement("div");
      titlebar.className = "rs-modal__titlebar";
      titlebar.append(this._titleText, closeButton);

      this._dialog = document.createElement("dialog");
      this._dialog.className = "rs-modal__dialog";
      this._dialog.setAttribute("aria-labelledby", titleId);
      this._dialog.append(titlebar, this._body);
      this.append(this._dialog);

      closeButton.addEventListener("click", () => this._close("button"));
      // Esc: stop the instant close so our closing animation can run first
      // (Esc during the closing animation is ignored by _close)
      this._dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        this._close("esc");
      });
      this._dialog.addEventListener("close", () => this._finishClose());
      this._dialog.addEventListener("click", (event) => this._onDialogClick(event));
      this._updateTitle();
    }

    _makeCross() {
      const cross = document.createElementNS(SVG_NAMESPACE, "svg");
      cross.setAttribute("class", "rs-modal__glyph");
      cross.setAttribute("viewBox", "0 0 16 16");
      cross.setAttribute("width", "16");
      cross.setAttribute("height", "16");
      cross.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(SVG_NAMESPACE, "path");
      path.setAttribute("d", "M3 3l10 10M13 3L3 13");
      cross.append(path);
      return cross;
    }

    _updateTitle() {
      if (!this.title) this._warnOnce("title", "the title attribute is required");
      this._titleText.textContent = this.title || "Title missing";
    }

    // showModal() throws when the dialog is already open or not in the document
    _show() {
      if (this._dialog.open || !this.isConnected) return;
      this._opener = document.activeElement;
      this._dialog.showModal();
      this._send("rs-modal-open");
    }

    _close(reason) {
      const dialog = this._dialog;
      if (!dialog.open || dialog.classList.contains("is-closing")) return;
      this._reason = reason;
      // No animation when the user wants none, or when nothing is rendered (animationend would never come)
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced || dialog.getClientRects().length === 0) {
        dialog.close();
        return;
      }
      dialog.classList.add("is-closing");
      dialog.addEventListener("animationend", this._onAnimationEnd);
    }

    // Animated children bubble their animationend too, so only the dialog's own counts
    _handleAnimationEnd(event) {
      if (event.target !== this._dialog) return;
      this._dialog.removeEventListener("animationend", this._onAnimationEnd);
      this._dialog.close();
    }

    // Runs after every close, whatever started it
    _finishClose() {
      this._dialog.classList.remove("is-closing");
      this._dialog.removeEventListener("animationend", this._onAnimationEnd);
      this._writingBack = true;
      this.removeAttribute("open");
      this._writingBack = false;
      if (this._opener && this._opener.isConnected) this._opener.focus();
      this._opener = null;
      const reason = this._reason;
      this._reason = "api";
      this._send("rs-modal-close", { reason });
    }

    // A click on the backdrop lands on the dialog itself, outside its box
    _onDialogClick(event) {
      if (event.target !== this._dialog || !this.dismissable) return;
      const box = this._dialog.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) this._close("backdrop");
    }

    _send(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
    }
  }

  customElements.define("rs-modal", RsModal);
})();
