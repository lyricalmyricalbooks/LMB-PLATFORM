// Today (control room, December 2026): the to-do list, the tile beside it, and your shops as pictures. Before the first
// real shop, the same places hold the steps left and your test shops. Pure DOM through the `el` the page passes in; the
// words come from todo.js, and every button calls back into app.js.
import { shopPicture } from "../shopPicture.js";

const SVG = "http://www.w3.org/2000/svg";
const PATHS = {
  shops: ["M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"],
  inbox: ["M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z"],
  run: ["M3 12h4l3-8 4 16 3-8h4"],
  chevron: ["m9 6 6 6-6 6"],
  check: ["m5 12.5 4.5 4.5L19 7.5"],
  x: ["M7 7l10 10M17 7 7 17"],
  dash: ["M7 12h10"],
  down: ["m6 9 6 6 6-6"],
  back: ["m15 6-6 6 6 6"],
  cart: ["M3 5h2.2l2.3 10h9.6l2-7.2H6.1", "M9 19.2h.01M16 19.2h.01"],
  mail: ["M4 6h16v12H4zM4 7.5l8 6 8-6"],
  card: ["M3.5 6h17v12h-17zM3.5 10h17"],
  globe: ["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c2.4 2.4 3.4 5.2 3.4 8.5s-1 6.1-3.4 8.5c-2.4-2.4-3.4-5.2-3.4-8.5s1-6.1 3.4-8.5z"],
  flag: ["M6 20.5V4M6 5h11.5l-2.5 4 2.5 4H6"],
  alert: ["M12 4 3 19.5h18L12 4zM12 10v4.5M12 17h.01"],
  grid: ["M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z"],
  people: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5"],
  up: ["M12 19V5M6 11l6-6 6 6"],
  bell: ["M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 21h4"],
  raise: ["m6 15 6-6 6 6"],
  heart: ["M12 19.5S4 15 4 9.3A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 8 2.1c0 5.7-8 10.2-8 10.2z"],
  key: ["M8 20a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM11.2 12.3 20 3.5M16.5 7l2.5 2.5"],
  list: ["M4 7h16M4 12h16M4 17h16"],
};
/** A line icon from the set above. */
export function icon(name, size = 20) {
  const node = document.createElementNS(SVG, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 1.7, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) node.setAttribute(k, String(v));
  for (const d of PATHS[name] ?? []) { const path = document.createElementNS(SVG, "path"); path.setAttribute("d", d); node.append(path); }
  return node;
}

/** How many lines show before "Show more". */
export const SHOWN = 6;
let expanded = false;

/**
 * The to-do list. `menu(item)` gives a row's "…" menu (or null), `notes(item)` the notes you left on it, `onFix(item)`
 * opens the Fix it panel.
 */
export function renderTodo({ el, items, menu, notes, onFix }) {
  if (!items.length) {
    return [el("div", { className: "cr-todo-clear" }, el("span", { className: "cr-mark", dataset: { tint: "mint" } }, icon("check", 26)),
      el("div", {}, el("p", { className: "cr-todo-title", textContent: "All done" }), el("p", { className: "cr-todo-why", textContent: "Anything that needs you shows up here." })))];
  }
  const rows = items.map((item, i) => {
    const words = el("span", { textContent: item.action.label });
    const lead = i === 0 && item.urgent;
    const go = item.action.open === "fix"
      ? el("button", { type: "button", className: `rp-btn cr-todo-go ${lead ? "rp-btn-primary" : "cr-outline"}` }, words, icon("chevron"))
      : el("a", { className: `rp-btn cr-todo-go ${lead ? "rp-btn-primary" : "cr-outline"}`, href: item.action.href }, words, icon("chevron"));
    go.setAttribute("aria-label", `${item.action.label}: ${item.title}`);
    if (item.action.open === "fix") go.addEventListener("click", () => onFix(item));
    const more = menu(item);
    return el("li", { className: "cr-todo-row", dataset: { ...(lead ? { lead: "" } : {}), ...(more ? { menu: "" } : {}) }, hidden: !expanded && i >= SHOWN },
      item.shopId ? shopPicture({ name: item.name, website: item.website, off: item.off }) : el("span", { className: "cr-mark cr-mark-wide", dataset: { tint: item.urgent ? "alert" : "sky" } }, icon(item.mark ?? "run", 24)),
      el("div", { className: "cr-todo-words" },
        el("h3", { className: "cr-todo-title", textContent: item.title }),
        item.why ? el("p", { className: "cr-todo-why", textContent: item.why }) : null,
        ...notes(item).map((note) => el("p", { className: "cr-todo-note", textContent: note }))),
      go, more);
  });
  const list = el("ul", { className: "cr-todo-list" }, ...rows);
  if (expanded || items.length <= SHOWN) return [list];
  const show = el("button", { type: "button", className: "cr-link-btn cr-todo-more", textContent: `Show ${items.length - SHOWN} more` });
  show.addEventListener("click", () => { expanded = true; for (const row of rows) row.hidden = false; show.remove(); rows[SHOWN].querySelector(".cr-todo-go").focus(); });
  return [list, show];
}

/** The lines put aside, folded under the list. `back(need)` is the button that puts one back. */
export function renderSnoozed({ el, snoozed, when, back }) {
  if (!snoozed.length) return null;
  return el("details", { className: "cr-snoozed" }, el("summary", { textContent: `Put aside (${snoozed.length})` }),
    el("ul", { className: "cr-todo-list" }, ...snoozed.map((need) => el("li", { className: "cr-todo-row", dataset: { quiet: "" } },
      el("div", { className: "cr-todo-words" }, el("p", { className: "cr-todo-title", textContent: need.words }), el("p", { className: "cr-todo-why", textContent: `Back on ${when(need.until)}` })), back(need)))));
}

/** The mint tile: what the shops pay a month, with the last 12 months as bars. It opens Money. */
export function renderGrowth({ el, amount, foot, months = [], barWords }) {
  const top = Math.max(1, ...months.map((m) => m.incomeCents ?? 0));
  const first = months.findIndex((m) => m.incomeCents !== null);
  const shown = first < 0 ? [] : months.slice(first);
  return el("a", { className: "cr-tile cr-growth", href: "#money" },
    el("h2", { textContent: "Monthly income" }),
    el("p", { className: "cr-figure", textContent: amount }),
    el("p", { className: "cr-growth-foot", textContent: foot }),
    shown.length > 1 ? el("span", { className: "cr-growth-bars", role: "img", ariaLabel: shown.map((m) => barWords(m)).join(", ") },
      ...shown.map((m) => el("i", { title: barWords(m), style: `height: ${Math.max(4, Math.round(((m.incomeCents ?? 0) / top) * 100))}%` }))) : null,
    shown.length > 1 ? el("span", { className: "cr-growth-axis", ariaHidden: "true" }, el("span", { textContent: barWords(shown[0]).split(":")[0] }), el("span", { textContent: "Now" })) : null);
}

/** A strip of shops as pictures: { shopId, name, website, tone, words, off }. The first `show` of them. */
export function renderStreet({ el, shops, show = 5, onOpen }) {
  return el("ul", { className: "cr-street", style: `--shown: ${show}` }, ...shops.slice(0, show).map((shop) => {
    const open = el("button", { type: "button", className: "cr-street-shop" },
      shopPicture({ name: shop.name, website: shop.website, off: shop.off }),
      el("span", { className: "cr-street-name" }, el("span", { className: "cr-dot", dataset: { tone: shop.tone }, ariaHidden: "true" }), el("b", { textContent: shop.name })),
      el("span", { className: "cr-street-words", textContent: shop.words }));
    open.addEventListener("click", () => onOpen(shop));
    return el("li", {}, open);
  }));
}

/** Before the first shop: the next step in mint, then the ones after it (todo.js firstShop). */
export function renderFirstSteps({ el, rows }) {
  return el("ul", { className: "cr-todo-list cr-first" }, ...rows.map((row, i) => {
    const go = el("a", { className: `rp-btn cr-todo-go ${i ? "cr-outline" : "rp-btn-primary"}`, href: row.href }, el("span", { textContent: row.label }), icon("chevron"));
    go.setAttribute("aria-label", `${row.label}: ${row.title}`);
    return el("li", { className: "cr-todo-row", dataset: i ? {} : { next: "" } },
      i ? el("span", { className: "cr-ring", ariaHidden: "true" }) : null,
      el("div", { className: "cr-todo-words" }, el("h3", { className: "cr-todo-title", textContent: row.title }), el("p", { className: "cr-todo-why", textContent: row.why })), go);
  }));
}

/** The ink tile beside the steps: how many of them are done, one square each. It opens the whole list. */
export function renderReady({ el, ready, total }) {
  const left = total - ready;
  return el("a", { className: "cr-tile cr-ready", href: "#launch" },
    el("h2", { textContent: "Ready to open" }),
    el("p", { className: "cr-figure" }, String(ready), el("small", { textContent: ` of ${total}` })),
    el("p", { className: "cr-growth-foot", textContent: left ? `${left} step${left === 1 ? "" : "s"} left. See them all` : "Every step is done." }),
    el("span", { className: "cr-ready-grid", ariaHidden: "true" }, ...Array.from({ length: total }, (_, i) => el("i", { dataset: i < ready ? { done: "" } : {} }))));
}

/** Grey shapes while the first answer is on its way. */
export const renderWaiting = ({ el, rows = 3 }) => el("div", { className: "cr-wait", ariaHidden: "true" }, ...Array.from({ length: rows }, () => el("div", { className: "cr-wait-row" }, el("i"), el("span", {}, el("i"), el("i")))));
