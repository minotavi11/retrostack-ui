// rs-card — Boxed content with image, title and an SVG corner ornament (tech doc §7.2.8)
// Requires: nothing
// Covers: Semantic HTML, SVG basics (gradient, clip path, filter)

// How it works: the element builds <article> with an optional <figure><img>, a heading and a content div
// (the element's own children move there). The ornament is an inline SVG: a <symbol> glyph, a
// <linearGradient> whose stops are read from the --rs-title-bg token, a <clipPath> that cuts the
// badge to a stepped shape, and a <filter> (feFlood + feOffset) that draws the hard 2px shadow.
// Every SVG id contains a per-card number, because ids must be unique in the document.

(() => {
  if (customElements.get("rs-card")) return;

  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  // The SVG is 32x32: the badge fills 0..30 and the last 2 units are room for the 2px shadow.
  // The badge path and the gradient rect are both 30x30, so the clip does not cut the corners.
  const BADGE_PATH = "M0 4h4V0h18v4h4v4h4v18h-4v4H8v-4H4v-4H0z";
  const BADGE_SIZE = "30";
  const GLYPH_PATH = "M8 10h4V8h4v2h4v8h-4v2h-4v-2H8z";
  let cardCount = 0;

  const CSS = `
rs-card {
  display: block;
  max-width: calc(var(--rs-space-6) * 10);
  margin: 0 var(--rs-border-width) var(--rs-border-width) 0;
}
rs-card .rs-card__article {
  position: relative;
  padding: var(--rs-border-width);
  background: var(--rs-surface);
  color: var(--rs-fg);
  box-shadow: var(--rs-frame-window);
}
rs-card .rs-card__figure {
  position: relative;
  margin: 0;
}
rs-card .rs-card__image {
  display: block;
  width: 100%;
  height: calc(var(--rs-space-6) * 4);
  object-fit: cover;
}
rs-card .rs-card__figure::after {
  content: "";
  position: absolute;
  inset: 0;
  box-shadow: var(--rs-frame-inset);
  pointer-events: none;
}
rs-card .rs-card__ornament {
  position: absolute;
  top: var(--rs-space-2);
  left: var(--rs-space-2);
  shape-rendering: crispEdges;
}
rs-card .rs-card__flood {
  flood-color: var(--rs-fg);
}
rs-card .rs-card__glyph {
  fill: var(--rs-title-fg);
}
rs-card .rs-card__body {
  padding: var(--rs-space-3);
}
rs-card .rs-card__article:not(.has-image) .rs-card__body {
  padding-left: calc(var(--rs-space-6) + var(--rs-space-4));
}
rs-card .rs-card__title {
  margin: 0 0 var(--rs-space-1);
  font: var(--rs-text-lg) / 1.2 var(--rs-font-heading);
  font-weight: var(--rs-heading-weight);
  text-transform: var(--rs-heading-transform);
}
rs-card .rs-card__article:hover .rs-card__title {
  text-decoration: underline;
}
`;

  // One helper keeps the SVG code short: a namespaced element with its attributes
  const makeSvg = (name, attributes = {}) => {
    const element = document.createElementNS(SVG_NAMESPACE, name);
    Object.keys(attributes).forEach((key) => element.setAttribute(key, attributes[key]));
    return element;
  };

  class RsCard extends HTMLElement {
    static observedAttributes = ["heading", "image", "alt", "level"];

    constructor() {
      super();
      this._built = false;
      this._warned = new Set();
      this._figure = null;
      this._heading = null;
      this._stops = [];
      this._onThemeChange = () => this._paintOrnament();
    }

    connectedCallback() {
      if (!document.getElementById("rs-card-style")) {
        const style = document.createElement("style");
        style.id = "rs-card-style";
        style.textContent = CSS;
        document.head.appendChild(style);
      }

      // The theme can change the title-bar colours, so the gradient is repainted
      document.addEventListener("rs-theme-change", this._onThemeChange);

      if (!this._built) {
        this._built = true;
        this._article = document.createElement("article");
        this._article.className = "rs-card__article";
        this._body = document.createElement("div");
        this._body.className = "rs-card__body";
        const content = document.createElement("div");
        content.className = "rs-card__content";
        content.append(...this.childNodes);
        this._body.append(content);
        this._article.append(this._makeOrnament(), this._body);
        this._titleId = "rs-card-title-" + cardCount;
        this._article.setAttribute("aria-labelledby", this._titleId);
        this.append(this._article);

        this._updateHeading();
        this._updateImage();
      }
      // Tokens can only be read once the card is in the document
      this._paintOrnament();
    }

    disconnectedCallback() {
      document.removeEventListener("rs-theme-change", this._onThemeChange);
    }

    attributeChangedCallback(name) {
      if (!this._built) return;
      if (name === "heading" || name === "level") this._updateHeading();
      if (name === "image" || name === "alt") this._updateImage();
    }

    get heading() { return this.getAttribute("heading") || ""; }
    set heading(value) { this.setAttribute("heading", value); }
    get image() { return this.getAttribute("image") || ""; }
    set image(value) { this.setAttribute("image", value); }
    get alt() { return this.getAttribute("alt") || ""; }
    set alt(value) { this.setAttribute("alt", value); }
    get level() {
      if (!this.hasAttribute("level")) return 3;
      const value = Number(this.getAttribute("level"));
      if (value === 2 || value === 3 || value === 4) return value;
      this._warnOnce("level", "level must be 2, 3 or 4, using 3");
      return 3;
    }
    set level(value) { this.setAttribute("level", value); }

    _warnOnce(key, message) {
      if (this._warned.has(key)) return;
      this._warned.add(key);
      console.warn("rs-card: " + message);
    }

    // A new element is made because a heading cannot change its level in place
    _updateHeading() {
      if (!this.heading) this._warnOnce("heading", "the heading attribute is required");
      const heading = document.createElement("h" + this.level);
      heading.className = "rs-card__title";
      heading.id = this._titleId;
      heading.textContent = this.heading;
      if (this._heading) this._heading.replaceWith(heading);
      else this._body.prepend(heading);
      this._heading = heading;
    }

    _updateImage() {
      this._article.classList.toggle("has-image", this.image !== "");
      if (this.image === "") {
        if (this._figure) this._figure.remove();
        this._figure = null;
        return;
      }
      if (!this.hasAttribute("alt")) this._warnOnce("alt", "alt is required when image is set");
      if (!this._figure) {
        this._figure = document.createElement("figure");
        this._figure.className = "rs-card__figure";
        this._figure.append(document.createElement("img"));
        this._figure.firstChild.className = "rs-card__image";
        this._article.prepend(this._figure);
      }
      this._figure.firstChild.setAttribute("src", this.image);
      this._figure.firstChild.setAttribute("alt", this.alt);
    }

    _makeOrnament() {
      cardCount += 1;
      const prefix = "rs-card-" + cardCount;

      const symbol = makeSvg("symbol", { id: prefix + "-glyph", viewBox: "0 0 32 32" });
      symbol.append(makeSvg("path", { d: GLYPH_PATH }));

      const gradient = makeSvg("linearGradient", { id: prefix + "-gradient", x1: "0", y1: "0", x2: "1", y2: "1" });
      this._stops = [makeSvg("stop", { offset: "0" }), makeSvg("stop", { offset: "1" })];
      gradient.append(...this._stops);

      const clip = makeSvg("clipPath", { id: prefix + "-clip" });
      clip.append(makeSvg("path", { d: BADGE_PATH }));

      // The shadow is a flood (colour from CSS) cut to the badge outline, moved 2px, drawn behind the badge
      const filter = makeSvg("filter", { id: prefix + "-shadow", x: "-10%", y: "-10%", width: "130%", height: "130%" });
      const merge = makeSvg("feMerge");
      merge.append(makeSvg("feMergeNode", { in: "shadow" }), makeSvg("feMergeNode", { in: "SourceGraphic" }));
      filter.append(
        makeSvg("feFlood", { class: "rs-card__flood", result: "flood" }),
        makeSvg("feOffset", { in: "SourceAlpha", dx: "2", dy: "2", result: "offset" }),
        makeSvg("feComposite", { in: "flood", in2: "offset", operator: "in", result: "shadow" }),
        merge,
      );

      const defs = makeSvg("defs");
      defs.append(symbol, gradient, clip, filter);

      // Filter on the group, clip on the rect inside: otherwise the clip would cut the shadow off
      const group = makeSvg("g", { filter: "url(#" + prefix + "-shadow)" });
      group.append(makeSvg("rect", { width: BADGE_SIZE, height: BADGE_SIZE, fill: "url(#" + prefix + "-gradient)", "clip-path": "url(#" + prefix + "-clip)" }));

      const glyph = makeSvg("use", { class: "rs-card__glyph", href: "#" + prefix + "-glyph", width: "32", height: "32" });
      const ornament = makeSvg("svg", { class: "rs-card__ornament", viewBox: "0 0 32 32", width: "32", height: "32", "aria-hidden": "true" });
      ornament.append(defs, group, glyph);
      return ornament;
    }

    // --rs-title-bg is a gradient, so we take its first and last colour for the two stops
    _paintOrnament() {
      const value = getComputedStyle(this).getPropertyValue("--rs-title-bg");
      // Hex and rgb() colours are picked out of the gradient; anything else is used as it is (stop-color takes any CSS colour)
      const colours = value.match(/#[0-9a-fA-F]+|rgba?\([^)]*\)/g) || [value.trim() || "currentColor"];
      this._stops[0].setAttribute("stop-color", colours[0]);
      this._stops[1].setAttribute("stop-color", colours[colours.length - 1]);
    }
  }

  customElements.define("rs-card", RsCard);
})();
