// rs-table — Sortable table filled from a JSON file (tech doc §7.4.5)
// Requires: nothing
// Covers: fetch + JSON

// How it works: fetch(src) loads a JSON array of objects. If the fetch fails (always on file://),
// the table reads <script type="application/json" data-for="the-id"> instead. Rows are drawn with
// createElement. A click on a header button sorts by that column and flips the direction.

(() => {
  if (customElements.get("rs-table")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  // State icons from the icon sheet: a stepped octagon with a clock hand, an x, or an i inside
  const OCTAGON = "M5 2h6l3 3v6l-3 3H5l-3-3V5z";
  const STATE_ICONS = { loading: "M8 4v4h3", error: "M5.5 5.5l5 5M10.5 5.5l-5 5", empty: "M8 4v2M8 7v5" };

  const CSS = `
rs-table {
  display: block;
  overflow: auto;
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-table .rs-table__table {
  width: 100%;
  border-collapse: collapse;
  font: var(--rs-text-md) / var(--rs-leading) var(--rs-font-mono);
  color: var(--rs-fg);
}
rs-table .rs-table__caption {
  padding: var(--rs-space-2) var(--rs-space-3);
  text-align: left;
  font: var(--rs-heading-weight) var(--rs-text-md) var(--rs-font);
}
rs-table .rs-table__th {
  padding: 0;
  text-align: left;
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-raised);
}
rs-table .rs-table__sort {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--rs-space-2);
  width: 100%;
  height: var(--rs-control-h);
  padding: 0 var(--rs-space-3);
  border: 0;
  border-radius: var(--rs-radius);
  background: none;
  color: inherit;
  font: inherit;
  font-weight: var(--rs-heading-weight);
  cursor: pointer;
}
rs-table .rs-table__sort:hover {
  text-decoration: underline;
}
rs-table .rs-table__sort:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-table .rs-table__th[aria-sort] .rs-table__sort {
  box-shadow: var(--rs-frame-pressed);
}
rs-table .rs-table__plain {
  display: block;
  padding: 0 var(--rs-space-3);
  line-height: var(--rs-control-h);
  font-weight: var(--rs-heading-weight);
}
rs-table .rs-table__cell {
  padding: var(--rs-space-1) var(--rs-space-3);
  box-shadow: inset 0 -1px 0 var(--rs-line);
}
rs-table .rs-table__cell--number {
  text-align: right;
}
rs-table .rs-table__row:hover {
  background: var(--rs-surface-hover);
}
rs-table .rs-table__row:hover .rs-table__cell:first-child::before {
  content: "> ";
}
rs-table .rs-table__row:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-table .rs-table__row[aria-current="true"] {
  background: var(--rs-select-bg);
  color: var(--rs-select-fg);
}
rs-table .rs-table__row[aria-current="true"] .rs-table__cell:first-child::before {
  content: "* ";
}
rs-table .rs-table__message {
  padding: var(--rs-space-5) var(--rs-space-3);
  text-align: center;
  font-family: var(--rs-font);
  color: var(--rs-fg-muted);
}
rs-table .rs-table__message--error {
  color: var(--rs-danger);
}
rs-table .rs-table__message svg {
  width: var(--rs-space-4);
  height: var(--rs-space-4);
  margin-right: var(--rs-space-1);
  vertical-align: middle;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  shape-rendering: crispEdges;
}
`;

  class RsTable extends HTMLElement {
    static observedAttributes = ["src", "columns", "sortable", "caption"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._rows = [];
      this._state = "loading";
      this._message = "";
      this._sortKey = "";
      this._sortDirection = "ascending";
      this._selectedRow = null;
      this._request = 0;
      this._controller = null;
      this._needsLoad = true;
    }

    connectedCallback() {
      if (!document.getElementById("rs-table-style")) {
        const style = document.createElement("style");
        style.id = "rs-table-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        this._table = document.createElement("table");
        this._table.className = "rs-table__table";
        this._caption = document.createElement("caption");
        this._caption.className = "rs-table__caption";
        this._head = document.createElement("thead");
        this._body = document.createElement("tbody");
        this._table.append(this._caption, this._head, this._body);
        this.append(this._table);
        this._table.addEventListener("click", (event) => this._onClick(event));
        this._table.addEventListener("keydown", (event) => this._onKeydown(event));
      }
      // Also true after a disconnect cancelled a load, so moving the element reloads
      if (this._needsLoad) this._load();
      this._render();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "src") this._load();
      this._render();
    }

    disconnectedCallback() {
      // A late answer must not touch a removed table
      this._request += 1;
      if (this._controller) this._controller.abort();
    }

    get src() { return this.getAttribute("src") || ""; }
    set src(value) { this.setAttribute("src", value); }
    get columns() { return this.getAttribute("columns") || ""; }
    set columns(value) { this.setAttribute("columns", value); }
    get caption() { return this.getAttribute("caption") || ""; }
    set caption(value) { this.setAttribute("caption", value); }
    // Default true; only sortable="false" turns it off
    get sortable() { return this.getAttribute("sortable") !== "false"; }
    set sortable(value) { this.setAttribute("sortable", value ? "true" : "false"); }

    _warnOnce(message) {
      if (this._warned.has(message)) return;
      this._warned.add(message);
      console.warn("rs-table: " + message);
    }

    async _load() {
      this._request += 1;
      const request = this._request;
      if (this._controller) this._controller.abort();
      this._controller = new AbortController();
      this._state = "loading";
      this._needsLoad = true;
      this._render();

      let rows = null;
      let failure = "";
      try {
        if (!this.src) throw new Error("no src attribute");
        const response = await fetch(this.src, { signal: this._controller.signal });
        if (!response.ok) throw new Error("HTTP " + response.status);
        rows = await response.json();
      } catch (error) {
        if (request !== this._request) return;
        failure = error.message;
        // fetch of a local file is blocked on file://, so try the inline copy
        rows = this._readInlineJson();
        if (rows) this._warnOnce("fetch failed (" + failure + "), using the inline JSON copy");
      }
      if (request !== this._request) return;

      this._needsLoad = false;
      if (!Array.isArray(rows)) {
        this._fail(failure ? "could not read " + (this.src || "data") + " (" + failure + ")" : "JSON must be an array of objects");
        return;
      }
      // Rows must be objects; null, numbers and texts are skipped
      this._rows = rows.filter((row) => row !== null && typeof row === "object");
      if (this._rows.length < rows.length) this._warnOnce("skipped rows that are not objects");
      this._state = "ready";
      this._sortKey = "";
      this._selectedRow = null;
      this._render();
      this._fire("rs-table-load", { rows });
    }

    _readInlineJson() {
      if (!this.id) return null;
      // CSS.escape keeps an id with quotes or brackets from breaking the selector
      const script = document.querySelector(`script[type="application/json"][data-for="${window.CSS.escape(this.id)}"]`);
      if (!script) return null;
      try {
        return JSON.parse(script.textContent);
      } catch (error) {
        return null;
      }
    }

    _fail(message) {
      this._state = "error";
      this._message = message;
      this._render();
      this._fire("rs-table-error", { message });
    }

    _fire(name, detail) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail }));
    }

    _columns() {
      const wanted = this.columns.split(",").map((name) => name.trim()).filter(Boolean);
      if (wanted.length) return wanted;
      const first = this._rows[0];
      return first && typeof first === "object" ? Object.keys(first) : [];
    }

    _sortedRows() {
      const rows = this._rows.slice();
      if (!this._sortKey) return rows;
      const key = this._sortKey;
      const direction = this._sortDirection === "ascending" ? 1 : -1;
      rows.sort((a, b) => {
        const left = a[key];
        const right = b[key];
        // Numbers sort before texts, so a mixed column still has one fixed order
        const leftIsNumber = typeof left === "number";
        if (leftIsNumber !== (typeof right === "number")) return (leftIsNumber ? -1 : 1) * direction;
        if (leftIsNumber) return (left - right) * direction;
        return String(left ?? "").localeCompare(String(right ?? ""), undefined, { numeric: true }) * direction;
      });
      return rows;
    }

    _render() {
      if (!this.caption) this._warnOnce("the caption attribute is required");
      this._caption.textContent = this.caption || "Caption missing";
      const columns = this._columns();

      this._head.replaceChildren();
      const headRow = document.createElement("tr");
      columns.forEach((key) => {
        const th = document.createElement("th");
        th.className = "rs-table__th";
        th.scope = "col";
        if (this.sortable && this._state === "ready") {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "rs-table__sort";
          button.dataset.key = key;
          const arrow = document.createElement("span");
          arrow.setAttribute("aria-hidden", "true");
          if (key === this._sortKey) {
            th.setAttribute("aria-sort", this._sortDirection);
            arrow.textContent = this._sortDirection === "ascending" ? "▲" : "▼";
          }
          button.append(key, arrow);
          th.append(button);
        } else {
          th.textContent = key;
          th.classList.add("rs-table__plain");
        }
        headRow.append(th);
      });
      this._head.append(headRow);

      this._body.replaceChildren();
      if (this._state !== "ready" || this._rows.length === 0) {
        this._body.append(this._messageRow(columns.length));
        return;
      }
      this._sortedRows().forEach((row) => {
        const tr = document.createElement("tr");
        tr.className = "rs-table__row";
        tr.tabIndex = 0;
        if (row === this._selectedRow) tr.setAttribute("aria-current", "true");
        tr._row = row;
        columns.forEach((key) => {
          const td = document.createElement("td");
          td.className = "rs-table__cell";
          if (typeof row[key] === "number") td.classList.add("rs-table__cell--number");
          td.textContent = row[key] ?? "";
          tr.append(td);
        });
        this._body.append(tr);
      });
    }

    _stateIcon(inner) {
      const svg = document.createElementNS(SVG_NAMESPACE, "svg");
      svg.setAttribute("viewBox", "0 0 16 16");
      svg.setAttribute("aria-hidden", "true");
      [OCTAGON, inner].forEach((d) => {
        const path = document.createElementNS(SVG_NAMESPACE, "path");
        path.setAttribute("d", d);
        svg.append(path);
      });
      return svg;
    }

    _messageRow(columnCount) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = Math.max(columnCount, 1);
      const text = document.createElement("div");
      text.className = "rs-table__message";
      text.setAttribute("role", "status");
      if (this._state === "loading") {
        text.textContent = "Loading…";
      } else if (this._state === "error") {
        text.classList.add("rs-table__message--error");
        text.textContent = "Error: " + this._message;
      } else {
        text.textContent = "No data.";
      }
      // The icon repeats the state, so it is hidden from screen readers
      const state = this._state === "loading" || this._state === "error" ? this._state : "empty";
      text.prepend(this._stateIcon(STATE_ICONS[state]));
      td.append(text);
      tr.append(td);
      return tr;
    }

    _onClick(event) {
      const button = event.target.closest(".rs-table__sort");
      if (button) {
        const key = button.dataset.key;
        this._sortDirection = key === this._sortKey && this._sortDirection === "ascending" ? "descending" : "ascending";
        this._sortKey = key;
        this._render();
        // The header was rebuilt, so give focus back to the same column
        this._head.querySelector(`.rs-table__sort[data-key="${window.CSS.escape(key)}"]`)?.focus();
        return;
      }
      this._select(event.target.closest(".rs-table__row"));
    }

    _onKeydown(event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      const tr = event.target.closest(".rs-table__row");
      if (!tr) return;
      event.preventDefault();
      this._select(tr);
    }

    _select(tr) {
      if (!tr) return;
      this._selectedRow = tr._row === this._selectedRow ? null : tr._row;
      this._body.querySelectorAll(".rs-table__row").forEach((item) => {
        if (item._row === this._selectedRow) item.setAttribute("aria-current", "true");
        else item.removeAttribute("aria-current");
      });
    }
  }

  customElements.define("rs-table", RsTable);
})();
