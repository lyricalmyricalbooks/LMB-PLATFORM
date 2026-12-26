// The Shops place (control room, December 2026): every shop as a picture with one word on how it is, the Getting started
// board, and the shops that closed. Pure DOM through the `el` the page passes in; the words for a shop come from the
// functions at the top, tested without a page (shopsUi.test.js).
import { shopPicture } from "../shopPicture.js";
import { board, rows } from "./rows.js";
import { icon } from "./todayUi.js";

const DAY = 86_400_000;
const plural = (n, one, many = `${one}s`) => `${Number(n).toLocaleString("en-CA")} ${n === 1 ? one : many}`;
const dayOf = (at) => { const d = new Date(at); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };

/** Whole calendar days since then. */
export const daysSince = (at, now = new Date()) => Math.max(0, dayOf(now) - dayOf(at));

/** "today", "yesterday", "9 days ago" in whole calendar days. */
export function agoWords(at, now = new Date()) {
  if (!at || Number.isNaN(Date.parse(at))) return "";
  const days = daysSince(at, now);
  return days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}

/** A shop that has closed, by itself or by you: kept off the list and shown on Closed. */
export const isGone = (shop) => Boolean(shop.closed) || ["closed", "deleted"].includes(shop.leaving?.stage);
/** On the Closed page: gone, or on its way out at the end of what it paid for. */
export const isClosing = (shop) => isGone(shop) || shop.leaving?.stage === "closing";

/** What a shop pays, in a few words: "Paying", "On trial, 9 days left", "Paused". */
export function planWords(shop, now = new Date()) {
  const status = shop.billingStatus;
  if (status === "trialing") {
    const left = shop.trialEnd ? Math.round(dayOf(shop.trialEnd) - dayOf(now)) : null;
    return left === null || left < 0 ? "On trial" : left === 0 ? "On trial, last day" : `On trial, ${plural(left, "day")} left`;
  }
  return { active: "Paying", past_due: "Payment failing", paused: "Paused", unpaid: "Paused", incomplete: "Not paying yet", canceled: "Ended", incomplete_expired: "Ended" }[status] ?? (shop.testShop ? "Test shop" : "Not paying yet");
}

/** The one tag on a shop's card: what needs you there, or how it is doing. `item` is its line on Today, if it has one. */
export function shopTag(shop, item = null) {
  if (item) return { words: item.short ?? "Needs you", tone: item.urgent ? "bad" : "warn" };
  if (isGone(shop)) return { words: "Closed", tone: "quiet" };
  if (shop.status !== "live") return { words: shop.status === "deleted" ? "Closed" : "Being made", tone: "quiet" };
  if (shop.health?.level === "problem") return { words: "Has a problem", tone: "warn" };
  if (shop.testShop) return shop.billingStatus ? { words: "Test shop", tone: "quiet" } : null;
  if (!shop.sales) return null; // not counted yet: say nothing rather than none
  return { words: shop.sales.thisWeek.orders ? plural(shop.sales.thisWeek.orders, "order") : "No orders", tone: "quiet" };
}

/** The ways to sort the list, in the order they are offered. `place(shopId)` is a shop's line on Today, or 999. */
export const SORTS = Object.freeze([
  ["needs", "Needs you"], ["orders", "Most orders this week"], ["newest", "Newest"], ["name", "A to Z"],
]);
export function sortShops(shops, by, place = () => 999) {
  const orders = (s) => s.sales?.thisWeek.orders ?? -1;
  const newest = (a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""));
  const name = (a, b) => String(a.pressName ?? a.shopId).localeCompare(String(b.pressName ?? b.shopId));
  const trouble = (s) => ({ problem: 0, watch: 1 }[s.health?.level] ?? 2);
  const ways = {
    needs: (a, b) => place(a.shopId) - place(b.shopId) || trouble(a) - trouble(b) || orders(b) - orders(a) || name(a, b),
    orders: (a, b) => orders(b) - orders(a) || name(a, b),
    newest: (a, b) => newest(a, b) || name(a, b),
    name,
  };
  return [...shops].sort(ways[by] ?? ways.needs);
}

/** "6 shops, 34 orders this week". Orders are left out until the first nightly count. */
export function shopsLine(shops) {
  if (!shops.length) return "Your first real shop shows here the moment it opens";
  const counted = shops.filter((s) => s.sales);
  const orders = counted.reduce((n, s) => n + s.sales.thisWeek.orders, 0);
  return `${plural(shops.length, "shop")}${counted.length ? `, ${orders ? plural(orders, "order") : "no orders"} this week` : ""}`;
}

/** The list as pictures. Each card is a link to the shop's own page. */
export function renderShopGrid({ el, shops, itemOf = () => null, now = new Date() }) {
  return el("ul", { className: "cr-shop-grid" }, ...shops.map((shop) => {
    const name = shop.pressName ?? shop.shopId;
    const item = itemOf(shop.shopId);
    const tag = shopTag(shop, item);
    return el("li", {}, el("a", { className: "cr-shop-card", href: `#shop/${encodeURIComponent(shop.shopId)}` },
      shopPicture({ name, website: shop.website, off: item?.off || isGone(shop), size: "card" }),
      el("span", { className: "cr-shop-card-foot" },
        el("span", { className: "cr-shop-card-words" }, el("b", { textContent: name }), el("span", { textContent: planWords(shop, now) })),
        tag ? el("span", { className: "cr-tag", dataset: { tone: tag.tone }, textContent: tag.words }) : null)));
  }));
}

/** Shops that closed or are closing, newest first, each a row that opens its page. */
export function renderClosed({ el, shops, when, asWords }) {
  if (!shops.length) {
    return el("div", { className: "cr-tile cr-empty" }, el("p", { className: "cr-todo-title", textContent: "No shop has closed" }),
      el("p", { className: "cr-todo-why", textContent: "When one does, it stays here for 90 days in case the owner comes back." }));
  }
  const words = (shop) => {
    const l = shop.leaving;
    if (l?.stage === "closing") return `Closing${l.at ? ` on ${when(l.at)}` : ""}, still open until then`;
    if (l?.stage === "deleted") return `Deleted${l.deletedAt ? ` on ${when(l.deletedAt)}` : ""}`;
    if (l?.stage === "closed") return `Closed${l.at ? ` on ${when(l.at)}` : ""}${l.deleteAfter ? `, kept until ${when(l.deleteAfter)}` : ""}`;
    return `Closed by you${shop.closed?.at ? ` on ${when(shop.closed.at)}` : ""}`;
  };
  return board({ el }, { title: "Closed and closing" }, rows({ el }, shops.map((shop) => {
    const name = shop.pressName ?? shop.shopId;
    const closing = shop.leaving?.stage === "closing";
    return { shop: { name, website: shop.website, off: !closing }, title: name, sub: (asWords ?? words)(shop), level: closing ? "warn" : "none", words: closing ? "Closing" : shop.leaving?.stage === "deleted" ? "Deleted" : "Closed",
      action: el("a", { className: "rp-btn cr-outline cr-row-btn", href: `#shop/${encodeURIComponent(shop.shopId)}`, ariaLabel: `Open ${name}`, textContent: "Open" }) };
  }), { label: "Closed shops" }));
}

// ── The Getting started board: four columns, a shop moving one to the right each time it gets further. ──
const SHOWN = 4;

/** Under a shop's name on the board. */
export function boardWords(card) {
  if (card.column === "open") return card.days === null ? "Open to shoppers" : card.days === 0 ? "Joined today" : `Joined ${plural(card.days, "day")} ago`;
  if (card.column === "sold") return card.days === null ? "" : card.days === 0 ? "The day it joined" : `${plural(card.days, "day")} after joining`;
  if (card.stuck) return `Stuck for ${plural(card.quiet, "day")}. ${card.next}.`;
  return `Step ${Math.min(card.step + (card.shopId ? 0 : 1), card.steps)} of ${card.steps}. ${card.next}.`;
}

/**
 * `waiting` are the people on the waitlist not invited yet, `board` the answer of /control/getting-started.
 * `onInvite(person, button)` and `onHelp(card)` do what their buttons say.
 */
export function renderBoard({ el, button, waiting, board, onInvite, onHelp, now = new Date() }) {
  const shopCard = (card) => {
    const link = card.shopId ? `#shop/${encodeURIComponent(card.shopId)}` : "#setting-up";
    const words = el("span", { className: "cr-board-words" }, el("b", { textContent: card.name }), el("span", { textContent: boardWords(card) }));
    if (card.stuck) {
      const help = card.shopId ? button("Offer help", "primary") : null;
      help?.setAttribute("aria-label", `Offer help to ${card.name}`);
      help?.addEventListener("click", () => onHelp(card));
      return el("li", { className: "cr-board-card", dataset: { stuck: "" } }, el("a", { className: "cr-board-link", href: link }, words), help ?? el("a", { className: "rp-btn rp-btn-primary", href: link, textContent: "See what it needs" }));
    }
    return el("li", { className: "cr-board-card" }, el("a", { className: "cr-board-link", href: link }, card.website ? shopPicture({ name: card.name, website: card.website, size: "board" }) : null, words));
  };
  const personCard = (person, i) => {
    const name = person.press || person.name || person.email;
    const ask = button("Invite", i ? "secondary" : "primary");
    if (i) ask.classList.add("cr-outline");
    ask.setAttribute("aria-label", `Invite ${name}`);
    ask.addEventListener("click", () => onInvite(person, ask));
    return el("li", { className: "cr-board-card" }, el("span", { className: "cr-board-words" }, el("b", { textContent: name }),
      el("span", { textContent: `${person.press && person.name ? `${person.name}. ` : ""}Asked ${agoWords(person.joinedAt, now) || "a while ago"}.` })), ask);
  };
  const column = ({ title, more, cards, total, empty }) => el("section", { className: "cr-board-col" },
    el("h2", {}, el("span", { textContent: title }), el("span", { className: "cr-board-n", textContent: String(total) })),
    cards.length ? el("ul", {}, ...cards.slice(0, more ? SHOWN : total), more && total > SHOWN ? el("li", { className: "cr-board-card cr-board-more" }, el("a", { href: more, textContent: `${total - SHOWN} more` })) : null) : el("p", { className: "cr-board-none", textContent: empty }));
  const stuckFirst = [...board.setup].sort((a, b) => Number(b.stuck) - Number(a.stuck));
  return el("div", { className: "cr-board" },
    column({ title: "On the waitlist", more: "#waitlist", total: waiting.length, cards: waiting.map(personCard), empty: "Everyone who asked has an invite." }),
    column({ title: "Setting up", more: "#setting-up", total: board.setup.length, cards: stuckFirst.map(shopCard), empty: "Nobody is setting up right now." }),
    column({ title: "Open, no sale yet", total: board.open.length, cards: board.open.map(shopCard), empty: "Every open shop has made a sale." }),
    column({ title: "First sale made", total: board.sold.length, cards: board.sold.map(shopCard), empty: "The next first sale shows here for 60 days." }));
}
