// rs-theme-switch — Theme selector that saves the choice (tech doc §7.6.1)
// Requires: nothing
// Covers: localStorage, CSS3+JS

// How it works: "themes" is a comma list (default win98). On load the theme is taken from
// ?theme=name in the URL, else from localStorage "rs:theme", else the first entry.
// The name is written to data-theme on the target element. A <select> or a button group
// (attribute "variant") lets the user pick another one, which is saved and announced
// with the rs-theme-change event on document.

(() => {
  if (customElements.get("rs-theme-switch")) return;

  const STORAGE_KEY = "rs:theme";

  const CSS = `
rs-theme-switch {
  display: inline-flex;
}
rs-theme-switch .rs-theme-switch__select,
rs-theme-switch .rs-theme-switch__button {
  height: var(--rs-control-h);
  margin: var(--rs-frame-outset);
  border: 0;
  border-radius: var(--rs-radius);
  color: var(--rs-fg);
  font: inherit;
}
rs-theme-switch .rs-theme-switch__select {
  padding: 0 var(--rs-space-3);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-theme-switch .rs-theme-switch__group {
  display: inline-flex;
  gap: var(--rs-space-1);
}
rs-theme-switch .rs-theme-switch__button {
  min-width: var(--rs-control-h);
  padding: 0 var(--rs-space-4);
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-theme-switch .rs-theme-switch__button[aria-pressed="true"] {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
  font-weight: var(--rs-heading-weight);
}
rs-theme-switch .rs-theme-switch__select:focus-visible,
rs-theme-switch .rs-theme-switch__button:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
`;

  class RsThemeSwitch extends HTMLElement {
    static observedAttributes = ["themes", "target", "variant"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._theme = "";
      this._onThemeChange = (event) => this._follow(event);
    }

    connectedCallback() {
      if (!document.getElementById("rs-theme-switch-style")) {
        const style = document.createElement("style");
        style.id = "rs-theme-switch-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      // Keeps several switches on one page showing the same theme
      document.addEventListener("rs-theme-change", this._onThemeChange);

      if (this._built) return;
      this._built = true;

      this._chooseStartTheme();
      this._render();
    }

    disconnectedCallback() {
      document.removeEventListener("rs-theme-change", this._onThemeChange);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "target") {
        this._apply();
        return;
      }
      if (name === "themes") this._chooseStartTheme();
      this._render();
    }

    get themes() { return this.getAttribute("themes") || "win98"; }
    set themes(value) { this.setAttribute("themes", value); }
    get target() { return this.getAttribute("target") || "html"; }
    set target(value) { this.setAttribute("target", value); }
    get variant() {
      const value = this.getAttribute("variant");
      if (value === null || value === "select" || value === "buttons") return value || "select";
      this._warnOnce("variant", "variant must be select or buttons, using select");
      return "select";
    }
    set variant(value) { this.setAttribute("variant", value); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-theme-switch: " + message);
    }

    _themeList() {
      const list = this.themes.split(",").map((name) => name.trim()).filter((name) => name !== "");
      if (list.length > 0) return list;
      this._warnOnce("themes", "themes is empty, using win98");
      return ["win98"];
    }

    // Query beats storage; anything not in the list falls through to the next source
    _chooseStartTheme() {
      const list = this._themeList();
      const fromUrl = new URLSearchParams(location.search).get("theme");
      if (fromUrl !== null && !list.includes(fromUrl)) {
        this._warnOnce("url", "?theme=" + fromUrl + " is not in the themes list, ignoring it");
      }
      let saved = null;
      try {
        saved = localStorage.getItem(STORAGE_KEY);
      } catch (error) {
        // Storage can be disabled; the switch still works without saving
      }
      const candidates = [fromUrl, saved].filter((name) => list.includes(name));
      this._theme = candidates.length > 0 ? candidates[0] : list[0];
      this._apply();
    }

    _apply() {
      let element = null;
      try {
        element = document.querySelector(this.target);
      } catch (error) {
        // An invalid selector is handled like a missing element below
      }
      if (!element) {
        this._warnOnce("target", "target \"" + this.target + "\" was not found, using html");
        element = document.documentElement;
      }
      element.setAttribute("data-theme", this._theme);
    }

    _render() {
      const list = this._themeList();
      this.replaceChildren();
      if (this.variant === "buttons") {
        const group = document.createElement("div");
        group.className = "rs-theme-switch__group";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", "Theme");
        list.forEach((name) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "rs-theme-switch__button";
          button.textContent = name;
          button.dataset.themeName = name;
          button.setAttribute("aria-pressed", String(name === this._theme));
          button.addEventListener("click", () => this._choose(name));
          group.append(button);
        });
        this.append(group);
        return;
      }
      const select = document.createElement("select");
      select.className = "rs-theme-switch__select";
      select.setAttribute("aria-label", "Theme");
      list.forEach((name) => {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        select.append(option);
      });
      select.value = this._theme;
      select.addEventListener("change", () => this._choose(select.value));
      this.append(select);
    }

    // Same elements stay, so keyboard focus is not lost
    _showSelection() {
      const select = this.querySelector("select");
      if (select) select.value = this._theme;
      this.querySelectorAll("button").forEach((button) => {
        button.setAttribute("aria-pressed", String(button.dataset.themeName === this._theme));
      });
    }

    // Another switch changed the theme: only show it, no saving and no new event
    _follow(event) {
      const name = event.detail.theme;
      if (name === this._theme) return;
      if (!this._themeList().includes(name)) return;
      this._theme = name;
      this._showSelection();
    }

    _choose(name) {
      if (name === this._theme) return;
      this._theme = name;
      this._apply();
      this._showSelection();
      try {
        localStorage.setItem(STORAGE_KEY, name);
      } catch (error) {
        // Storage can be disabled or full; the choice still applies for this visit
      }
      document.dispatchEvent(new CustomEvent("rs-theme-change", {
        bubbles: true,
        composed: true,
        detail: { theme: name },
      }));
    }
  }

  customElements.define("rs-theme-switch", RsThemeSwitch);
})();
