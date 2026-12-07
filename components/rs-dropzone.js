// rs-dropzone — Area where files are dropped, checked and previewed (tech doc §7.5.2)
// Requires: nothing
// Covers: Drag&Drop

// How it works: the zone listens to dragenter, dragover (with preventDefault, or drop never
// fires), dragleave and drop and reads DataTransfer.files. A hidden <input type="file"> opens
// on click, Enter or Space, so the keyboard works too. Every file is checked against "accept"
// and "max-size". Good files get a preview: images via URL.createObjectURL (revoked when the
// file is removed or replaced), text files show their first 200 characters via FileReader.
// Nothing is ever uploaded: the files stay in the browser.

(() => {
  if (customElements.get("rs-dropzone")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const DEFAULT_MAX_SIZE = 2000000;
  const PREVIEW_CHARACTERS = 200;

  // 16x16 pixel-block shapes, drawn with currentColor (the error octagon has a "!" hole)
  const UPLOAD_PATH = "M8 1L2 7h4v5h4V7h4zM2 13h12v2H2z";
  const ERROR_PATH = "M5 1h6l4 4v6l-4 4H5l-4-4V5zM7 4v5h2V4zM7 10v2h2v-2z";
  const FILE_PATH = "M3 1h7l3 3v11H3z";
  let instanceCount = 0;

  const CSS = `
rs-dropzone {
  display: block;
}
rs-dropzone .rs-dropzone__zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--rs-space-2);
  min-height: calc(var(--rs-control-h) * 4);
  padding: var(--rs-space-4);
  margin: var(--rs-frame-outset);
  text-align: center;
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-inset);
  outline: var(--rs-border-width) dashed var(--rs-fg-muted);
  outline-offset: calc(-3 * var(--rs-border-width));
  cursor: pointer;
}
rs-dropzone .rs-dropzone__zone:focus-visible,
rs-dropzone .rs-dropzone__remove:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-dropzone .rs-dropzone__zone--over {
  box-shadow: inset 0 0 0 var(--rs-border-width) var(--rs-fg), var(--rs-frame-pressed);
  outline: none;
}
rs-dropzone .rs-dropzone__zone--error {
  box-shadow: inset 0 0 0 var(--rs-border-width) var(--rs-danger), var(--rs-frame-inset);
  outline: none;
}
rs-dropzone .rs-dropzone__icon {
  width: calc(var(--rs-control-h) + var(--rs-space-2));
  height: calc(var(--rs-control-h) + var(--rs-space-2));
  fill: currentColor;
  fill-rule: evenodd;
  shape-rendering: crispEdges;
}
rs-dropzone .rs-dropzone__hint,
rs-dropzone .rs-dropzone__details,
rs-dropzone .rs-dropzone__message {
  color: var(--rs-fg-muted);
  font-size: var(--rs-text-sm);
}
rs-dropzone .rs-dropzone__message--error {
  color: var(--rs-danger);
}
rs-dropzone .rs-dropzone__message,
rs-dropzone .rs-dropzone__list {
  margin: var(--rs-space-2) 0 0;
}
rs-dropzone .rs-dropzone__list {
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-2);
  padding: 0;
  list-style: none;
}
rs-dropzone .rs-dropzone__file {
  display: flex;
  align-items: center;
  gap: var(--rs-space-3);
  padding: var(--rs-space-2);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-flat);
}
rs-dropzone .rs-dropzone__preview {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  width: calc(3 * var(--rs-control-h));
  height: calc(3 * var(--rs-control-h));
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-raised);
}
rs-dropzone .rs-dropzone__preview img,
rs-dropzone .rs-dropzone__snippet {
  width: 100%;
  height: 100%;
  margin: 0;
  object-fit: cover;
  font: var(--rs-text-sm) / 1.2 var(--rs-font-mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
rs-dropzone .rs-dropzone__meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-1);
  overflow-wrap: anywhere;
}
rs-dropzone .rs-dropzone__remove {
  height: var(--rs-control-h);
  padding: 0 var(--rs-space-4);
  margin: var(--rs-frame-outset);
  border: 0;
  background: var(--rs-surface);
  color: var(--rs-fg);
  font: inherit;
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
@keyframes rs-dropzone-bob {
  from { transform: translateY(0); }
  to { transform: translateY(calc(-1 * var(--rs-space-1))); }
}
@media (prefers-reduced-motion: no-preference) {
  rs-dropzone .rs-dropzone__zone--over .rs-dropzone__icon {
    animation: rs-dropzone-bob var(--rs-duration-slow) var(--rs-ease) infinite alternate;
  }
}
`;

  const formatSize = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    return bytes < 1024 * 1024 ? (bytes / 1024).toFixed(1) + " KB" : (bytes / 1048576).toFixed(1) + " MB";
  };

  const makeIcon = (path, className) => {
    const svg = document.createElementNS(SVG_NAMESPACE, "svg");
    const shape = document.createElementNS(SVG_NAMESPACE, "path");
    shape.setAttribute("d", path);
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("class", className);
    svg.setAttribute("aria-hidden", "true");
    svg.append(shape);
    return svg;
  };

  class RsDropzone extends HTMLElement {
    static observedAttributes = ["accept", "max-size", "multiple"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._files = [];
      this._urls = [];
      this._readers = [];
    }

    connectedCallback() {
      if (!document.getElementById("rs-dropzone-style")) {
        const style = document.createElement("style");
        style.id = "rs-dropzone-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) {
        // Moved in the DOM: disconnect revoked the preview URLs, so draw the list again
        this._renderList();
        return;
      }
      this._built = true;
      instanceCount += 1;

      this._input = document.createElement("input");
      this._input.type = "file";
      this._input.hidden = true;

      this._zone = document.createElement("div");
      this._zone.className = "rs-dropzone__zone";
      this._zone.tabIndex = 0;
      this._zone.setAttribute("role", "button");
      this._title = document.createElement("b");
      this._title.id = "rs-dropzone-title-" + instanceCount;
      this._hint = document.createElement("span");
      this._hint.id = "rs-dropzone-hint-" + instanceCount;
      this._hint.className = "rs-dropzone__hint";
      // Name = the title, description = the hint, so the hint is not read twice
      this._zone.setAttribute("aria-labelledby", this._title.id);
      this._zone.setAttribute("aria-describedby", this._hint.id);
      this._icon = makeIcon(UPLOAD_PATH, "rs-dropzone__icon");
      this._zone.append(this._icon, this._title, this._hint);
      // role="status" is a live region: screen readers announce each result
      this._message = document.createElement("p");
      this._message.className = "rs-dropzone__message";
      this._message.setAttribute("role", "status");
      this._list = document.createElement("ul");
      this._list.className = "rs-dropzone__list";
      this.append(this._input, this._zone, this._message, this._list);

      this._zone.addEventListener("click", () => this._input.click());
      this._zone.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          this._input.click();
        }
      });
      ["dragenter", "dragover"].forEach((type) => {
        this._zone.addEventListener(type, (event) => this._onDragOver(event));
      });
      this._zone.addEventListener("dragleave", (event) => {
        // Moving onto a child element also fires dragleave; only a real exit counts
        if (!this._zone.contains(event.relatedTarget)) this._zone.classList.remove("rs-dropzone__zone--over");
      });
      this._zone.addEventListener("drop", (event) => {
        event.preventDefault();
        this._zone.classList.remove("rs-dropzone__zone--over");
        this._handleFiles(Array.from(event.dataTransfer.files));
      });
      this._input.addEventListener("change", () => {
        this._handleFiles(Array.from(this._input.files));
        // Reset, so choosing the same file again still fires "change"
        this._input.value = "";
      });

      this._updateTexts();
    }

    attributeChangedCallback() {
      if (this._built) this._updateTexts();
    }

    disconnectedCallback() {
      // Preview URLs keep the file in memory until revoked; the files themselves stay
      this._stopPreviews();
    }

    get accept() { return this.getAttribute("accept") || ""; }
    set accept(value) { this.setAttribute("accept", value); }
    get maxSize() {
      const value = this.getAttribute("max-size");
      if (value === null) return DEFAULT_MAX_SIZE;
      if (Number(value) > 0) return Number(value);
      this._warnOnce("max-size", "rs-dropzone: max-size must be a number above 0, using " + DEFAULT_MAX_SIZE);
      return DEFAULT_MAX_SIZE;
    }
    set maxSize(value) { this.setAttribute("max-size", String(value)); }
    get multiple() { return this.hasAttribute("multiple"); }
    set multiple(value) { this.toggleAttribute("multiple", Boolean(value)); }
    get files() { return this._files.slice(); }

    // Removes all files and revokes their preview URLs
    clear() {
      this._stopPreviews();
      this._files = [];
      if (!this._built) return;
      this._list.replaceChildren();
      this._showMessage("", false);
    }

    _stopPreviews() {
      this._urls.forEach((url) => URL.revokeObjectURL(url));
      this._urls = [];
      this._readers.forEach((reader) => reader.abort());
      this._readers = [];
    }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn(message);
    }

    _updateTexts() {
      this._input.multiple = this.multiple;
      this._input.accept = this.accept;
      this._title.textContent = this.multiple ? "Drop files here" : "Drop a file here";
      this._hint.textContent = "or click to choose. " + (this.accept ? "Allowed: " + this.accept + ". " : "") + "Up to " + formatSize(this.maxSize) + ".";
    }

    _onDragOver(event) {
      // Dragging selected text or a link over the zone is not a file drop
      if (!Array.from(event.dataTransfer.types).includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      this._zone.classList.add("rs-dropzone__zone--over");
    }

    _showMessage(text, isError) {
      this._message.textContent = text;
      this._message.classList.toggle("rs-dropzone__message--error", isError);
      this._zone.classList.toggle("rs-dropzone__zone--error", isError);
      this._icon.firstChild.setAttribute("d", isError ? ERROR_PATH : UPLOAD_PATH);
    }

    // accept is a comma list of MIME types ("image/png"), wildcards ("image/*") or extensions (".txt")
    _isAccepted(file) {
      if (!this.accept) return true;
      const name = file.name.toLowerCase();
      return this.accept.split(",").some((entry) => {
        const rule = entry.trim().toLowerCase();
        if (!rule) return false;
        if (rule.startsWith(".")) return name.endsWith(rule);
        if (rule.endsWith("/*")) return file.type.startsWith(rule.slice(0, -1));
        return file.type === rule;
      });
    }

    _handleFiles(dropped) {
      if (dropped.length === 0) return;
      const reasons = [];
      const accepted = [];
      dropped.forEach((file) => {
        if (!this.multiple && accepted.length === 1) {
          reasons.push(file.name + ": only one file is allowed");
        } else if (!this._isAccepted(file)) {
          reasons.push(file.name + ": this file type is not allowed");
        } else if (file.size > this.maxSize) {
          reasons.push(file.name + ": larger than " + formatSize(this.maxSize));
        } else {
          accepted.push(file);
        }
      });

      if (accepted.length > 0) this._setFiles(accepted);
      if (reasons.length > 0) {
        this._showMessage("Error: " + reasons.join(". "), true);
        this.dispatchEvent(new CustomEvent("rs-files-rejected", { bubbles: true, composed: true, detail: { reasons } }));
      } else {
        this._showMessage(accepted.length + (accepted.length === 1 ? " file added" : " files added"), false);
      }
      if (accepted.length > 0) {
        this.dispatchEvent(new CustomEvent("rs-files", { bubbles: true, composed: true, detail: { files: accepted.slice() } }));
      }
    }

    _setFiles(files) {
      this._files = files;
      this._renderList();
    }

    _renderList() {
      this._stopPreviews();
      this._list.replaceChildren(...this._files.map((file) => this._makeItem(file)));
    }

    _makeItem(file) {
      const item = document.createElement("li");
      item.className = "rs-dropzone__file";

      const preview = document.createElement("div");
      preview.className = "rs-dropzone__preview";
      if (file.type.startsWith("image/")) {
        const url = URL.createObjectURL(file);
        this._urls.push(url);
        const image = document.createElement("img");
        image.alt = "Preview of " + file.name;
        image.src = url;
        preview.append(image);
      } else if (file.type.startsWith("text/") || file.name.toLowerCase().endsWith(".txt")) {
        const snippet = document.createElement("pre");
        snippet.className = "rs-dropzone__snippet";
        preview.append(snippet);
        this._readSnippet(file, snippet);
      } else {
        preview.append(makeIcon(FILE_PATH, "rs-dropzone__icon"));
      }

      const meta = document.createElement("div");
      meta.className = "rs-dropzone__meta";
      const name = document.createElement("b");
      name.textContent = file.name;
      const details = document.createElement("span");
      details.className = "rs-dropzone__details";
      details.textContent = (file.type || "unknown type") + ", " + formatSize(file.size);
      meta.append(name, details);

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "rs-dropzone__remove";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove " + file.name);
      remove.addEventListener("click", () => {
        this._setFiles(this._files.filter((other) => other !== file));
        this._showMessage("", false);
        this._zone.focus();
      });

      item.append(preview, meta, remove);
      return item;
    }

    // Reads only the start of the file, so a big text file is not loaded completely
    _readSnippet(file, target) {
      const reader = new FileReader();
      this._readers.push(reader);
      reader.addEventListener("load", () => {
        target.textContent = String(reader.result).slice(0, PREVIEW_CHARACTERS);
      });
      reader.readAsText(file.slice(0, PREVIEW_CHARACTERS * 4));
    }
  }

  customElements.define("rs-dropzone", RsDropzone);
})();
