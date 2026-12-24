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
  clock: ["M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2"],
  tag: ["M3.5 12V4.5H11l9.5 9.5-7.5 7.5zM8 9h.01"],
  truck: ["M3 6h11v10.5H3zM14 10h4l3 3.2v3.3h-7M7.5 19a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4zM17.5 19a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z"],
  box: ["m4 8 8-4 8 4v8.5l-8 4-8-4zM4 8l8 4 8-4M12 12v8.5"],
  link: ["m9 15 6-6M10.5 6.5l1.7-1.7a4.3 4.3 0 0 1 6.1 6.1l-1.7 1.7M13.5 17.5l-1.7 1.7a4.3 4.3 0 0 1-6.1-6.1l1.7-1.7"],
  server: ["M4.5 4.5h15V11h-15zM4.5 13h15v6.5h-15zM8 7.7h.01M8 16.2h.01"],
  spark: ["m12 3.5 2 6 6 2.5-6 2.5-2 6-2-6-6-2.5 6-2.5z"],
  pin: ["M12 21s7-6 7-11.5a7 7 0 0 0-14 0C5 15 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
  image: ["M3.5 5h17v14h-17zM4 17l5-5 4 4 2.5-2.5L20 17M15.5 9h.01"],
  gift: ["M4.5 10h15v10h-15zM3.5 6.5h17V10h-17zM12 6.5V20M12 6.5C8 6.5 7 3 9 3s3 3.5 3 3.5S13 3 15 3s1 3.5-3 3.5z"],
  lock: ["M5.5 11h13v9h-13zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"],
  shield: ["M12 3.5 5 6v6c0 4.5 3 7.3 7 8.5 4-1.2 7-4 7-8.5V6z"],
  tool: ["M14.5 6.5a4 4 0 0 1 5-1l-2.7 2.7 1.5 1.5L21 7a4 4 0 0 1-5.5 5L8 19.5 4.5 16 12 8.5a4 4 0 0 1 2.5-2z"],
  pause: ["M8.5 5.5v13M15.5 5.5v13"],
  file: ["M6 3.5h8l4 4v13H6zM14 3.5v4h4M9 12.5h6M9 16h6"],
  phone: ["M7.5 3h9v18h-9zM11 18h2"],
  chat: ["M4 5h16v11H11l-4.5 4v-4H4z"],
  calendar: ["M4.5 6h15v14h-15zM4.5 10h15M8.5 3.5V7M15.5 3.5V7"],
  pencil: ["m4.5 19.5 1-4L16 5l3 3L8.5 18.5z"],
  search: ["M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.3 15.3 20 20"],
  chart: ["M4.5 19.5h15M7 16v-4.5M12 16V6M17 16V9.5"],
  copy: ["M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9"],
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
