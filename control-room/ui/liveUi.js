// Live (control-room/live.js): orders as they are paid, on a dark screen that can stay open on a wall, and the small tile
// with today's orders on Today. Totals never include a test shop's practice orders; those only show in the list.
import { shopPicture } from "../shopPicture.js";

const HOUR = 3_600_000;

/** What the screen says, worked out from the orders: the counts, each currency's total, each hour, and who sold. */
export function dayOf({ sales, shops, lastWeek = null, midnight, now }) {
  const real = sales.filter((sale) => !sale.practice);
  const totals = {};
  const byShop = new Map();
  const hours = Array.from({ length: Math.max(1, Math.min(25, Math.floor((now - midnight) / HOUR) + 1)) }, () => 0);
  for (const sale of real) {
    totals[sale.currency] = (totals[sale.currency] ?? 0) + sale.cents;
    byShop.set(sale.shopId, (byShop.get(sale.shopId) ?? 0) + 1);
    const hour = Math.floor((Date.parse(sale.at) - midnight) / HOUR);
    if (hour >= 0 && hour < hours.length) hours[hour] += 1;
  }
  const mine = shops.filter((shop) => !shop.testShop);
  const row = (mine.length ? mine : shops).filter((shop) => shop.live).map((shop) => ({ ...shop, orders: byShop.get(shop.shopId) ?? 0 }))
    .sort((a, b) => b.orders - a.orders || Number(b.down) - Number(a.down) || a.name.localeCompare(b.name));
  return { count: real.length, totals, hours, byShop, row, last: sales.at(-1) ?? null, lastWeek };
}

/** "9 more than this time last Thursday", or nothing when there was nothing to compare with. */
export function thanLastWeek(count, lastWeek, now) {
  if (!lastWeek) return "";
  const day = new Date(now).toLocaleDateString("en", { weekday: "long" });
  const n = count - lastWeek;
  return n === 0 ? `The same as this time last ${day}` : `${Math.abs(n)} ${n > 0 ? "more" : "fewer"} than this time last ${day}`;
}
export const agoShort = (at, now) => {
  const min = Math.max(0, Math.floor((now - Date.parse(at)) / 60_000));
  return min < 1 ? "just now" : min < 60 ? `${min} minute${min === 1 ? "" : "s"} ago` : `${Math.floor(min / 60)} hour${min < 120 ? "" : "s"} ago`;
};
export const ordinal = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const sums = (totals, money, cut = false) => Object.entries(totals).sort(([a], [b]) => a.localeCompare(b)).map(([code, cents]) => (cut ? money(cents, code).replace(/\.\d\d$/, "") : money(cents, code))).join(" and ");
const hourWords = (midnight, i) => new Date(midnight + i * HOUR).toLocaleTimeString([], { hour: "numeric" });

const bars = ({ el }, { hours, midnight }) => {
  const top = Math.max(1, ...hours);
  return [
    el("span", { className: "cr-growth-bars", role: "img", ariaLabel: `Orders each hour: ${hours.map((n, i) => (n ? `${hourWords(midnight, i)} ${n}` : "")).filter(Boolean).join(", ") || "none yet"}` },
      ...hours.map((n, i) => el("i", { title: `${hourWords(midnight, i)}: ${n}`, style: `height: ${n ? Math.max(8, Math.round((n / top) * 100)) : 3}%` }))),
    el("span", { className: "cr-growth-axis", ariaHidden: "true" }, el("span", { textContent: "Midnight" }), el("span", { textContent: "Now" })),
  ];
};

/** Today's tile: the same numbers, small. It opens Live. */
export function renderDayTile({ el, day, midnight, now, money }) {
  const from = [...day.byShop.keys()].length;
  return el("a", { className: "cr-tile cr-ready cr-day-tile", href: "#live" },
    el("h2", {}, "Card orders so far today", el("span", { className: "cr-day-live" }, el("i", { ariaHidden: "true" }), "Live")),
    el("p", { className: "cr-figure", textContent: String(day.count) }),
    el("p", { className: "cr-growth-foot", textContent: day.count ? `${sums(day.totals, money, true)} from ${from} shop${from === 1 ? "" : "s"}` : "The first one shows here the moment it’s paid." }),
    thanLastWeek(day.count, day.lastWeek, now) ? el("p", { className: "cr-growth-foot", textContent: thanLastWeek(day.count, day.lastWeek, now) }) : null,
    ...(day.count ? bars({ el }, { hours: day.hours, midnight }) : []));
}

/** The whole screen. `fresh` is the id of an order that has only just come in. */
export function renderLive({ el, day, sales, shops, midnight, now, money, fresh = null, problem = "" }) {
  const shopOf = new Map(shops.map((shop) => [shop.shopId, shop]));
  const nameOf = (sale) => shopOf.get(sale.shopId)?.name ?? "A shop";
  const picture = (shop, size = "") => shopPicture({ name: shop?.name ?? "", website: shop?.website, off: shop?.down, size });
  const { last } = day;
  const lastShop = last ? shopOf.get(last.shopId) : day.row[0];
  const nth = last && !last.practice ? day.byShop.get(last.shopId) : 0;
  const than = thanLastWeek(day.count, day.lastWeek, now);
  const list = [...sales].reverse().slice(1, 8);
  return [
    el("div", { className: "cr-live-count" },
      el("p", { className: "cr-live-label", textContent: "Card orders today" }),
      el("p", { className: "cr-live-number", ariaLive: "polite", dataset: String(day.count).length > 3 ? { long: "" } : {}, textContent: String(day.count) }),
      el("p", { className: "cr-live-sum", textContent: day.count ? sums(day.totals, money, true) : "Nothing yet today" }),
      than ? el("p", { className: "cr-live-than", textContent: than }) : null,
      problem ? el("p", { className: "cr-live-than", role: "status", textContent: problem }) : null,
      el("div", { className: "cr-live-hours" }, ...bars({ el }, { hours: day.hours, midnight }))),
    el("div", { className: "cr-live-last", dataset: fresh && fresh === last?.id ? { fresh: "" } : {} },
      picture(lastShop, "live"),
      last ? el("div", { className: "cr-live-sold" },
        el("h2", { textContent: Date.parse(last.at) > now - 90_000 ? `${nameOf(last)} just sold` : `${nameOf(last)} sold ${agoShort(last.at, now)}` }),
        el("p", { textContent: last.practice ? "A practice order in a test shop" : nth === 1 ? "Its first order today" : `Its ${ordinal(nth)} order today` }),
        el("b", { textContent: money(last.cents, last.currency) }))
        : el("div", { className: "cr-live-sold", dataset: { quiet: "" } }, el("h2", { textContent: "Waiting for today’s first order" }), el("p", { textContent: "It shows here the moment a card payment goes through, with the shop’s website and the amount." }))),
    el("div", { className: "cr-live-latest" },
      el("p", { className: "cr-live-label", textContent: "Before that" }),
      list.length ? el("ul", {}, ...list.map((sale) => el("li", {}, picture(shopOf.get(sale.shopId)),
        el("div", {}, el("b", { textContent: nameOf(sale) }), el("span", { textContent: `${sale.practice ? "Practice, " : ""}${agoShort(sale.at, now)}` })),
        el("b", { textContent: money(sale.cents, sale.currency) })))) : el("p", { className: "cr-live-none", textContent: "Nothing else today." })),
    el("ul", { className: "cr-live-row", ariaLabel: "Your shops today" }, ...day.row.slice(0, 11).map((shop) => el("li", { dataset: { ...(shop.orders ? {} : { none: "" }), ...(shop.down ? { down: "" } : {}), ...(last?.shopId === shop.shopId ? { last: "" } : {}) } },
      picture(shop), el("span", { className: "rp-sr-only", textContent: `${shop.name}: ` }), el("b", { textContent: shop.down ? "Down" : String(shop.orders) })))),
  ];
}
