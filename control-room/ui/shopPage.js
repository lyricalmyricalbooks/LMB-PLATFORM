// One shop's own page (control room, December 2026): its picture, what needs you there, and its story. The rest of what
// the control room knows about a shop sits behind the page's other tabs. Pure DOM through the `el` the page passes in.
import { largePicture } from "./websiteUi.js";
import { agoWords } from "./shopsUi.js";
import { icon } from "./todayUi.js";

const plural = (n, one, many = `${one}s`) => `${Number(n).toLocaleString("en-CA")} ${n === 1 ? one : many}`;
const wholeMoney = (cents, currency) => `${currency === "USD" ? "US$" : "CA$"}${Math.round(cents / 100).toLocaleString("en-CA")}`;

/** "Today", "Yesterday", "Dec 17", "Dec 17, 2025". */
export function storyDate(at, now = new Date()) {
  const ago = agoWords(at, now);
  if (!ago) return "";
  if (ago === "today" || ago === "yesterday") return ago[0].toUpperCase() + ago.slice(1);
  const day = new Date(at);
  return day.toLocaleDateString("en", { month: "short", day: "numeric", ...(day.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

/** What is known so far, as [label, words]: the owner and when they last signed in, the plan, the website and the day it joined. */
export function shopFacts({ owner = "", plan, joinedAt, lastSignInAt = null, siteUrl = "", now = new Date() }) {
  const joined = joinedAt && !Number.isNaN(Date.parse(joinedAt)) ? new Date(joinedAt) : null;
  const signed = agoWords(lastSignInAt, now);
  return [
    ["Owner", [owner, signed ? `signed in ${signed}` : ""].filter(Boolean).join(", ").replace(/^s/, (c) => (owner ? c : c.toUpperCase()))],
    ["Plan", plan],
    ["Website", String(siteUrl ?? "").replace(/^https?:\/\//, "").replace(/\/$/, "")],
    ["Joined", joined?.toLocaleDateString("en", { day: "numeric", month: "long", ...(joined.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) })],
  ].filter(([, value]) => value);
}
export const renderShopFacts = ({ el, facts }) => [el("dl", {}, ...facts.map(([label, value]) => el("div", {}, el("dt", { textContent: label }), el("dd", { textContent: value }))))];

/** The top of the page. `actions` are ready-made buttons; `line` holds the facts, filled again once the story is in. */
export function renderShopTop({ el, shop, line, actions, off = false }) {
  const name = shop.pressName ?? shop.shopId;
  return el("header", { className: "cr-shop-top" },
    el("a", { className: "cr-back-link", href: "#shops" }, icon("back", 18), "Shops"),
    el("div", { className: "cr-shop-head", dataset: shop.plan === "stockroom" ? { plain: "" } : {} },
      largePicture({ el, name, website: shop.website, off }),
      el("div", { className: "cr-shop-head-words" },
        el("h1", { className: "rp-page-title", tabIndex: -1, textContent: name }), line,
        el("div", { className: "cr-shop-actions" }, ...actions.filter(Boolean)))));
}

/** What needs you at this shop: what happened and what can be done on the left, the note to its owner on the right. */
export function renderTrouble({ el, item, parts }) {
  const { what, steps, also, note } = parts;
  what.querySelector("h3").textContent = item.title;
  return el("section", { className: "cr-shop-trouble", ariaLabel: "Needs you" },
    el("div", { className: "cr-shop-trouble-what" }, what, steps, ...also), note);
}

const LINE_ICON = { orders: "cart", question: "mail", bill: "card", late: "card", address: "globe", trouble: "alert", first: "flag", joined: "shops" };
const LINE_TINT = { orders: "mint", question: "sky", late: "apricot", trouble: "alert", first: "apricot" };

/** What's been happening, newest first. A question opens in the Inbox. */
export function renderStory({ el, lines, now = new Date() }) {
  return el("ul", { className: "cr-story" }, ...lines.map((line) => el("li", {},
    el("span", { className: "cr-story-mark", dataset: { tint: LINE_TINT[line.kind] ?? "paper" } }, icon(LINE_ICON[line.kind] ?? "flag", 20)),
    el("div", { className: "cr-story-words" },
      el("h3", {}, line.ticket ? el("a", { href: `#ticket/${encodeURIComponent(line.ticket)}`, textContent: line.title }) : line.title),
      line.detail ? el("p", { textContent: line.detail }) : null),
    el("time", { dateTime: line.at, textContent: storyDate(line.at, now) }))));
}

/** The mint tile: this week's orders and the eleven weeks before it. Totals only: never who bought or what. */
export function renderOrders({ el, sales }) {
  if (!sales) {
    return [el("p", { className: "cr-growth-foot", textContent: "Counted each night. The first count comes tomorrow morning." })];
  }
  const all = sales.weeks.reduce((n, w) => n + w.orders, 0);
  const cents = sales.weeks.reduce((n, w) => n + w.cents, 0);
  const top = Math.max(1, ...sales.weeks.map((w) => w.orders));
  const back = (i) => sales.weeks.length - 1 - i;
  const words = (w, i) => `${back(i) === 0 ? "This week" : back(i) === 1 ? "Last week" : `${back(i)} weeks ago`}: ${plural(w.orders, "order")}, ${wholeMoney(w.cents, sales.currency)}`;
  return [
    el("p", { className: "cr-figure", textContent: String(sales.thisWeek.orders) }),
    el("p", { className: "cr-growth-foot", textContent: all ? `${plural(all, "order")} and ${wholeMoney(cents, sales.currency)} in 12 weeks` : "No orders in the last 12 weeks" }),
    all ? el("div", { className: "cr-growth-bars", role: "img", ariaLabel: sales.weeks.map(words).join(". ") },
      ...sales.weeks.map((w, i) => el("i", { title: words(w, i), style: `height: ${w.orders ? Math.max(6, Math.round((w.orders / top) * 100)) : 3}%` }))) : null,
    all ? el("div", { className: "cr-growth-axis", ariaHidden: "true" }, el("span", { textContent: "12 weeks ago" }), el("span", { textContent: "This week" })) : null,
  ];
}

const STATE = { good: ["check", "Working"], bad: ["x", "Not working"], off: ["dash", "Not on"] };
/** What works at the shop right now, one short line each. */
export function renderWorking({ el, working }) {
  if (!working.length) return el("p", { className: "cr-todo-why", textContent: "The checks start once the shop is made." });
  return el("ul", { className: "cr-working" }, ...working.map((w) => el("li", { dataset: { state: w.state } }, icon(STATE[w.state][0], 20),
    el("span", { className: "rp-sr-only", textContent: `${STATE[w.state][1]}: ` }), el("span", { textContent: w.words }))));
}

/** A white tile with a title. Nothing in it: no tile. */
export function tile({ el }, title, nodes, { className = "" } = {}) {
  const kids = nodes.filter(Boolean);
  if (!kids.length) return null;
  return el("section", { className: `cr-tile cr-shop-tile${className ? ` ${className}` : ""}` }, title ? el("h2", typeof title === "string" ? { textContent: title } : {}, ...(typeof title === "string" ? [] : [title])) : null, ...kids);
}

/** Two columns of tiles, stacked on a phone in reading order. */
export const columns = ({ el }, main, side, { wide = false } = {}) => el("div", { className: "cr-shop-cols", dataset: wide ? { wide: "" } : {} },
  el("div", { className: "cr-shop-stack" }, ...main.filter(Boolean)), el("div", { className: "cr-shop-stack" }, ...side.filter(Boolean)));

/** Turns a run of sections, each opened by an h3.cr-section, into a tile each. What comes before the first goes under `lead`. */
export function tilesFrom({ el }, nodes, lead = "") {
  const groups = [];
  for (const node of nodes.filter(Boolean)) {
    if (node.matches?.("h3.cr-section")) groups.push({ title: node, kids: [] });
    else {
      if (!groups.length) groups.push({ title: lead, kids: [] });
      groups.at(-1).kids.push(node);
    }
  }
  return groups.map(({ title, kids }) => {
    const words = typeof title === "string" ? title : title.childElementCount ? el("span", {}, ...title.childNodes) : title.textContent;
    return tile({ el }, words, kids);
  }).filter(Boolean);
}

/** Grey shapes while the story is on its way. */
export const renderStoryWaiting = ({ el, rows = 4 }) => el("div", { className: "cr-wait cr-story-wait", ariaHidden: "true" }, ...Array.from({ length: rows }, () => el("div", { className: "cr-wait-row" }, el("i"), el("span", {}, el("i"), el("i")))));
