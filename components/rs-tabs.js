// rs-tabs — Tabs that remember the open tab for the session (tech doc §7.2.5)
// Requires: nothing
// Covers: sessionStorage, sessions

// How it works: each <rs-tab title="..."> child is a panel; the component builds a row of
// <button role="tab"> in front of them. Instead, you can write your own [role=tab] and
// [role=tabpanel] elements in matching order. Only the selected panel is visible.
// With an "id" on rs-tabs, the selected tab id is kept in sessionStorage as rs:tabs:<id>.

(() => {
  if (customElements.get("rs-tabs")) return;

  const CSS = `
rs-tabs {
  display: block;
}
rs-tabs [hidden] {
  display: none !important;
}
rs-tabs .rs-tabs__list {
  position: relative;
  z-index: var(--rs-z-sticky);
  display: flex;
  gap: var(--rs-border-width);
  padding: 0 var(--rs-space-1);
}
rs-tabs .rs-tabs__tab {
  height: calc(var(--rs-control-h) - var(--rs-space-1));
  margin: var(--rs-space-1) 0 0;
  padding: 0 var(--rs-space-4);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  font: inherit;
  box-shadow: var(--rs-frame-tab);
  cursor: pointer;
}
rs-tabs .rs-tabs__tab:hover {
  text-decoration: underline;
}
rs-tabs .rs-tabs__tab[aria-selected="true"] {
  height: var(--rs-control-h);
  margin: 0 0 calc(var(--rs-border-width) * -1);
  padding-bottom: var(--rs-border-width);
  font-weight: 700;
  text-decoration: none;
}
rs-tabs .rs-tabs__tab[aria-selected="true"]::before {
  content: "> ";
  white-space: pre;
}
rs-tabs .rs-tabs__tab:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-tabs .rs-tabs__tab[aria-disabled="true"] {
  color: var(--rs-fg-disabled);
  text-shadow: var(--rs-text-shadow-disabled);
  text-decoration: none;
  cursor: not-allowed;
}
rs-tabs .rs-tabs__panel {
  display: block;
  padding: var(--rs-space-4);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
}
`;

  let counter = 0;

  class RsTabs extends HTMLElement {
    static observedAttributes = ["selected", "label"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._tabs = [];
      this._current = -1;
      this._announce = false;
    }

    connectedCallback() {
      if (!document.getElementById("rs-tabs-style")) {
        const style = document.createElement("style");
        style.id = "rs-tabs-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;
      this._build();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "label") this._list.setAttribute("aria-label", this.label);
      if (name === "selected") this._select(this._startIndex(false), false);
    }

    get label() { return this.getAttribute("label") || ""; }
    set label(value) { this.setAttribute("label", value); }
    // After build this is the open tab's index; before, the raw attribute
    get selected() { return this._built ? this._current : this.getAttribute("selected"); }
    set selected(value) { this.setAttribute("selected", value); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-tabs: " + message);
    }

    _build() {
      counter += 1;
      const base = "rs-tabs-" + counter;
      this._list = document.createElement("div");
      this._list.className = "rs-tabs__list";
      this._list.setAttribute("role", "tablist");
      if (this.label) this._list.setAttribute("aria-label", this.label);

      const rsTabs = Array.from(this.querySelectorAll(":scope > rs-tab"));
      if (rsTabs.length > 0) {
        // Each rs-tab is its own panel; its title becomes the text of a new button
        this._tabs = rsTabs.map((panel) => {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = panel.getAttribute("title") || "Tab";
          panel.removeAttribute("title");
          return { id: panel.id, button, panel };
        });
      } else {
        // Your own [role=tab] and [role=tabpanel] elements, paired by position
        const buttons = Array.from(this.querySelectorAll(":scope [role=tab]"));
        const panels = Array.from(this.querySelectorAll(":scope [role=tabpanel]"));
        this._tabs = buttons.map((button, index) => ({ id: button.id, button, panel: panels[index] }));
        this._tabs = this._tabs.filter((tab) => tab.panel);
      }

      this._tabs.forEach((tab, index) => {
        tab.id = tab.id || "tab-" + index;
        tab.disabled = tab.button.hasAttribute("disabled") || tab.button.getAttribute("aria-disabled") === "true";
        tab.button.removeAttribute("disabled");
        tab.button.classList.add("rs-tabs__tab");
        tab.button.id = base + "-tab-" + index;
        tab.button.setAttribute("role", "tab");
        tab.button.setAttribute("aria-disabled", String(tab.disabled));
        tab.panel.classList.add("rs-tabs__panel");
        // Focusable so keyboard users can reach panel content that has no focusable child
        tab.panel.tabIndex = 0;
        tab.panel.id = tab.panel.id || base + "-panel-" + index;
        tab.button.setAttribute("aria-controls", tab.panel.id);
        tab.panel.setAttribute("role", "tabpanel");
        tab.panel.setAttribute("aria-labelledby", tab.button.id);
        tab.button.addEventListener("click", () => {
          if (!tab.disabled) this._select(index, true);
        });
        // A mouse press would still focus a disabled tab; stopping mousedown keeps focus where it was
        tab.button.addEventListener("mousedown", (event) => {
          if (tab.disabled) event.preventDefault();
        });
        this._list.append(tab.button);
      });
      this._list.addEventListener("keydown", (event) => this._onKeyDown(event));
      this.prepend(this._list);

      this._select(this._startIndex(true), false);
    }

    // The saved tab beats the attribute; a disabled or unknown choice falls back to the first enabled tab
    _startIndex(useStorage) {
      let index = -1;
      const saved = useStorage ? this._load() : null;
      if (saved !== null) index = this._tabs.findIndex((tab) => tab.id === saved);
      const wanted = this.getAttribute("selected");
      if (index === -1 && wanted !== null) {
        index = /^\d+$/.test(wanted) ? Number(wanted) : this._tabs.findIndex((tab) => tab.id === wanted);
        if (!this._tabs[index]) {
          this._warnOnce("selected", "selected \"" + wanted + "\" matches no tab, using the first one");
          index = -1;
        }
      }
      if (index === -1 || this._tabs[index].disabled) index = this._tabs.findIndex((tab) => !tab.disabled);
      return index;
    }

    _select(index, focus) {
      if (index < 0 || index === this._current) return;
      this._current = index;
      this._tabs.forEach((tab, i) => {
        const isOpen = i === index;
        tab.button.setAttribute("aria-selected", String(isOpen));
        // Roving tabindex: only the open tab is in the Tab order, arrows move between tabs
        tab.button.tabIndex = isOpen ? 0 : -1;
        tab.panel.hidden = !isOpen;
      });
      if (focus) this._tabs[index].button.focus();
      this._save(this._tabs[index].id);
      // Not fired for the first selection, only for real changes afterwards
      if (this._announce) {
        this.dispatchEvent(new CustomEvent("rs-tab-change", {
          bubbles: true,
          composed: true,
          detail: { id: this._tabs[index].id, index },
        }));
      }
      this._announce = true;
    }

    _onKeyDown(event) {
      const enabled = this._tabs.map((tab, i) => i).filter((i) => !this._tabs[i].disabled);
      if (enabled.length === 0) return;
      const position = enabled.indexOf(this._current);
      let next = -1;
      if (event.key === "ArrowRight") next = enabled[(position + 1) % enabled.length];
      if (event.key === "ArrowLeft") next = enabled[(position - 1 + enabled.length) % enabled.length];
      if (event.key === "Home") next = enabled[0];
      if (event.key === "End") next = enabled[enabled.length - 1];
      if (next === -1) return;
      event.preventDefault();
      this._select(next, true);
    }

    _load() {
      if (!this.id) return null;
      try {
        return sessionStorage.getItem("rs:tabs:" + this.id);
      } catch (error) {
        return null;
      }
    }

    _save(tabId) {
      if (!this.id) return;
      try {
        sessionStorage.setItem("rs:tabs:" + this.id, tabId);
      } catch (error) {
        // Storage disabled or full: the tabs still work, they just forget
      }
    }
  }

  customElements.define("rs-tabs", RsTabs);
})();
