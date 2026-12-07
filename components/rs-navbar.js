// rs-navbar — Top navigation menu with drop-down and mobile collapse (tech doc §7.2.3)
// Requires: nothing (optionally hears rs-route-change from rs-router)
// Covers: History API, semantic HTML

// How it works: the items (JSON in "items", or child <a> links) become a <nav> with a <ul>
// of links. An item with "children" becomes a button that opens a drop-down list.
// rs-router fires rs-route-change; the link whose href matches the path gets
// aria-current="page", which CSS draws as a pressed frame with a ">" in front.
// Below 480px the list hides behind a menu button.

(() => {
  if (customElements.get("rs-navbar")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  const CSS = `
rs-navbar {
  display: block;
  position: relative;
  padding: var(--rs-space-1);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
}
rs-navbar [hidden] {
  display: none !important;
}
rs-navbar .rs-navbar__toggle {
  display: none;
  align-items: center;
  justify-content: center;
  width: var(--rs-control-h);
  height: var(--rs-control-h);
  padding: 0;
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: inherit;
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-navbar .rs-navbar__toggle[aria-expanded="true"] {
  box-shadow: var(--rs-frame-pressed);
}
rs-navbar .rs-navbar__list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--rs-space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}
rs-navbar .rs-navbar__item {
  position: relative;
}
rs-navbar .rs-navbar__link {
  display: flex;
  align-items: center;
  gap: var(--rs-space-1);
  width: 100%;
  height: calc(var(--rs-control-h) - var(--rs-space-2));
  padding: 0 var(--rs-space-3);
  border: 0;
  border-radius: var(--rs-radius);
  background: transparent;
  color: inherit;
  font: inherit;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
}
rs-navbar .rs-navbar__link:hover {
  text-decoration: underline;
}
rs-navbar .rs-navbar__link[aria-current="page"],
rs-navbar .rs-navbar__link.is-current,
rs-navbar .rs-navbar__link[aria-expanded="true"] {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
}
rs-navbar .rs-navbar__link[aria-current="page"]::before,
rs-navbar .rs-navbar__link.is-current::before {
  content: ">";
}
rs-navbar .rs-navbar__toggle:focus-visible,
rs-navbar .rs-navbar__link:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-navbar .rs-navbar__menu {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: var(--rs-z-menu);
  min-width: calc(var(--rs-control-h) * 6);
  margin: 0 var(--rs-border-width) var(--rs-border-width) 0;
  padding: var(--rs-space-1);
  list-style: none;
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-raised), var(--rs-shadow-float);
}
rs-navbar .rs-navbar__menu .rs-navbar__link:hover,
rs-navbar .rs-navbar__menu .rs-navbar__link:focus-visible {
  background: var(--rs-select-bg);
  color: var(--rs-select-fg);
  text-decoration: none;
}
rs-navbar .rs-navbar__menu .rs-navbar__link:hover::after,
rs-navbar .rs-navbar__menu .rs-navbar__link:focus-visible::after {
  content: ">";
  margin-left: auto;
}
@media (max-width: 480px) {
  rs-navbar .rs-navbar__toggle {
    display: flex;
  }
  rs-navbar .rs-navbar__list {
    display: none;
    flex-direction: column;
    margin-top: var(--rs-space-1);
  }
  rs-navbar.is-open .rs-navbar__list {
    display: flex;
  }
  rs-navbar .rs-navbar__menu {
    position: static;
    margin: var(--rs-space-1) 0 0;
    box-shadow: var(--rs-frame-flat);
  }
}
`;

  let navbarCount = 0;

  class RsNavbar extends HTMLElement {
    static observedAttributes = ["items", "label"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._anchorItems = [];
      this._menuCount = 0;
      navbarCount += 1;
      this._uid = "rs-navbar-" + navbarCount;
      this._openButton = null;
      this._onRouteChange = (event) => this._markCurrent(event.detail.path);
      this._onDocumentClick = (event) => {
        if (this._openButton && !this.contains(event.target)) this._closeMenu(false);
      };
    }

    connectedCallback() {
      if (!document.getElementById("rs-navbar-style")) {
        const style = document.createElement("style");
        style.id = "rs-navbar-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        // Plain <a> children are the fallback when there is no "items" attribute
        this._anchorItems = Array.from(this.querySelectorAll(":scope > a")).map((link) => ({
          label: link.textContent.trim(),
          href: link.getAttribute("href"),
        }));
        this.replaceChildren();
        this._buildNav();
      }

      // Added on every connect, removed on every disconnect
      window.addEventListener("rs-route-change", this._onRouteChange);
      document.addEventListener("click", this._onDocumentClick);
    }

    disconnectedCallback() {
      window.removeEventListener("rs-route-change", this._onRouteChange);
      document.removeEventListener("click", this._onDocumentClick);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "label") this._nav.setAttribute("aria-label", this.label);
      if (name === "items") this._renderItems();
    }

    get items() { return this.getAttribute("items") || ""; }
    set items(value) { this.setAttribute("items", typeof value === "string" ? value : JSON.stringify(value)); }
    get label() { return this.getAttribute("label") || "Main"; }
    set label(value) { this.setAttribute("label", value); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-navbar: " + message);
    }

    _buildNav() {
      this._nav = document.createElement("nav");
      this._nav.setAttribute("aria-label", this.label);

      // Hamburger drawn like the rs-icon "menu" glyph, so no other component is needed
      this._toggle = document.createElement("button");
      this._toggle.type = "button";
      this._toggle.className = "rs-navbar__toggle";
      this._toggle.setAttribute("aria-label", "Menu");
      this._toggle.setAttribute("aria-expanded", "false");
      const icon = document.createElementNS(SVG_NAMESPACE, "svg");
      icon.setAttribute("viewBox", "0 0 16 16");
      icon.setAttribute("width", "16");
      icon.setAttribute("height", "16");
      icon.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(SVG_NAMESPACE, "path");
      path.setAttribute("d", "M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z");
      path.setAttribute("fill", "currentColor");
      icon.append(path);
      this._toggle.append(icon);

      this._list = document.createElement("ul");
      this._list.className = "rs-navbar__list";
      this._nav.append(this._toggle, this._list);
      this.append(this._nav);

      this._nav.addEventListener("click", (event) => this._onClick(event));
      this._nav.addEventListener("keydown", (event) => this._onKeyDown(event));
      this._nav.addEventListener("focusout", (event) => {
        // A null relatedTarget happens on mouse clicks in some browsers; the document click handles that
        if (this._openButton && event.relatedTarget && !this.contains(event.relatedTarget)) this._closeMenu(false);
      });
      this._renderItems();
    }

    _readItems() {
      const text = this.getAttribute("items");
      if (text === null) return this._anchorItems;
      try {
        const items = JSON.parse(text);
        if (Array.isArray(items)) return items;
      } catch (error) {
        // Falls through to the warning below
      }
      this._warnOnce("items", "items must be a JSON array like [{\"label\":\"Home\",\"href\":\"#/\"}]");
      return [];
    }

    _renderItems() {
      this._closeMenu(false);
      this._menuCount = 0;
      this._list.replaceChildren();
      this._readItems().forEach((item) => {
        if (!item || typeof item.label !== "string") {
          this._warnOnce("item", "every item needs a label");
          return;
        }
        const entry = document.createElement("li");
        entry.className = "rs-navbar__item";
        if (Array.isArray(item.children) && item.children.length > 0) entry.append(...this._makeDropdown(item));
        else entry.append(this._makeLink(item));
        this._list.append(entry);
      });
      this._markCurrent(this._currentPath());
    }

    _makeLink(item) {
      const link = document.createElement("a");
      link.className = "rs-navbar__link";
      link.setAttribute("href", item.href || "#");
      link.textContent = item.label;
      return link;
    }

    // Returns the button and its hidden menu list
    _makeDropdown(item) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "rs-navbar__link";
      button.setAttribute("aria-expanded", "false");
      button.textContent = item.label;

      const menu = document.createElement("ul");
      menu.className = "rs-navbar__menu";
      menu.id = this._uid + "-menu-" + this._menuCount;
      this._menuCount += 1;
      button.setAttribute("aria-controls", menu.id);
      menu.hidden = true;
      item.children.forEach((child) => {
        if (!child || typeof child !== "object" || typeof child.label !== "string") {
          this._warnOnce("child", "every child needs a label");
          return;
        }
        const entry = document.createElement("li");
        entry.append(this._makeLink(child));
        menu.append(entry);
      });
      return [button, menu];
    }

    // Before the first rs-route-change, read the route from the address bar
    _currentPath() {
      if (this._path) return this._path;
      return location.hash.startsWith("#/") ? location.hash.slice(1).split("?")[0] : "/";
    }

    _markCurrent(path) {
      this._path = path;
      this._list.querySelectorAll("a").forEach((link) => {
        const href = link.getAttribute("href");
        let target = href.startsWith("#/") ? href.slice(1).split("?")[0] : null;
        try {
          if (target !== null) target = decodeURIComponent(target);
        } catch (error) {
          // A broken % sequence: compare the raw text instead
        }
        if (target === path) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
      // aria-current is for links, so a dropdown button gets a class with the same look
      this._list.querySelectorAll("button.rs-navbar__link").forEach((button) => {
        button.classList.toggle("is-current", button.nextElementSibling.querySelector("[aria-current]") !== null);
      });
    }

    _onClick(event) {
      if (event.target.closest(".rs-navbar__toggle")) {
        const open = !this.classList.contains("is-open");
        this.classList.toggle("is-open", open);
        this._toggle.setAttribute("aria-expanded", String(open));
        return;
      }
      const button = event.target.closest("button.rs-navbar__link");
      if (button) {
        const wasOpen = button === this._openButton;
        this._closeMenu(false);
        if (!wasOpen) this._openMenu(button);
        return;
      }
      const link = event.target.closest("a");
      if (!link) return;
      // The router (if present) handles the navigation itself; we only report it
      this._closeMenu(false);
      this.classList.remove("is-open");
      this._toggle.setAttribute("aria-expanded", "false");
      this.dispatchEvent(new CustomEvent("rs-navigate", {
        bubbles: true,
        composed: true,
        detail: { href: link.getAttribute("href") },
      }));
    }

    _openMenu(button) {
      button.nextElementSibling.hidden = false;
      button.setAttribute("aria-expanded", "true");
      this._openButton = button;
    }

    _closeMenu(returnFocus) {
      const button = this._openButton;
      if (!button) return;
      button.nextElementSibling.hidden = true;
      button.setAttribute("aria-expanded", "false");
      this._openButton = null;
      if (returnFocus) button.focus();
    }

    _onKeyDown(event) {
      if (event.key === "Escape") {
        if (this._openButton) this._closeMenu(true);
        return;
      }
      const onButton = event.target.matches("button.rs-navbar__link");
      const menu = event.target.closest(".rs-navbar__menu");
      if (onButton && event.key === "ArrowDown") {
        event.preventDefault();
        if (this._openButton !== event.target) this._openMenu(event.target);
        event.target.nextElementSibling.querySelector("a").focus();
      }
      if (!menu) return;
      const links = Array.from(menu.querySelectorAll("a"));
      const index = links.indexOf(event.target);
      let next = -1;
      if (event.key === "ArrowDown") next = (index + 1) % links.length;
      if (event.key === "ArrowUp") next = (index - 1 + links.length) % links.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = links.length - 1;
      if (next === -1) return;
      event.preventDefault();
      links[next].focus();
    }
  }

  customElements.define("rs-navbar", RsNavbar);
})();
