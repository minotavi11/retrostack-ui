// rs-router — Hash-based routing with the History API (tech doc §7.2.2)
// Requires: nothing (rs-navbar links are caught by the click listener, not by calling it)
// Covers: History API

// How it works: the router's children are <section data-route="/about"> blocks. The
// part of the URL after "#" is the path. A click on a link with data-link (or inside
// rs-navbar) calls history.pushState with "#/about", then the matching section is shown
// and the rest get "hidden". The popstate event handles the back button.
// Only hash URLs are used, because pushState to a real path throws on file://.

(() => {
  if (customElements.get("rs-router")) return;

  const CSS = `
rs-router {
  display: block;
}
rs-router > [hidden] {
  display: none !important;
}
`;

  class RsRouter extends HTMLElement {
    static observedAttributes = ["default"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._onPopState = () => this._show(true);
      this._onClick = (event) => this._handleClick(event);
    }

    connectedCallback() {
      if (!document.getElementById("rs-router-style")) {
        const style = document.createElement("style");
        style.id = "rs-router-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }
      this._built = true;

      // Added on every connect, removed on every disconnect
      window.addEventListener("popstate", this._onPopState);
      document.addEventListener("click", this._onClick);
      this._show(false);
    }

    disconnectedCallback() {
      window.removeEventListener("popstate", this._onPopState);
      document.removeEventListener("click", this._onClick);
    }

    attributeChangedCallback() {
      if (!this._built) return;
      this._show(false);
    }

    get default() {
      const value = this.getAttribute("default");
      if (value === null) return "/";
      if (value.startsWith("/")) return value;
      if (!this._warned.has("default")) {
        this._warned.add("default");
        console.warn("rs-router: default must start with \"/\", using \"/\"");
      }
      return "/";
    }
    set default(value) { this.setAttribute("default", value); }

    // "#/about?id=3" gives path "/about" and params { id: "3" }
    _readLocation() {
      const hash = location.hash.slice(1);
      const parts = hash.split("?");
      // An empty hash or a plain page anchor (#top) is not a route
      let path = parts[0].startsWith("/") ? parts[0] : this.default;
      try {
        path = decodeURIComponent(path);
      } catch (error) {
        // A broken % sequence: match the raw text instead
      }
      const params = Object.fromEntries(new URLSearchParams(parts[1] || ""));
      return { path, params };
    }

    _show(moveFocus) {
      const { path, params } = this._readLocation();
      const sections = Array.from(this.children).filter((child) => child.dataset.route !== undefined);
      const match = sections.find((section) => section.dataset.route === path)
        || sections.find((section) => section.dataset.route === "*");
      sections.forEach((section) => { section.hidden = section !== match; });

      if (match) {
        if (match.dataset.title) document.title = match.dataset.title;
        const heading = match.querySelector("h1, h2, h3, h4, h5, h6");
        // A heading is only focusable by script when it has tabindex="-1"
        if (moveFocus && heading) {
          heading.tabIndex = -1;
          heading.focus();
        }
      }
      window.dispatchEvent(new CustomEvent("rs-route-change", {
        bubbles: true,
        composed: true,
        detail: { path, params },
      }));
    }

    _handleClick(event) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const link = event.target.closest("a");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#/")) return;
      if (!link.hasAttribute("data-link") && !link.closest("rs-navbar")) return;
      // A link with a target (e.g. _blank) is left to the browser
      if (link.hasAttribute("target")) return;

      event.preventDefault();
      // Compare paths, not raw hashes, so "#/" on an empty hash adds no duplicate entry
      const currentUrl = location.hash.slice(1);
      const wanted = href.slice(1);
      if (currentUrl !== wanted && !(currentUrl === "" && wanted === this.default)) history.pushState(null, "", href);
      this._show(true);
    }
  }

  customElements.define("rs-router", RsRouter);
})();
