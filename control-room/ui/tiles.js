// The coloured pieces of a control room page (control-room/README.md "Redesign five"): a tile that opens with one big
// figure, chips, bars, rings, a face for a person without a shop yet, and small flat drawings built from the same blocks
// as the tiles. They sit on top of rows.js (board, rows). Pure DOM through the `el` the page passes in.
import { initialOf, shopPicture, tintOf } from "../shopPicture.js";
import { board } from "./rows.js";
import { icon } from "./todayUi.js";

const SVG = "http://www.w3.org/2000/svg";

/** A tinted (or white) tile that opens on a figure: what it is, the figure, one line about it, then anything else. */
export function figureTile({ el }, { title, figure, lead = null, tint = null, aside = null, art = null, small = false, className = "" }, ...kids) {
  return board({ el }, { title, aside, tint, className: `cr-figure-tile${art ? " cr-with-art" : ""}${className ? ` ${className}` : ""}` },
    el("p", { className: `cr-figure${small ? " cr-figure-small" : ""}`, textContent: figure }),
    lead ? el("p", { className: "cr-board-lead", textContent: lead }) : null,
    ...kids, art ? drawing(art) : null);
}

/** Small facts in pills: strings, or { words, tint }. A colour is only for the one that matters. */
export const chips = ({ el }, list) => el("ul", { className: "cr-fact-chips" }, ...list.filter(Boolean).map((chip) => (typeof chip === "string" ? chipOf({ el }, chip) : chipOf({ el }, chip.words, chip.tint))).map((node) => el("li", {}, node)));
export const chipOf = ({ el }, words, tint = null) => el("span", { className: "cr-fact-chip", dataset: tint ? { tint } : {}, textContent: words });

/** One bar, `percent` full. `tint` mint (default), apricot, sky, lilac or ink; `ghost` draws a paler bar behind it. */
export const bar = ({ el }, percent, { tint = "mint", ghost = null, label = null } = {}) => el("span", { className: "cr-fill", dataset: { tint }, ...(label ? { role: "img", ariaLabel: label } : { ariaHidden: "true" }) },
  ghost === null ? null : el("i", { className: "cr-fill-ghost", style: `width: ${clamp(ghost)}%` }), el("i", { style: `width: ${clamp(percent)}%` }));
const clamp = (n) => Math.min(100, Math.max(0, Math.round(n * 10) / 10));

/** Bars under each other, measured against the biggest: [{ words, n, end }]. */
export function barLines({ el }, list, { tint = "apricot", label = null } = {}) {
  const top = Math.max(1, ...list.map((line) => line.n));
  return el("ul", { className: "cr-bar-lines", ...(label ? { ariaLabel: label } : {}) }, ...list.map((line) => el("li", {},
    el("span", { textContent: line.words }), bar({ el }, line.n ? Math.max(3, (line.n / top) * 100) : 1.5, { tint: line.tint ?? tint }), el("b", { textContent: line.end ?? String(line.n) }))));
}

/** "3/6" inside a ring that far round. */
export const ring = ({ el }, done, total, words = `${done} of ${total}`) => el("span", { className: "cr-gauge", style: `--turn: ${total ? Math.round((done / total) * 100) : 0}`, role: "img", ariaLabel: words }, el("span", { ariaHidden: "true", textContent: `${done}/${total}` }));

/** One bar split between several: [{ words, n, tint }], with its key under it. */
export function split({ el }, parts, label) {
  const shown = parts.filter((part) => part.n > 0);
  return el("div", { className: "cr-share" },
    el("div", { className: "cr-share-bar", role: "img", ariaLabel: label }, ...shown.map((part) => el("i", { dataset: { tint: part.tint }, title: part.words, style: `flex-grow: ${part.n}` }))),
    el("ul", { className: "cr-share-key" }, ...shown.map((part) => el("li", {}, el("i", { dataset: { tint: part.tint }, ariaHidden: "true" }), part.words))));
}

/** One square per step, the done ones filled. */
export const squares = ({ el }, done, total, label) => el("div", { className: "cr-squares", role: "img", ariaLabel: label }, ...Array.from({ length: total }, (_, i) => el("i", { dataset: i < done ? { done: "" } : {} })));

/** Someone with no shop to picture yet: the first letters of their name in a round tile of their own colour. */
export function face({ el }, name) {
  const words = String(name ?? "").replace(/@.*$/, "").replace(/^the\s+/i, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const letters = words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : initialOf(words[0] ?? "");
  return el("span", { className: "cr-initials", dataset: { tint: tintOf(name) }, ariaHidden: "true", textContent: letters });
}

/** An icon in a coloured tile. */
export const mark = ({ el }, name, tint = "paper") => el("span", { className: "cr-mark cr-row-mark", dataset: { tint } }, icon(name, 20));

/** A quiet line with an icon: { mark, tint, title, words, action }. `tile` colours the whole of it. */
export function noteTile({ el }, { mark: name, tint = "sky", title, words, action = null, tile = null }) {
  return board({ el }, { className: "cr-note-tile", tint: tile }, mark({ el }, name, tint),
    el("div", { className: "cr-row-words" }, el("h2", { textContent: title }), words ? el("p", { className: "cr-board-lead", textContent: words }) : null), action);
}

/** The top of a card about one shop: its picture (or a face), its name, a line, and a ring or button at the right. */
export function cardHead({ el }, { name, website = null, picture = null, sub, open = null, aside = null, off = false }) {
  const title = open ? el("button", { type: "button", className: "cr-row-open", textContent: name }) : name;
  if (open) title.addEventListener("click", () => open());
  return el("div", { className: "cr-card-head" }, picture ?? shopPicture({ name, website, off }),
    el("div", { className: "cr-row-words" }, el("h2", {}, title), sub ? el("p", { textContent: sub }) : null), aside);
}

/** Buttons under a card, the main one first. */
export const cardActions = ({ el }, ...kids) => el("div", { className: "cr-card-actions" }, ...kids.filter(Boolean));

// The drawings: rounded blocks in the tile colours, white and ink. [shape, …numbers, fill].
const INK = "var(--cl-art-ink)";
const PAPER = "var(--cl-art-paper)";
const DRAWINGS = {
  // A shopfront, and someone on their way out of it.
  leaving: [["rect", 0, 22, 78, 74, 12, PAPER], ["rect", 0, 22, 78, 20, 10, "var(--cl-art-sky)"], ["rect", 12, 54, 22, 42, 5, INK], ["rect", 42, 54, 25, 20, 5, "var(--cl-art-mint)"], ["rect", 86, 50, 34, 46, 9, "var(--cl-art-lilac)"], ["path", "M96 73h15m-6-6 6 6-6 6", INK]],
  // Three shopfronts in a row, the last one still an outline.
  street: [["rect", 0, 36, 36, 60, 9, PAPER], ["rect", 0, 36, 36, 16, 8, "var(--cl-art-apricot)"], ["rect", 11, 66, 14, 30, 4, INK], ["rect", 42, 20, 36, 76, 9, "var(--cl-art-sky)"], ["rect", 42, 20, 36, 16, 8, PAPER], ["rect", 53, 62, 14, 34, 4, INK], ["rect", 84, 46, 36, 50, 9, "var(--cl-art-lilac)"], ["path", "M102 62v18m-9-9h18", INK]],
  // An envelope with a tick.
  sent: [["rect", 0, 30, 88, 62, 12, PAPER], ["path", "M10 44l34 24 34-24", INK], ["rect", 78, 10, 42, 42, 21, "var(--cl-art-mint)"], ["path", "M90 31l7 7 13-14", INK]],
  // A shield made of two blocks.
  safe: [["rect", 20, 8, 80, 88, 18, PAPER], ["rect", 20, 8, 40, 88, 18, "var(--cl-art-sky)"], ["path", "M44 52l12 12 22-24", INK]],
  // Two cards, one behind the other.
  card: [["rect", 24, 14, 92, 58, 11, "var(--cl-art-lilac)"], ["rect", 4, 32, 92, 60, 11, PAPER], ["rect", 4, 46, 92, 13, 0, INK], ["rect", 16, 70, 28, 9, 4, "var(--cl-art-mint)"]],
  // Boxes moving along a line by themselves.
  bill: [["rect", 58, 10, 50, 78, 9, "var(--cl-art-apricot)"], ["rect", 24, 4, 56, 84, 9, PAPER], ["path", "M36 24h32M36 38h32M36 52h18", INK], ["rect", 58, 60, 40, 28, 14, INK], ["path", "M70 74l6 6 11-12", PAPER]],
  phone: [["rect", 34, 2, 52, 90, 12, INK], ["rect", 39, 9, 42, 70, 6, PAPER], ["rect", 44, 15, 32, 26, 4, "var(--cl-art-apricot)"], ["rect", 44, 46, 14, 14, 3, "var(--cl-art-sky)"], ["rect", 62, 46, 14, 14, 3, "var(--cl-art-lilac)"], ["path", "M8 30h15M4 46h19M12 62h11", INK]],
  signpost: [["rect", 55, 8, 10, 84, 5, INK], ["rect", 20, 16, 82, 24, 8, PAPER], ["rect", 34, 48, 78, 24, 8, "var(--cl-art-apricot)"], ["path", "M32 28h40M48 60h30", INK]],
  boxes: [["rect", 6, 48, 50, 42, 9, PAPER], ["rect", 62, 48, 50, 42, 9, "var(--cl-art-sky)"], ["rect", 34, 4, 50, 40, 9, "var(--cl-art-apricot)"], ["path", "M31 48v14M87 48v14M59 4v13", INK]],
  finder: [["rect", 4, 14, 84, 66, 10, PAPER], ["path", "M18 32h30M18 46h22M18 60h26", INK], ["rect", 56, 30, 44, 44, 22, "var(--cl-art-sky)"], ["path", "M78 34a18 18 0 1 0 .1 0M91 66l17 18", INK]],
  letterbox: [["rect", 50, 56, 12, 36, 4, INK], ["rect", 12, 18, 90, 42, 20, PAPER], ["rect", 12, 18, 44, 42, 20, "var(--cl-art-apricot)"], ["rect", 24, 34, 20, 6, 3, INK], ["path", "M80 30V8h16", INK]],
  belt: [["rect", 0, 74, 120, 12, 6, INK], ["rect", 8, 44, 28, 28, 7, PAPER], ["rect", 46, 34, 32, 38, 7, "var(--cl-art-apricot)"], ["rect", 88, 48, 24, 24, 7, "var(--cl-art-sky)"]],
};
/** One of the small drawings. It is decoration: the words beside it say everything. */
export function drawing(name) {
  const svg = document.createElementNS(SVG, "svg");
  const set = (node, attributes) => { for (const [k, v] of Object.entries(attributes)) node.setAttribute(k, v); return node; };
  set(svg, { viewBox: "0 0 120 96", class: "cr-art", "aria-hidden": "true" });
  for (const [shape, ...rest] of DRAWINGS[name] ?? []) {
    const node = document.createElementNS(SVG, shape);
    if (shape === "rect") { const [x, y, width, height, rx, fill] = rest; set(node, { x, y, width, height, rx }).style.fill = fill; }
    else { const [d, stroke] = rest; set(node, { d, fill: "none", "stroke-width": 4, "stroke-linecap": "round", "stroke-linejoin": "round" }).style.stroke = stroke; }
    svg.append(node);
  }
  return svg;
}
