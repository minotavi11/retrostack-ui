// rs-media-player — Audio and video player with retro controls (tech doc §7.5.5)
// Requires: nothing
// Covers: Audio and video

// How it works: the component builds a native <audio> or <video> (never with "controls", never
// with "autoplay") and draws its own controls: play/pause, a seek range bound to currentTime,
// a time readout, volume, mute and fullscreen (video only). The media events timeupdate,
// loadedmetadata, volumechange, ended and error keep the controls in step. If the file cannot be
// played an error message replaces the picture and the controls are disabled.
// A folder button opens a file from the visitor's computer (it is only played, never uploaded),
// and a grip in the bottom-right corner resizes the player by pointer or by arrow keys.

(() => {
  if (customElements.get("rs-media-player")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const SEEK_STEP_SECONDS = 5;
  // Everything else is treated as video, because a <video> element also plays sound
  const AUDIO_EXTENSIONS = ["mp3", "oga", "ogg", "wav", "m4a", "aac", "flac", "opus", "weba"];
  const GLYPHS = {
    play: "M4 2h2v12H4zM6 3h2v10H6zM8 5h2v6H8zM10 6h2v4h-2z",
    pause: "M4 3h3v10H4zM9 3h3v10H9z",
    volume: "M2 6h3l3-3v10l-3-3H2zM10 6h2v4h-2zM13 4h2v8h-2z",
    mute: "M2 6h3l3-3v10l-3-3H2zM10 6h2v2h-2zM14 6h2v2h-2zM12 8h2v2h-2zM10 10h2v2h-2zM14 10h2v2h-2z",
    fullscreen: "M2 2h12v12H2zM4 6v6h8V6z",
    // Same shapes as the folder icon in rs-icon and the grip in rs-window (copied: components never load each other)
    folder: "M1 3h5l2 2h7v9H1zM3 7v5h10V7z",
    grip: "M4 3h3v3H4zM9 3h3v3H9zM4 7h3v3H4zM9 7h3v3H9zM4 11h3v3H4zM9 11h3v3H9z",
  };
  const KEY_STEP = 8;
  const KEY_STEP_SHIFT = 32;
  // Arrow key to [width change, height change] of the grip
  const KEY_DIRECTIONS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds)) return "--:--";
    const whole = Math.floor(seconds);
    return String(Math.floor(whole / 60)).padStart(2, "0") + ":" + String(whole % 60).padStart(2, "0");
  };

  const pathOf = (url) => url.split(/[?#]/)[0];

  // Resting height of each equalizer bar, in segments (the screen is 10 segments tall)
  const BAR_HEIGHTS = [4, 6, 5, 8, 9, 7, 7, 5, 6, 7, 4, 6, 9, 7, 6, 3];

  const make = (tag, className, attributes = {}) => {
    const element = document.createElement(tag);
    element.className = className;
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  };

  const makeSvg = () => {
    const svg = document.createElementNS(SVG_NAMESPACE, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    svg.append(document.createElementNS(SVG_NAMESPACE, "path"));
    return svg;
  };

  const CSS = `
rs-media-player {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--rs-space-2);
  padding: var(--rs-space-2);
  margin: 0 var(--rs-border-width) var(--rs-border-width) 0;
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-window);
}
rs-media-player [hidden] {
  display: none !important;
}
rs-media-player .rs-media-player__screen {
  position: relative;
  display: grid;
  /* One cell that may shrink below its content, so a resized player squeezes the picture */
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  flex: 1 1 auto;
  min-height: calc(var(--rs-control-h) * 3);
  /* A very short player crops the bars instead of letting them spill out */
  overflow: hidden;
  padding: var(--rs-space-2);
  background: var(--rs-surface-alt);
  box-shadow: var(--rs-frame-inset);
  font-size: var(--rs-text-sm);
  text-align: center;
}
rs-media-player .rs-media-player__screen--error {
  color: var(--rs-danger);
}
rs-media-player .rs-media-player__bars {
  display: flex;
  align-items: flex-end;
  gap: var(--rs-space-1);
  /* Fills the screen width, so the bars shrink with a narrow player instead of spilling out */
  width: 100%;
  justify-content: center;
  height: calc(var(--rs-space-2) * 10);
}
rs-media-player .rs-media-player__bar {
  flex: 0 1 var(--rs-space-4);
  min-width: var(--rs-border-width);
  height: calc(var(--rs-space-2) * var(--rs-eq-rest));
  background: repeating-linear-gradient(to top, var(--rs-fg) 0 calc(var(--rs-space-2) - var(--rs-border-width)), transparent 0 var(--rs-space-2));
  animation: rs-media-player-eq var(--rs-eq-speed) steps(1, end) infinite paused;
}
rs-media-player .rs-media-player__bars--playing .rs-media-player__bar {
  animation-play-state: running;
}
@keyframes rs-media-player-eq {
  25% { height: calc(var(--rs-space-2) * var(--rs-eq-a)); }
  50% { height: calc(var(--rs-space-2) * var(--rs-eq-b)); }
  75% { height: calc(var(--rs-space-2) * var(--rs-eq-c)); }
}
rs-media-player .rs-media-player__status--hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
rs-media-player .rs-media-player__video {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
rs-media-player .rs-media-player__row {
  display: flex;
  align-items: center;
  gap: var(--rs-space-2);
}
rs-media-player .rs-media-player__row--grip {
  padding-right: var(--rs-space-4);
}
rs-media-player .rs-media-player__time {
  font-family: var(--rs-font-mono);
  font-size: var(--rs-text-sm);
  white-space: nowrap;
}
rs-media-player .rs-media-player__range {
  flex: 1;
  min-width: 0;
  height: var(--rs-control-h);
  margin: 0;
  accent-color: var(--rs-accent);
  cursor: pointer;
}
rs-media-player .rs-media-player__volume {
  flex: none;
  width: calc(var(--rs-control-h) * 2);
  margin-right: auto;
}
rs-media-player .rs-media-player__button {
  display: grid;
  place-items: center;
  flex: none;
  width: var(--rs-control-h);
  height: var(--rs-control-h);
  padding: 0;
  margin: var(--rs-frame-outset);
  border: 0;
  border-radius: var(--rs-radius);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-raised);
  cursor: pointer;
}
rs-media-player .rs-media-player__button:active:enabled {
  background: var(--rs-surface-active);
  color: var(--rs-on-surface-active);
  box-shadow: var(--rs-frame-pressed);
}
rs-media-player .rs-media-player__range:focus-visible,
rs-media-player .rs-media-player__grip:focus-visible,
rs-media-player .rs-media-player__button:focus-visible {
  outline: var(--rs-focus-outline);
  outline-offset: var(--rs-focus-offset);
}
rs-media-player .rs-media-player__button:disabled {
  color: var(--rs-fg-disabled);
  box-shadow: var(--rs-frame-flat);
  cursor: not-allowed;
}
rs-media-player .rs-media-player__button svg,
rs-media-player .rs-media-player__grip svg {
  width: var(--rs-space-4);
  height: var(--rs-space-4);
  fill: currentColor;
  fill-rule: evenodd;
  shape-rendering: crispEdges;
}
rs-media-player .rs-media-player__grip {
  position: absolute;
  right: var(--rs-border-width);
  bottom: var(--rs-border-width);
  width: var(--rs-space-4);
  height: var(--rs-space-4);
  color: var(--rs-fg-muted);
  cursor: nwse-resize;
  touch-action: none;
}
`;

  class RsMediaPlayer extends HTMLElement {
    static observedAttributes = ["src", "type", "poster", "loop", "muted", "picker", "resizable"];

    constructor() {
      super();
      this._built = false;
      this._media = null;
      this._tracks = [];
      this._failed = false;
      this._stale = false;
      this._warned = new Set();
      // Object URL made for a picked file (kept to revoke it later) and the file's name
      this._objectUrl = "";
      this._fileName = "";
      // The running grip drag: { pointerId, startX, startY, rect } or null
      this._resize = null;
      this._onFullscreenChange = () => {
        this._updateFullscreenLabel();
        this._updateGrip();
      };
      // Media events are added on every connect and removed on every disconnect
      this._mediaHandlers = {
        play: () => this._onPlayState("rs-play"),
        pause: () => this._onPlayState("rs-pause"),
        ended: () => this._emit("rs-ended"),
        timeupdate: () => this._updateTime(),
        loadedmetadata: () => this._updateTime(),
        volumechange: () => this._updateVolume(),
        // A caption file (<track>) that fails to load does not stop the media
        error: (event) => {
          if (event.target.tagName !== "TRACK") this._fail("this file cannot be played.");
        },
      };
    }

    connectedCallback() {
      if (!document.getElementById("rs-media-player-style")) {
        const style = document.createElement("style");
        style.id = "rs-media-player-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      document.addEventListener("fullscreenchange", this._onFullscreenChange);
      if (this._built) {
        // An attribute may have changed while the player was detached
        if (this._stale) this._setUpMedia();
        else this._listenToMedia(true);
        this._updateAll();
        return;
      }
      this._built = true;
      if (!this.hasAttribute("role")) this.setAttribute("role", "group");
      this._ownLabel = this.hasAttribute("aria-label");
      // <track> children (captions) are kept, then moved into the native element
      this._tracks = Array.from(this.querySelectorAll(":scope > track"));

      this._screen = make("div", "rs-media-player__screen");
      this._status = make("span", "rs-media-player__status", { role: "status" });
      this._bars = this._makeBars();
      this._screen.append(this._bars, this._status);
      this._seek = make("input", "rs-media-player__range", {
        type: "range", min: "0", step: "any", "aria-label": "Seek",
      });
      this._seek.addEventListener("input", () => this._seekTo(Number(this._seek.value)));
      // The seek range already tells the time to a screen reader
      this._time = make("span", "rs-media-player__time", { "aria-hidden": "true" });
      const seekRow = make("div", "rs-media-player__row");
      seekRow.append(this._seek, this._time);

      this._playButton = this._makeButton("rs-media-player__play");
      this._playButton.addEventListener("click", () => this._togglePlay());
      this._muteButton = this._makeButton("rs-media-player__mute");
      this._muteButton.addEventListener("click", () => { this.muted = !this.muted; });
      this._volume = make("input", "rs-media-player__range rs-media-player__volume", {
        type: "range", min: "0", max: "1", step: "0.05", "aria-label": "Volume",
      });
      this._volume.addEventListener("input", () => {
        this._media.volume = Number(this._volume.value);
        // Moving the slider while muted is a wish to hear something
        if (this.muted) this.muted = false;
      });
      this._fullscreenButton = this._makeButton("rs-media-player__fullscreen");
      this._setGlyph(this._fullscreenButton, "fullscreen", "Fullscreen");
      this._fullscreenButton.addEventListener("click", () => this._toggleFullscreen());
      this._pickButton = this._makeButton("rs-media-player__picker");
      this._setGlyph(this._pickButton, "folder", "Open file");
      this._pickButton.addEventListener("click", () => this._input.click());
      // Hidden file input, opened by the folder button
      this._input = make("input", "rs-media-player__input", { type: "file", accept: "audio/*,video/*", hidden: "" });
      this._input.addEventListener("change", () => this._onFilePicked());
      this._buttonRow = make("div", "rs-media-player__row");
      this._buttonRow.append(this._playButton, this._muteButton, this._volume, this._pickButton, this._fullscreenButton);

      this._grip = make("span", "rs-media-player__grip", { tabindex: "0", "aria-label": "Resize player" });
      const gripSvg = makeSvg();
      gripSvg.querySelector("path").setAttribute("d", GLYPHS.grip);
      this._grip.append(gripSvg);
      this._grip.addEventListener("pointerdown", (event) => this._startResize(event));
      this._grip.addEventListener("pointermove", (event) => this._onResizeMove(event));
      // pointerup and pointercancel both end in lostpointercapture
      this._grip.addEventListener("lostpointercapture", (event) => this._endResize(event));
      this._grip.addEventListener("keydown", (event) => this._onGripKey(event));

      this.append(this._screen, seekRow, this._buttonRow, this._input, this._grip);
      this._updatePicker();
      this._updateGrip();
      this.addEventListener("keydown", (event) => this._onKeydown(event));
      this._setUpMedia();
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "picker") return this._updatePicker();
      if (name === "resizable") return this._updateGrip();
      // A src that is not our picked file means the file is no longer needed
      if (name === "src") this._releaseFile();
      if (name === "loop") this._media.loop = this.loop;
      else if (name === "muted") this._media.muted = this.muted;
      else if (name === "poster" && this._media.localName === "video") this._media.poster = this.poster;
      else if (this.isConnected) this._setUpMedia();
      else this._stale = true;
    }

    disconnectedCallback() {
      document.removeEventListener("fullscreenchange", this._onFullscreenChange);
      // The object URL stays alive here: a DOM move disconnects and reconnects, and the player must still work
      this._resize = null;
      if (!this._media) return;
      this._media.pause();
      this._listenToMedia(false);
    }

    get src() { return this.getAttribute("src") || ""; }
    set src(value) { this.setAttribute("src", value); }
    get poster() { return this.getAttribute("poster") || ""; }
    set poster(value) { this.setAttribute("poster", value); }
    get type() { return this._resolveType(); }
    set type(value) { this.setAttribute("type", value); }
    get loop() { return this.hasAttribute("loop"); }
    set loop(value) { this.toggleAttribute("loop", Boolean(value)); }
    get muted() { return this.hasAttribute("muted"); }
    set muted(value) { this.toggleAttribute("muted", Boolean(value)); }
    // Only the text "false" turns these two off
    get picker() { return this.getAttribute("picker") !== "false"; }
    set picker(value) { this.setAttribute("picker", String(Boolean(value))); }
    get resizable() { return this.getAttribute("resizable") !== "false"; }
    set resizable(value) { this.setAttribute("resizable", String(Boolean(value))); }

    _makeButton(className) {
      const button = make("button", "rs-media-player__button " + className, { type: "button" });
      button.append(makeSvg());
      return button;
    }

    _setGlyph(button, glyph, label) {
      button.querySelector("path").setAttribute("d", GLYPHS[glyph]);
      button.setAttribute("aria-label", label);
    }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn(message);
    }

    _emit(name) {
      this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));
    }

    _resolveType() {
      const type = this.getAttribute("type");
      if (type === "audio" || type === "video") return type;
      if (type !== null) this._warnOnce("type", 'rs-media-player: type must be "audio" or "video", guessing from the file name');
      const extension = pathOf(this.src).split(".").pop().toLowerCase();
      return AUDIO_EXTENSIONS.includes(extension) ? "audio" : "video";
    }

    // Builds a fresh native element; used at the start and when src, type or poster change
    _setUpMedia() {
      if (this._media) {
        this._media.pause();
        this._listenToMedia(false);
        this._media.remove();
      }
      this._stale = false;
      const type = this._resolveType();
      const media = document.createElement(type);
      if (!this._ownLabel) this.setAttribute("aria-label", type === "audio" ? "Audio player" : "Video player");
      if (type === "video") {
        media.className = "rs-media-player__video";
        media.setAttribute("playsinline", "");
      }
      // "metadata" loads only the length, so nothing plays or downloads in full by itself
      media.preload = "metadata";
      media.loop = this.loop;
      media.muted = this.muted;
      if (type === "video" && this.poster) media.poster = this.poster;
      if (this.src) media.src = this.src;
      media.append(...this._tracks);
      this._screen.prepend(media);
      this._media = media;
      this._listenToMedia(true);

      this._failed = false;
      this._screen.classList.remove("rs-media-player__screen--error");
      this._fullscreenButton.hidden = type !== "video" || !this.requestFullscreen;
      this._setControlsDisabled(false);
      this._updateAll();
      if (!this.src) {
        this._warnOnce("src", "rs-media-player: the src attribute is required");
        this._fail("no media file. The src attribute is missing.");
      }
    }

    _listenToMedia(add) {
      Object.entries(this._mediaHandlers).forEach(([name, handler]) => {
        // The "error" of a <track> child does not bubble, so it is caught in the capture phase
        if (add) this._media.addEventListener(name, handler, name === "error");
        else this._media.removeEventListener(name, handler, name === "error");
      });
    }

    _updateAll() {
      this._updatePlayState();
      this._updateVolume();
      this._updateTime();
    }

    _onPlayState(eventName) {
      this._updatePlayState();
      this._emit(eventName);
    }

    _updatePlayState() {
      const playing = !this._media.paused;
      this._setGlyph(this._playButton, playing ? "pause" : "play", playing ? "Pause" : "Play");
      if (this._failed) return;
      // Audio has no picture, so its screen shows equalizer bars that move while it plays
      const audio = this.type === "audio";
      this._bars.hidden = !audio;
      this._bars.classList.toggle("rs-media-player__bars--playing", playing);
      // The file name and state stay in the status text for screen readers only
      this._status.hidden = !audio;
      this._status.classList.add("rs-media-player__status--hidden");
      // A picked file shows its own name, not the blob URL
      const name = this._fileName || pathOf(this.src).split("/").pop();
      this._status.textContent = name + (playing ? ", playing" : ", paused");
    }

    // Each bar gets three other heights and its own speed, so the bars do not move together
    _makeBars() {
      const bars = make("div", "rs-media-player__bars", { "aria-hidden": "true" });
      BAR_HEIGHTS.forEach((rest, index) => {
        const bar = make("span", "rs-media-player__bar");
        bar.style.setProperty("--rs-eq-rest", rest);
        bar.style.setProperty("--rs-eq-a", ((rest + 3) % 10) + 1);
        bar.style.setProperty("--rs-eq-b", ((rest + 6) % 10) + 1);
        bar.style.setProperty("--rs-eq-c", ((rest + 8) % 10) + 1);
        bar.style.setProperty("--rs-eq-speed", 600 + (index % 4) * 150 + "ms");
        bars.append(bar);
      });
      return bars;
    }

    _updateVolume() {
      this._volume.value = String(this._media.volume);
      const muted = this._media.muted;
      this._setGlyph(this._muteButton, muted ? "mute" : "volume", muted ? "Unmute" : "Mute");
    }

    _updateTime() {
      if (this._failed) return;
      const current = this._media.currentTime;
      const duration = this._media.duration;
      this._seek.max = Number.isFinite(duration) ? String(duration) : "0";
      this._seek.value = String(current);
      this._seek.setAttribute("aria-valuetext", formatTime(current) + " of " + formatTime(duration));
      this._time.textContent = formatTime(current) + " / " + formatTime(duration);
    }

    _setControlsDisabled(disabled) {
      [this._playButton, this._muteButton, this._fullscreenButton, this._seek, this._volume]
        .forEach((control) => { control.disabled = disabled; });
    }

    _fail(text) {
      this._failed = true;
      this._media.hidden = true;
      this._screen.classList.add("rs-media-player__screen--error");
      this._bars.hidden = true;
      this._status.hidden = false;
      this._status.classList.remove("rs-media-player__status--hidden");
      this._status.textContent = "Error: " + text;
      this._time.textContent = "--:-- / --:--";
      this._seek.value = "0";
      this._setControlsDisabled(true);
    }

    _togglePlay() {
      if (this._failed) return;
      if (!this._media.paused) {
        this._media.pause();
        return;
      }
      this._media.play().catch((error) => {
        // Other rejections (a pause during loading) are not errors of the file
        if (error.name === "NotSupportedError") this._fail("this file cannot be played.");
      });
    }

    _seekTo(seconds) {
      // Before the metadata is loaded there is nothing to seek in; put the range back
      if (this._media.readyState === 0) {
        this._seek.value = String(this._media.currentTime);
        return;
      }
      const duration = Number.isFinite(this._media.duration) ? this._media.duration : seconds;
      this._media.currentTime = Math.min(Math.max(seconds, 0), duration);
    }

    _toggleFullscreen() {
      // The whole player goes fullscreen, so the custom controls stay visible
      const result = document.fullscreenElement === this ? document.exitFullscreen() : this.requestFullscreen();
      // Older browsers return nothing instead of a promise
      if (result && result.catch) result.catch(() => this._warnOnce("fullscreen", "rs-media-player: fullscreen refused"));
    }

    _updatePicker() {
      this._pickButton.hidden = !this.picker;
    }

    // The grip is hidden when switched off and in fullscreen; the button row then needs no room for it
    _updateGrip() {
      this._grip.hidden = !this.resizable || document.fullscreenElement === this;
      this._buttonRow.classList.toggle("rs-media-player__row--grip", !this._grip.hidden);
    }

    // The file stays on this computer: it is only played through an object URL, never uploaded
    _onFilePicked() {
      const file = this._input.files[0];
      // Empty the input so the same file can be picked again
      this._input.value = "";
      if (!file) return;
      const kind = file.type.split("/")[0];
      if (kind !== "audio" && kind !== "video") {
        this._warnOnce("picker", "rs-media-player: the picked file is not audio or video");
        return;
      }
      const oldUrl = this._objectUrl;
      this._objectUrl = URL.createObjectURL(file);
      this._fileName = file.name;
      this.setAttribute("type", kind);
      // Changing src rebuilds the media; it does not play by itself
      this.setAttribute("src", this._objectUrl);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
    }

    // Called when src changed: frees the picked file's URL unless src still points at it
    _releaseFile() {
      if (!this._objectUrl || this.src === this._objectUrl) return;
      URL.revokeObjectURL(this._objectUrl);
      this._objectUrl = "";
      this._fileName = "";
    }

    // Clamps to a minimum (room for the controls plus a small screen) and to the viewport
    _resizeTo(width, height) {
      const rect = this.getBoundingClientRect();
      const screenMin = parseFloat(getComputedStyle(this._screen).minHeight);
      const chrome = rect.height - this._screen.getBoundingClientRect().height;
      const minWidth = parseFloat(getComputedStyle(this).getPropertyValue("--rs-space-4")) * 16;
      const maxWidth = document.documentElement.clientWidth - rect.left;
      const maxHeight = document.documentElement.clientHeight - rect.top;
      // The minimum wins over the viewport limit, so a player low on the page never collapses
      this.style.width = Math.max(Math.min(width, maxWidth), minWidth) + "px";
      this.style.height = Math.max(Math.min(height, maxHeight), chrome + screenMin) + "px";
    }

    _startResize(event) {
      // Mouse: left button only. Ignore a second pointer while a drag runs
      if (event.button !== 0 || this._resize) return;
      this._resize = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        rect: this.getBoundingClientRect(),
      };
      this._grip.setPointerCapture(event.pointerId);
    }

    _onResizeMove(event) {
      const drag = this._resize;
      if (!drag || event.pointerId !== drag.pointerId) return;
      this._resizeTo(drag.rect.width + event.clientX - drag.startX, drag.rect.height + event.clientY - drag.startY);
    }

    _endResize(event) {
      if (this._resize && event.pointerId === this._resize.pointerId) this._resize = null;
    }

    _onGripKey(event) {
      const direction = KEY_DIRECTIONS[event.key];
      if (!direction) return;
      event.preventDefault();
      const step = event.shiftKey ? KEY_STEP_SHIFT : KEY_STEP;
      const rect = this.getBoundingClientRect();
      this._resizeTo(rect.width + direction[0] * step, rect.height + direction[1] * step);
    }

    _updateFullscreenLabel() {
      const label = document.fullscreenElement === this ? "Exit fullscreen" : "Fullscreen";
      this._fullscreenButton.setAttribute("aria-label", label);
    }

    _onKeydown(event) {
      // The grip handles its own keys
      if (event.target === this._grip || this._failed || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      // Space on a button is already a click; arrows on the volume range already change the volume
      if (key === " " && event.target.tagName !== "BUTTON") {
        event.preventDefault();
        this._togglePlay();
      } else if ((key === "arrowleft" || key === "arrowright") && event.target !== this._volume) {
        event.preventDefault();
        const direction = key === "arrowleft" ? -1 : 1;
        this._seekTo(this._media.currentTime + direction * SEEK_STEP_SECONDS);
      } else if (key === "m") {
        this.muted = !this.muted;
      }
    }
  }

  customElements.define("rs-media-player", RsMediaPlayer);
})();
