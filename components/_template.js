// rs-example — Component template (tech doc §5)
// Requires: nothing
// Covers: (list course topics here)

// How it works: copy this file, rename "rs-example" / "RsExample" everywhere,
// fill in the CSS, the DOM build in connectedCallback, and the attribute logic.
// Delete this comment block and write your own header.

(() => {
  if (customElements.get("rs-example")) return;

  const CSS = `
rs-example {
  display: block;
}
`;

  class RsExample extends HTMLElement {
    static observedAttributes = [];

    constructor() {
      super();
      this._built = false;
    }

    connectedCallback() {
      if (!document.getElementById("rs-example-style")) {
        const style = document.createElement("style");
        style.id = "rs-example-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      // Build DOM here
    }

    attributeChangedCallback(name, oldValue, newValue) {
      if (!this._built) return;

      // Update only what changed
    }

    disconnectedCallback() {
      // Remove document/window listeners, clear timers, cancel rAF,
      // close EventSource, terminate workers, revoke object URLs
    }
  }

  customElements.define("rs-example", RsExample);
})();
