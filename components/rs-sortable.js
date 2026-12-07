// rs-sortable — List whose items are dragged to reorder or to move to another list (tech doc §7.5.1)
// Requires: nothing
// Covers: Drag&Drop, localStorage

// How it works: every child of <rs-sortable> is an item with a data-id. It gets draggable="true".
// HTML5 Drag and Drop does the mouse part: dragstart remembers the item, dragover (with
// preventDefault, or drop never fires) draws the indicator line, drop moves the item.
// Keyboard: Space picks up, Up/Down reorder, Left/Right change list, Space drops, Esc cancels.
// Lists with the same "group" exchange items. With "remember" and an "id" the order is saved.

(() => {
  if (customElements.get("rs-sortable")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  // Shared by all lists: a drag or pick-up starts in one list and can end in another
  let dragged = null;
  let picked = null;
  let statusCount = 0;

  const itemsOf = (list) => Array.from(list.children)
    .filter((child) => !child.classList.contains("rs-sortable__status"));

  const peersOf = (list) => {
    const group = list.getAttribute("group");
    if (!group) return [list];
    return Array.from(document.querySelectorAll("rs-sortable"))
      .filter((other) => other.getAttribute("group") === group);
  };

  const endDrag = () => {
    if (!dragged) return;
    clearTimeout(dragged.timer);
    dragged.item.classList.remove("rs-sortable__item--dragging");
    peersOf(dragged.list).forEach((list) => list._clearIndicator());
    dragged = null;
  };

  // Fires rs-sort and saves, but only when the item really ended up somewhere else
  const finishMove = (item, fromList, from) => {
    const toList = item.parentElement;
    const to = itemsOf(toList).indexOf(item);
    if (toList === fromList && to === from) return;
    fromList._save();
    if (toList !== fromList) toList._save();
    toList.dispatchEvent(new CustomEvent("rs-sort", {
      bubbles: true,
      composed: true,
      detail: { item, from, to, fromList, toList },
    }));
  };

  const CSS = `
rs-sortable {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-2);
  min-height: calc(var(--rs-control-h) * 5);
  padding: var(--rs-space-2);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
}
rs-sortable.rs-sortable--empty-target {
  outline: var(--rs-border-width) solid var(--rs-accent);
  outline-offset: calc(-1 * var(--rs-border-width));
}
rs-sortable .rs-sortable__item {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--rs-space-2);
  min-height: calc(var(--rs-control-h) - var(--rs-space-1));
  padding: 0 var(--rs-space-2);
  margin: var(--rs-frame-outset);
  background: var(--rs-surface);
  color: var(--rs-fg);
  font-size: var(--rs-text-sm);
  box-shadow: var(--rs-frame-raised);
  cursor: grab;
}
rs-sortable .rs-sortable__item:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-sortable .rs-sortable__item--picked {
  box-shadow: var(--rs-frame-pressed);
}
rs-sortable .rs-sortable__item--dragging {
  background: transparent;
  box-shadow: none;
  outline: var(--rs-border-width) dashed var(--rs-fg-muted);
  outline-offset: calc(-1 * var(--rs-border-width));
  color: var(--rs-fg-muted);
}
rs-sortable .rs-sortable__item--before::before,
rs-sortable .rs-sortable__item--after::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  height: var(--rs-border-width);
  background: var(--rs-accent);
}
rs-sortable .rs-sortable__item--before::before {
  top: calc(-1 * var(--rs-space-1) - var(--rs-border-width) / 2);
}
rs-sortable .rs-sortable__item--after::after {
  bottom: calc(-1 * var(--rs-space-1) - var(--rs-border-width) / 2);
}
rs-sortable .rs-sortable__grip {
  flex: none;
  width: var(--rs-space-4);
  height: var(--rs-space-4);
  fill: currentColor;
  shape-rendering: crispEdges;
}
rs-sortable .rs-sortable__status {
  position: absolute;
  width: var(--rs-border-width);
  height: var(--rs-border-width);
  overflow: hidden;
  clip-path: inset(50%);
}
`;

  class RsSortable extends HTMLElement {
    constructor() {
      super();
      this._built = false;
      this._mark = null;
      this._warned = new Set();
    }

    connectedCallback() {
      if (!document.getElementById("rs-sortable-style")) {
        const style = document.createElement("style");
        style.id = "rs-sortable-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (!this._built) {
        this._built = true;
        if (!this.hasAttribute("role")) this.setAttribute("role", "group");
        if (!this.hasAttribute("aria-label") && !this.hasAttribute("aria-labelledby")) {
          this.setAttribute("aria-label", "Sortable list");
        }

        // Spoken messages for the keyboard use; invisible on screen
        this._status = document.createElement("span");
        this._status.className = "rs-sortable__status";
        this._status.setAttribute("role", "status");
        this._status.id = "rs-sortable-status-" + (++statusCount);
        this.append(this._status);

        this._load();
        this._prepareItems();
        this._observer = new MutationObserver(() => this._prepareItems());

        this.addEventListener("dragstart", (event) => this._onDragStart(event));
        this.addEventListener("dragover", (event) => this._onDragOver(event));
        this.addEventListener("dragleave", (event) => this._onDragLeave(event));
        this.addEventListener("drop", (event) => this._onDrop(event));
        this.addEventListener("dragend", endDrag);
        this.addEventListener("keydown", (event) => this._onKeydown(event));
        this.addEventListener("focusout", (event) => this._onFocusOut(event));
      }
      // Items added later (appendChild, a framework) get prepared too
      this._observer.observe(this, { childList: true });
    }

    disconnectedCallback() {
      this._observer.disconnect();
      if (dragged && dragged.list === this) endDrag();
      if (picked && picked.item.parentElement === this) {
        this._dropPicked();
        picked = null;
      }
    }

    get group() { return this.getAttribute("group") || ""; }
    set group(value) { this.setAttribute("group", value); }
    get remember() { return this.hasAttribute("remember"); }
    set remember(value) { this.toggleAttribute("remember", Boolean(value)); }

    _isItem(element) {
      return element instanceof Element && element.parentElement === this
        && element.classList.contains("rs-sortable__item");
    }

    _prepareItems() {
      itemsOf(this).forEach((item) => {
        if (item.classList.contains("rs-sortable__item")) return;
        item.classList.add("rs-sortable__item");
        item.draggable = true;
        if (!item.hasAttribute("tabindex")) item.tabIndex = 0;
        item.prepend(this._makeGrip());
      });
    }

    _makeGrip() {
      const grip = document.createElementNS(SVG_NAMESPACE, "svg");
      grip.setAttribute("class", "rs-sortable__grip");
      grip.setAttribute("viewBox", "0 0 16 16");
      grip.setAttribute("aria-hidden", "true");
      const dots = document.createElementNS(SVG_NAMESPACE, "path");
      dots.setAttribute("d", "M4 3h3v3H4zM9 3h3v3H9zM4 7h3v3H4zM9 7h3v3H9zM4 11h3v3H4zM9 11h3v3H9z");
      grip.append(dots);
      return grip;
    }

    _accepts() {
      return dragged !== null && peersOf(this).includes(dragged.list);
    }

    _onDragStart(event) {
      const item = event.target;
      if (!this._isItem(item)) return;
      event.dataTransfer.effectAllowed = "move";
      // Firefox does not start a drag without some data
      event.dataTransfer.setData("text/plain", item.dataset.id || "");
      dragged = { item, list: this, index: itemsOf(this).indexOf(item), timer: 0 };
      // A moment later, so the dashed ghost style is not copied into the drag picture
      dragged.timer = setTimeout(() => item.classList.add("rs-sortable__item--dragging"), 0);
    }

    _onDragOver(event) {
      if (!this._accepts()) return;
      // Without this the browser never allows a drop here
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      this._showIndicator(this._itemBefore(event.clientY));
    }

    // Entering a child also fires dragleave, so only a real exit clears the line
    _onDragLeave(event) {
      if (this.contains(event.relatedTarget)) return;
      const box = this.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
      if (event.relatedTarget || !inside) this._clearIndicator();
    }

    _onDrop(event) {
      if (!this._accepts()) return;
      event.preventDefault();
      const { item, list, index } = dragged;
      this.insertBefore(item, this._itemBefore(event.clientY));
      finishMove(item, list, index);
      endDrag();
    }

    // The item the dragged one lands in front of; null means the end of the list
    _itemBefore(pointerY) {
      const found = itemsOf(this).find((item) => {
        return item !== dragged.item && pointerY < item.getBoundingClientRect().top + item.offsetHeight / 2;
      });
      return found || null;
    }

    _showIndicator(before) {
      this._clearIndicator();
      const others = itemsOf(this).filter((item) => item !== dragged.item);
      const last = others[others.length - 1];
      if (before) this._mark = { element: before, name: "rs-sortable__item--before" };
      else if (last) this._mark = { element: last, name: "rs-sortable__item--after" };
      else this._mark = { element: this, name: "rs-sortable--empty-target" };
      this._mark.element.classList.add(this._mark.name);
    }

    _clearIndicator() {
      if (!this._mark) return;
      this._mark.element.classList.remove(this._mark.name);
      this._mark = null;
    }

    _onKeydown(event) {
      const item = event.target;
      if (!this._isItem(item)) return;
      if (event.key === " ") {
        event.preventDefault();
        if (event.repeat) return;
        if (picked && picked.item === item) this._endPick(false);
        else this._pickUp(item);
        return;
      }
      if (!picked || picked.item !== item) return;
      const moves = {
        ArrowUp: () => this._moveWithin(-1),
        ArrowDown: () => this._moveWithin(1),
        ArrowLeft: () => this._moveAcross(-1),
        ArrowRight: () => this._moveAcross(1),
        Escape: () => this._endPick(true, true),
      };
      if (!moves[event.key]) return;
      event.preventDefault();
      moves[event.key]();
    }

    _pickUp(item) {
      if (picked) this._endPick(false);
      picked = { item, list: this, index: itemsOf(this).indexOf(item) };
      item.classList.add("rs-sortable__item--picked");
      this._say(item, "picked up. Arrow keys move it, Space drops it, Escape cancels.");
    }

    _endPick(cancel, refocus) {
      const { item, list, index } = picked;
      this._dropPicked();
      picked = null;
      if (cancel && list.isConnected) {
        const others = itemsOf(list).filter((other) => other !== item);
        list.insertBefore(item, others[index] || null);
        if (refocus) item.focus();
      } else if (!cancel) {
        finishMove(item, list, index);
      }
      this._say(item, cancel ? "cancelled." : "dropped.");
    }

    _dropPicked() {
      picked.item.classList.remove("rs-sortable__item--picked");
      picked.item.removeAttribute("aria-describedby");
    }

    // Focus leaving a picked item puts it back
    _onFocusOut(event) {
      if (!picked || event.target !== picked.item) return;
      // Our own moves blur the item too but refocus it at once, so wait one tick
      const item = picked.item;
      setTimeout(() => {
        if (picked && picked.item === item && document.activeElement !== item) this._endPick(true);
      }, 0);
    }

    _moveWithin(step) {
      const items = itemsOf(this);
      const target = items[items.indexOf(picked.item) + step];
      if (!target) return;
      if (step < 0) target.before(picked.item);
      else target.after(picked.item);
      picked.item.focus();
      this._say(picked.item, "moved.");
    }

    _moveAcross(step) {
      const lists = peersOf(this);
      const target = lists[lists.indexOf(this) + step];
      if (!target) return;
      const item = picked.item;
      const index = itemsOf(this).indexOf(item);
      target.insertBefore(item, itemsOf(target)[index] || null);
      item.focus();
      this._say(item, "moved to another list.");
    }

    // Spoken through the list the item is in now, which may not be the one that was focused
    _say(item, text) {
      const list = item.parentElement;
      // The live region describes the picked item, so the state is not only a colour
      if (picked) item.setAttribute("aria-describedby", list._status.id);
      list._status.textContent = item.textContent.trim() + " " + text
        + " Position " + (itemsOf(list).indexOf(item) + 1) + " of " + itemsOf(list).length + ".";
    }

    _canRemember() {
      if (!this.remember) return false;
      if (this.id) return true;
      this._warnOnce("id", "rs-sortable: remember needs an id, so the order is not saved");
      return false;
    }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn(message);
    }

    _load() {
      if (!this._canRemember()) return;
      let ids;
      try {
        const saved = localStorage.getItem("rs:sortable:" + this.id);
        if (saved === null) return;
        ids = JSON.parse(saved)[this.id];
      } catch (error) {
        // Storage can be disabled or the value damaged; the markup order stays
        return;
      }
      if (!Array.isArray(ids)) return;
      // A saved item may now sit in another list of the group, so every peer is searched
      const everyItem = peersOf(this).flatMap(itemsOf);
      const ordered = ids.map((id) => everyItem.find((item) => item.dataset.id === id)).filter(Boolean);
      // Items that are new since the last save go to the end
      const rest = itemsOf(this).filter((item) => !ordered.includes(item));
      ordered.concat(rest).forEach((item) => this.append(item));
    }

    _save() {
      if (!this._canRemember()) return;
      const items = itemsOf(this);
      if (items.some((item) => !item.dataset.id)) {
        this._warnOnce("data-id", "rs-sortable: every item needs a data-id, so the order is not saved");
        return;
      }
      try {
        const order = {};
        order[this.id] = items.map((item) => item.dataset.id);
        localStorage.setItem("rs:sortable:" + this.id, JSON.stringify(order));
      } catch (error) {
        // Storage can be disabled or full; the list still works without saving
      }
    }
  }

  customElements.define("rs-sortable", RsSortable);
})();
