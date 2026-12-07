// rs-editable — Text that is edited in place, with an edit-mode toggle (tech doc §7.5.4)
// Requires: nothing
// Covers: Editable elements, localStorage

// How it works: the text lives in one <span>. The mode attribute ("view" or "edit") is the single
// source of truth: in edit mode the span gets contenteditable="plaintext-only" (or "true" when the
// browser does not know that value; then paste is cleaned by hand). Enter or Save commits,
// Esc or Cancel restores the old text, leaving the component commits. With "remember" and an "id"
// the committed text is saved in localStorage under rs:editable:<id>.

(() => {
  if (customElements.get("rs-editable")) return;

  const CSS = `
rs-editable {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-2);
}
rs-editable .rs-editable__row {
  display: flex;
  align-items: center;
  gap: var(--rs-space-3);
}
rs-editable .rs-editable__text {
  flex: 1;
  min-width: 0;
  padding: 0 var(--rs-space-1);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
rs-editable[mode="edit"] .rs-editable__text {
  min-height: var(--rs-control-h);
  padding: var(--rs-space-2) var(--rs-space-3);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-editable[mode="edit"][multiline] .rs-editable__text {
  min-height: calc(var(--rs-control-h) * 3);
}
rs-editable .rs-editable__text:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-editable .rs-editable__tag {
  align-self: flex-start;
  padding: 0 var(--rs-space-2);
  background: var(--rs-fg);
  color: var(--rs-surface);
  font-size: var(--rs-text-sm);
}
rs-editable .rs-editable__actions {
  display: flex;
  gap: var(--rs-space-2);
}
rs-editable:not([mode="edit"]) .rs-editable__tag,
rs-editable:not([mode="edit"]) .rs-editable__actions,
rs-editable[mode="edit"] .rs-editable__edit {
  display: none;
}
rs-editable .rs-editable__button {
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
rs-editable .rs-editable__save {
  background: var(--rs-accent);
  color: var(--rs-accent-fg);
}
rs-editable .rs-editable__save:hover {
  text-decoration: underline;
}
rs-editable .rs-editable__button:active {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
  text-decoration: none;
}
rs-editable .rs-editable__button:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
`;

  class RsEditable extends HTMLElement {
    static observedAttributes = ["value", "mode"];

    constructor() {
      super();
      this._built = false;
      this._editing = false;
      this._plain = true;
      this._commitOnLeave = false;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-editable-style")) {
        const style = document.createElement("style");
        style.id = "rs-editable-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      // Load first: a saved value must not reach _showValue before the DOM exists
      this._load();
      this._built = true;

      this._tag = document.createElement("span");
      this._tag.className = "rs-editable__tag";
      this._tag.textContent = "EDITING";

      this._text = document.createElement("span");
      this._text.className = "rs-editable__text";

      this._editButton = this._makeButton("Edit", "rs-editable__edit");
      this._saveButton = this._makeButton("Save", "rs-editable__save");
      this._cancelButton = this._makeButton("Cancel", "rs-editable__cancel");

      const row = document.createElement("div");
      row.className = "rs-editable__row";
      row.append(this._text, this._editButton);
      const actions = document.createElement("div");
      actions.className = "rs-editable__actions";
      actions.append(this._saveButton, this._cancelButton);
      // Keeps the focus in the text, so a click on Save or Cancel is not a blur first
      actions.addEventListener("mousedown", (event) => event.preventDefault());
      this.append(this._tag, row, actions);

      this._editButton.addEventListener("click", () => this.setAttribute("mode", "edit"));
      this._saveButton.addEventListener("click", () => this._finish(true));
      this._cancelButton.addEventListener("click", () => this._finish(false));
      this._text.addEventListener("keydown", (event) => this._onKeydown(event));
      this._text.addEventListener("paste", (event) => this._onPaste(event));
      // The fallback mode would accept dropped HTML; plaintext-only already refuses it
      this._text.addEventListener("drop", (event) => {
        if (!this._plain) event.preventDefault();
      });
      // Blur commits, but moving focus to Save or Cancel stays inside the component
      this.addEventListener("focusout", (event) => {
        if (!this._editing || this.contains(event.relatedTarget)) return;
        // No related target and no window focus means Alt-Tab, not a real blur
        if (!event.relatedTarget && !document.hasFocus()) return;
        this._finish(true);
      });

      this._showValue();
      this._checkMode();
      if (this.mode === "edit") this._enter(false);
    }

    attributeChangedCallback(name, oldValue, newValue) {
      if (!this._built) return;
      if (name === "value" && !this._editing) this._showValue();
      if (name === "mode") {
        this._checkMode();
        if (this.mode === "edit") this._enter(true);
        else this._leave(this._commitOnLeave);
      }
    }

    get value() { return this.getAttribute("value") || ""; }
    set value(text) { this.setAttribute("value", text); }
    get mode() { return this.getAttribute("mode") === "edit" ? "edit" : "view"; }
    set mode(value) { this.setAttribute("mode", value); }
    get multiline() { return this.hasAttribute("multiline"); }
    set multiline(value) { this.toggleAttribute("multiline", Boolean(value)); }
    get remember() { return this.hasAttribute("remember"); }
    set remember(value) { this.toggleAttribute("remember", Boolean(value)); }

    _checkMode() {
      const mode = this.getAttribute("mode");
      if (mode !== null && mode !== "view" && mode !== "edit") {
        this._warnOnce("mode", 'rs-editable: mode must be "view" or "edit", using "view"');
      }
    }

    _makeButton(label, className) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "rs-editable__button " + className;
      button.textContent = label;
      return button;
    }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn(message);
    }

    _emit(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
    }

    _showValue() {
      this._text.textContent = this.value;
    }

    _enter(shouldFocus) {
      if (this._editing) return;
      this._editing = true;
      // Browsers without "plaintext-only" ignore the unknown value, so we ask what stuck
      this._text.setAttribute("contenteditable", "plaintext-only");
      this._plain = this._text.contentEditable === "plaintext-only";
      if (!this._plain) this._text.setAttribute("contenteditable", "true");
      this._text.setAttribute("role", "textbox");
      this._text.setAttribute("aria-label", "Editable text, edit mode");
      this._text.setAttribute("aria-multiline", String(this.multiline));
      if (shouldFocus) this._focusEnd();
      this._emit("rs-edit-start");
    }

    _leave(commit) {
      if (!this._editing) return;
      this._editing = false;
      const hadFocus = this.contains(document.activeElement);
      if (commit) {
        const text = this._readText();
        this.value = text;
        this._save(text);
      }
      this._text.removeAttribute("contenteditable");
      this._text.removeAttribute("role");
      this._text.removeAttribute("aria-label");
      this._text.removeAttribute("aria-multiline");
      this._showValue();
      if (hadFocus) this._editButton.focus();
      if (commit) this._emit("rs-edit-commit", { value: this.value });
      else this._emit("rs-edit-cancel");
    }

    // Goes through the mode attribute so CSS and the property always agree
    _finish(commit) {
      if (!this._editing) return;
      this._commitOnLeave = commit;
      this.setAttribute("mode", "view");
      this._commitOnLeave = false;
    }

    _readText() {
      // innerText turns the <div> and <br> of the fallback mode into line breaks
      const text = this._text.innerText.trim();
      return this.multiline ? text : text.replace(/\s*\n\s*/g, " ");
    }

    _focusEnd() {
      this._text.focus();
      const range = document.createRange();
      range.selectNodeContents(this._text);
      range.collapse(false);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }

    _onKeydown(event) {
      if (!this._editing || event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        this._finish(false);
      } else if (event.key === "Enter" && !this.multiline) {
        event.preventDefault();
        this._finish(true);
      }
    }

    // Only the fallback needs this: "true" would otherwise accept pasted HTML
    _onPaste(event) {
      if (this._plain || !this._editing) return;
      event.preventDefault();
      const selection = window.getSelection();
      if (!selection.rangeCount) return;
      const range = selection.getRangeAt(0);
      const node = document.createTextNode(event.clipboardData.getData("text/plain"));
      range.deleteContents();
      range.insertNode(node);
      range.setStartAfter(node);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    }

    _canRemember() {
      if (!this.remember) return false;
      if (this.id) return true;
      this._warnOnce("id", "rs-editable: remember needs an id, so the text is not saved");
      return false;
    }

    _load() {
      if (!this._canRemember()) return;
      try {
        const saved = localStorage.getItem("rs:editable:" + this.id);
        if (saved !== null) this.value = saved;
      } catch (error) {
        // Storage can be disabled; the text still works without saving
      }
    }

    _save(text) {
      if (!this._canRemember()) return;
      try {
        localStorage.setItem("rs:editable:" + this.id, text);
      } catch (error) {
        // Storage can be disabled or full; the text still works without saving
      }
    }
  }

  customElements.define("rs-editable", RsEditable);
})();
