// The one way the control room lists things (control-room/README.md "Redesign four", step 3): a white tile holding plain
// rows, each a picture, a name with a line under it, how it is in a word or two, and at most one button. What is rarely
// needed folds under the row. Money and Behind the scenes both use it. Pure DOM through the `el` the page passes in.
import { shopPicture } from "../shopPicture.js";
import { drawing } from "./tiles.js";
import { icon } from "./todayUi.js";

/** A white tile: its title, a quiet line or control at the right, a line under the title, then what it holds. */
export function board({ el }, { title, aside = null, lead = null, className = "", tint = null } = {}, ...kids) {
  return el("section", { className: `cr-tile cr-board-tile${className ? ` ${className}` : ""}`, dataset: tint ? { tint } : {} },
    title ? el("div", { className: "cr-board-head" }, el("h2", { textContent: title }), typeof aside === "string" ? el("p", { className: "cr-board-aside", textContent: aside }) : aside) : null,
    lead ? el("p", { className: "cr-board-lead", textContent: lead }) : null,
    ...kids);
}

/** Tiles side by side, stacked on a phone. `shape` is wide-first (default), "even" or "narrow-first". */
export const pair = ({ el }, shape, ...tiles) => el("div", { className: "cr-boards", dataset: { shape } }, ...tiles.filter(Boolean));

/** How something is: a dot and a word or two. `level` good, warn, bad or none. */
export const stateWords = ({ el }, level, words) => el("span", { className: "cr-state" }, el("span", { className: "cr-dot", dataset: { tone: level }, ariaHidden: "true" }), words);

/** A line longer than this needs the whole width of a phone, so what stands beside it goes under it there (room.css). */
const LONG = 44;

/**
 * Rows. Each is { shop: { name, website, off } | picture: a ready-made one | mark: icon name, tint, dot, tag, title, open, sub, level, words, end, action,
 * more, unfolded, below }: `open` makes the name a button, `dot` puts a colour before it, `tag` is a chip (tiles.js), `end` sits at the right as a figure,
 * `action` is one ready-made button, `more` is what folds out under the row and `below` a line that answers the action.
 */
export function rows({ el }, list, { label, shown = 0 } = {}) {
  const items = list.map((row, i) => {
    const name = row.open ? el("button", { type: "button", className: "cr-row-open", textContent: row.title }) : el("span", { textContent: row.title });
    if (row.open) name.addEventListener("click", () => row.open());
    const line = [
      row.dot ? el("span", { className: "cr-dot", dataset: { tone: row.dot }, ariaHidden: "true" }) : null,
      row.picture ?? null,
      row.shop ? shopPicture(row.shop) : row.mark ? el("span", { className: "cr-mark cr-row-mark", dataset: { tint: row.tint ?? "paper" } }, icon(row.mark, 20)) : null,
      el("div", { className: "cr-row-words" }, el("h3", {}, name), row.sub ? el("p", { textContent: row.sub }) : null),
      row.words ? stateWords({ el }, row.level ?? "none", row.words) : null,
      row.tag ?? null,
      row.end !== undefined && row.end !== null ? el("span", { className: "cr-row-end", textContent: row.end }) : null,
      row.action ?? null,
    ].filter(Boolean);
    const cell = row.more?.length
      ? el("details", { className: "cr-row-fold", open: Boolean(row.unfolded) }, el("summary", { className: "cr-row-line" }, ...line, icon("down", 18)), el("div", { className: "cr-row-more" }, ...row.more))
      : el("div", { className: "cr-row-line" }, ...line);
    return el("li", { hidden: Boolean(shown && i >= shown), dataset: { ...(row.data ?? {}), ...(String(row.sub ?? "").length > LONG ? { long: "" } : {}) } }, cell, row.below ?? null);
  });
  const ul = el("ul", { className: "cr-rows", ...(label ? { ariaLabel: label } : {}) }, ...items);
  if (!shown || items.length <= shown) return ul;
  const all = el("button", { type: "button", className: "cr-link-btn", textContent: `Show ${items.length - shown} more` });
  all.addEventListener("click", () => { for (const item of items) item.hidden = false; all.remove(); });
  return el("div", {}, ul, all);
}

/** Label and value lines for what folds out: [["Files kept", "4.2 GB"], …]. */
export const facts = ({ el }, list) => el("dl", { className: "cr-row-facts" }, ...list.filter(Boolean).flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", {}, v)]));

/** Nothing to show, said in the tile's own voice. */
export const nothing = ({ el }, title, words = "") => el("div", { className: "cr-nothing" }, el("p", { className: "cr-todo-title", textContent: title }), words ? el("p", { className: "cr-todo-why", textContent: words }) : null);

/** A page with nothing in it yet: what will show here, drawn, and the way to see it full (samples/samples.js). */
export const blank = ({ el }, { art, tint = "sky", title, words = "", samples = true }) => el("div", { className: "cr-tile cr-blank", dataset: { tint } },
  el("div", {}, el("h2", { textContent: title }), words ? el("p", { textContent: words }) : null,
    samples ? el("button", { type: "button", className: "rp-btn rp-btn-primary", dataset: { samples: "on" }, textContent: "See it with sample shops" }) : null),
  drawing(art));

/** Choices that narrow a list: { id, words, n }. Only drawn when there is something to narrow. */
export function picks({ el }, choices, picked, onPick, label = "Show") {
  const box = el("div", { className: "cr-picks", role: "group", ariaLabel: label });
  box.append(...choices.map((choice) => {
    const b = el("button", { type: "button", ariaPressed: String(choice.id === picked) }, choice.words, choice.n === undefined ? "" : el("span", { textContent: String(choice.n) }));
    b.addEventListener("click", () => {
      for (const other of box.children) other.setAttribute("aria-pressed", String(other === b));
      onPick(choice.id);
    });
    return b;
  }));
  return box;
}
