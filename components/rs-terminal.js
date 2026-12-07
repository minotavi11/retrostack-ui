// rs-terminal — Command-line style box that runs a few commands (tech doc §7.5.7)
// Requires: nothing
// Covers: Editable elements, fetch

// How it works: output lines are <div>s inside a role="log" box. The input line is a
// contenteditable <span>: Enter runs the command, Up/Down walk through the history array.
// A command is a function that returns its output as text (or a Promise of text, for fetch).
// Text is always written with textContent, so typed input can never become HTML.
// The caret is a drawn block at the end of the line, so the line is edited at its end only.

(() => {
  if (customElements.get("rs-terminal")) return;

  const DEFAULT_PROMPT = "C:\\>";
  const THEMES = ["win98"];
  const FETCH_CHARACTERS = 200;
  const FETCH_TIMEOUT = 10000;
  const HISTORY_LIMIT = 50;
  const PASTE_LIMIT = 500;

  const CSS = `
rs-terminal {
  display: block;
  padding: var(--rs-space-2);
  margin: 0 var(--rs-border-width) var(--rs-border-width) 0;
  background: var(--rs-surface);
  box-shadow: var(--rs-frame-window);
}
rs-terminal .rs-terminal__screen {
  height: calc(var(--rs-control-h) * 6);
  overflow: auto;
  padding: var(--rs-space-2) var(--rs-space-3);
  background: var(--rs-fg);
  color: var(--rs-surface-alt);
  font: var(--rs-text-md) / 1.4 var(--rs-font-mono);
  box-shadow: var(--rs-frame-inset);
  cursor: text;
}
rs-terminal .rs-terminal__screen:focus-within {
  outline: var(--rs-focus-outline);
  outline-offset: calc(-1 * var(--rs-focus-offset));
}
rs-terminal .rs-terminal__line {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
rs-terminal .rs-terminal__line--muted {
  color: var(--rs-line);
}
rs-terminal .rs-terminal__error {
  display: inline-block;
  padding: 0 var(--rs-space-1);
  background: var(--rs-surface-alt);
  color: var(--rs-fg);
}
rs-terminal .rs-terminal__row {
  display: flex;
  align-items: baseline;
  gap: var(--rs-space-1);
}
rs-terminal .rs-terminal__input {
  min-width: 1ch;
  white-space: pre;
  outline: none;
  caret-color: transparent;
}
rs-terminal .rs-terminal__caret {
  flex: none;
  align-self: stretch;
  width: 1ch;
  margin-left: calc(-1 * var(--rs-space-1));
  box-shadow: inset 0 0 0 1px var(--rs-surface-alt);
}
rs-terminal .rs-terminal__screen:focus-within .rs-terminal__caret {
  background: var(--rs-surface-alt);
  animation: rs-terminal-blink 1s step-end infinite;
}
@keyframes rs-terminal-blink {
  50% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  rs-terminal .rs-terminal__screen:focus-within .rs-terminal__caret {
    animation: none;
  }
}
`;

  class RsTerminal extends HTMLElement {
    static observedAttributes = ["prompt"];

    constructor() {
      super();
      this._built = false;
      this._history = [];
      this._historyIndex = 0;
      this._busy = false;
      this._abort = null;
      this._timer = null;
      this._timedOut = false;
    }

    connectedCallback() {
      if (!document.getElementById("rs-terminal-style")) {
        const style = document.createElement("style");
        style.id = "rs-terminal-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      if (this._built) return;
      this._built = true;

      this._screen = document.createElement("div");
      this._screen.className = "rs-terminal__screen";
      // role="log" announces every new line; the input row stays outside of it
      this._log = document.createElement("div");
      this._log.setAttribute("role", "log");
      this._log.setAttribute("aria-label", "Terminal output");

      this._promptText = document.createElement("span");
      this._input = document.createElement("span");
      this._input.className = "rs-terminal__input";
      this._input.setAttribute("role", "textbox");
      this._input.setAttribute("aria-label", "Command");
      this._input.setAttribute("spellcheck", "false");
      // plaintext-only keeps pasted HTML out; paste is also cleaned by hand in _onPaste
      this._input.setAttribute("contenteditable", "plaintext-only");
      if (this._input.contentEditable !== "plaintext-only") this._input.setAttribute("contenteditable", "true");
      const caret = document.createElement("i");
      caret.className = "rs-terminal__caret";
      caret.setAttribute("aria-hidden", "true");

      const row = document.createElement("div");
      row.className = "rs-terminal__row";
      row.append(this._promptText, this._input, caret);
      this._screen.append(this._log, row);
      this.append(this._screen);

      this._input.addEventListener("keydown", (event) => this._onKeydown(event));
      this._input.addEventListener("paste", (event) => this._onPaste(event));
      // No mouse caret placement or dropped text: the line is only edited at its end
      this._input.addEventListener("mousedown", (event) => event.preventDefault());
      this._input.addEventListener("drop", (event) => event.preventDefault());
      this._screen.addEventListener("click", () => this._focusEnd());

      this._showPrompt();
      if (this.welcome) this._print(this.welcome, "muted");
    }

    attributeChangedCallback(name) {
      if (this._built && name === "prompt") this._showPrompt();
    }

    disconnectedCallback() {
      // Stops a running fetch; its answer must not arrive after the element is gone
      clearTimeout(this._timer);
      if (this._abort) this._abort.abort();
    }

    get prompt() { return this.getAttribute("prompt") || DEFAULT_PROMPT; }
    set prompt(value) { this.setAttribute("prompt", value); }
    get welcome() { return this.getAttribute("welcome") || ""; }
    set welcome(value) { this.setAttribute("welcome", value); }

    _showPrompt() {
      this._promptText.textContent = this.prompt;
    }

    _print(text, kind) {
      const line = document.createElement("div");
      line.className = "rs-terminal__line" + (kind === "muted" ? " rs-terminal__line--muted" : "");
      if (kind === "error") {
        const mark = document.createElement("span");
        mark.className = "rs-terminal__error";
        mark.textContent = text;
        line.append(mark);
      } else {
        line.textContent = text;
      }
      this._log.append(line);
      this._screen.scrollTop = this._screen.scrollHeight;
    }

    _focusEnd() {
      this._input.focus();
      const range = document.createRange();
      range.selectNodeContents(this._input);
      range.collapse(false);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }

    _setInput(text) {
      this._input.textContent = text;
      this._focusEnd();
    }

    _onKeydown(event) {
      if (event.isComposing) return;
      if (event.key === "Enter") {
        event.preventDefault();
        this._submit();
      } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        event.preventDefault();
        this._browseHistory(event.key === "ArrowUp" ? -1 : 1);
      } else if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
        event.preventDefault();
      }
    }

    _browseHistory(direction) {
      const next = this._historyIndex + direction;
      if (next < 0 || next > this._history.length) return;
      this._historyIndex = next;
      this._setInput(this._history[next] || "");
    }

    _onPaste(event) {
      event.preventDefault();
      const text = event.clipboardData.getData("text/plain").replace(/\s*\n\s*/g, " ");
      this._setInput((this._input.textContent + text).slice(0, PASTE_LIMIT));
    }

    async _submit() {
      if (this._busy) {
        this._print("Busy, please wait.", "muted");
        return;
      }
      const command = this._input.textContent.trim();
      this._input.textContent = "";
      // Reset first: an empty Enter also ends history browsing
      this._historyIndex = this._history.length;
      this._print(this.prompt + " " + command);
      if (command === "") return;

      if (command !== this._history[this._history.length - 1]) this._history.push(command);
      if (this._history.length > HISTORY_LIMIT) this._history.shift();
      this._historyIndex = this._history.length;
      const space = command.search(/\s/);
      const name = (space === -1 ? command : command.slice(0, space)).toLowerCase();
      const argument = space === -1 ? "" : command.slice(space + 1).trim();

      let result;
      this._busy = true;
      try {
        result = await this._run(name, argument);
      } finally {
        this._busy = false;
      }
      if (result === null || !this.isConnected) return;
      if (result.text !== "") this._print(result.text, result.error ? "error" : "");
      this.dispatchEvent(new CustomEvent("rs-command", {
        bubbles: true,
        composed: true,
        detail: { command, output: result.text },
      }));
    }

    // Returns { text, error }, or null when the run was cancelled
    _run(name, argument) {
      const ok = (text) => ({ text, error: false });
      if (name === "help") return ok("help            list the commands\nclear           clear the screen\ntheme <name>    list or choose a theme\ndate            show date and time\necho <text>     print the text\nfetch <url>     get an https address");
      if (name === "clear") {
        this._log.replaceChildren();
        return ok("");
      }
      if (name === "date") return ok(new Date().toLocaleString());
      if (name === "echo") return ok(argument);
      if (name === "theme") return this._theme(argument);
      if (name === "fetch") return this._fetch(argument);
      return { text: 'Error: unknown command "' + name + '". Type help.', error: true };
    }

    _theme(name) {
      if (name === "") return { text: "Installed themes: " + THEMES.join(", "), error: false };
      if (THEMES.includes(name)) return { text: "Theme " + name + " is active.", error: false };
      return { text: 'Error: unknown theme "' + name + '". Installed: ' + THEMES.join(", "), error: true };
    }

    async _fetch(address) {
      const fail = (text) => ({ text: "Error: " + text, error: true });
      let url;
      try {
        url = new URL(address);
      } catch (error) {
        return fail("usage is fetch <url>. Only https: addresses work.");
      }
      if (url.protocol !== "https:") return fail("only https: addresses are allowed.");

      this._abort = new AbortController();
      this._timedOut = false;
      this._timer = setTimeout(() => {
        this._timedOut = true;
        this._abort.abort();
      }, FETCH_TIMEOUT);
      try {
        // No cookies, no referrer, no redirects: the terminal only asks for the one address
        const response = await fetch(url.href, {
          signal: this._abort.signal,
          redirect: "error",
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (!response.ok) return fail("the server answered " + response.status + " " + response.statusText);
        const status = "Status: " + response.status + " " + response.statusText + "\n";
        const text = await response.text();
        try {
          const pretty = JSON.stringify(JSON.parse(text), null, 2);
          return { text: status + "JSON, first " + FETCH_CHARACTERS + " characters:\n" + pretty.slice(0, FETCH_CHARACTERS), error: false };
        } catch (parseError) {
          return { text: status + text.slice(0, FETCH_CHARACTERS), error: false };
        }
      } catch (error) {
        if (error.name === "AbortError") return this._timedOut ? fail("timed out after 10 seconds.") : null;
        // The browser hides whether it was CORS or the network, so the message names both
        return fail("could not load " + url.host + ". Network problem or blocked by CORS.");
      } finally {
        clearTimeout(this._timer);
        this._abort = null;
      }
    }
  }

  customElements.define("rs-terminal", RsTerminal);
})();
