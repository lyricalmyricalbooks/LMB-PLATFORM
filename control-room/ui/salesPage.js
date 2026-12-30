// Money › Sales (control-room/salesMonths.js): what every shop sells through Colophon, month by month. This month beside
// the same days of the last one, a year of bars, then each shop. One currency at a time. Pure DOM through `el`.
import { blank, board, pair, picks, rows } from "./rows.js";
import { figureTile } from "./tiles.js";

const monthName = (month, style = "long") => new Date(`${month}-15T12:00:00Z`).toLocaleDateString("en", { month: style, timeZone: "UTC" });
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
const CODES = { CAD: "Canadian dollars", USD: "US dollars", EUR: "Euros", GBP: "Pounds" };

/** This month beside the same days of the last one, in words. */
export function besideLast({ now, before, last, words = (cents) => String(cents) }) {
  if (!before.cents && !now.cents) return `Nothing yet this month, and nothing by this day in ${last}.`;
  if (!before.cents) return `Nothing had sold by this day in ${last}.`;
  const change = Math.round(((now.cents - before.cents) / before.cents) * 100);
  return `${words(before.cents)} by this day in ${last}${Math.abs(change) < 1 ? ", about the same" : `, so ${change > 0 ? "up" : "down"} ${Math.abs(change)}%`}.`;
}

/** A shop's rows as a spreadsheet: one line a shop and month that has any. */
export const sheetOf = (view) => view.currencies.flatMap((part) => part.shops.flatMap((shop) => part.months.filter((m) => shop.months[m.month]?.orders).map((m) => [m.month, shop.name, shop.months[m.month].orders, (shop.months[m.month].cents / 100).toFixed(2), part.currency])));

export function createSalesPage({ el, api, host, moreSlot, moreMenu, downloadCsv, money, day, unread, waiting, openShop }) {
  let view = null;
  let code = null;
  let span = "now";

  async function open() {
    if (!view) host.replaceChildren(waiting());
    try { view = await api("GET", "/control/shop-sales"); draw(); } catch (failure) { unread(host, "What shops sold couldn’t be read", failure, open); }
  }

  function months(part) {
    const top = Math.max(1, ...part.months.map((m) => m.cents));
    const words = (m) => `${monthName(m.month)}: ${money(m.cents, part.currency)}, ${plural(m.orders, "order")}`;
    return board({ el }, { title: "Each month", className: "cr-billed", aside: `${money(part.months.reduce((n, m) => n + m.cents, 0), part.currency)} in a year` },
      el("div", { className: "cr-year", ariaHidden: "true" }, ...part.months.map((m) => el("div", { className: "cr-year-bar", title: words(m), dataset: { ...(m.cents ? {} : { empty: "" }), ...(m.month === view.month ? { now: "" } : {}) } },
        el("span", { className: "cr-year-space" }, el("i", { style: m.cents ? `height: ${Math.max(3, Math.round((m.cents / top) * 100))}%` : "" })), el("span", { textContent: monthName(m.month, "narrow") })))),
      el("table", { className: "rp-sr-only" }, el("caption", { textContent: "What shops sold each month" }), el("tbody", {}, ...part.months.map((m) => el("tr", {}, el("th", { scope: "row", textContent: monthName(m.month) }), el("td", { textContent: `${money(m.cents, part.currency)}, ${plural(m.orders, "order")} in ${plural(m.shops, "shop")}` }))))));
  }

  function shops(part) {
    const year = (shop) => Object.values(shop.months).reduce((sum, m) => ({ orders: sum.orders + m.orders, cents: sum.cents + m.cents }), { orders: 0, cents: 0 });
    const last = part.months.at(-2).month;
    const list = el("div", {});
    const fill = () => {
      const figure = (shop) => (span === "now" ? shop.now : span === "last" ? shop.last : year(shop));
      list.replaceChildren(rows({ el }, [...part.shops].map((shop) => ({ shop, sold: figure(shop) })).sort((a, b) => b.sold.cents - a.sold.cents || a.shop.name.localeCompare(b.shop.name)).map(({ shop, sold }) => ({
        shop: { name: shop.name, website: shop.website, off: shop.closed }, title: shop.name, open: () => openShop(shop.shopId), end: sold.orders ? money(sold.cents, part.currency) : null,
        sub: `${sold.orders ? plural(sold.orders, "order") : "No orders"}${span === "now" && shop.before.cents ? `. ${money(shop.before.cents, part.currency)} by this day in ${monthName(last)}` : sold.orders ? `, about ${money(Math.round(sold.cents / sold.orders), part.currency)} each` : ""}${shop.closed ? ". Closed" : ""}`,
      })), { label: "What each shop sold", shown: 20 }));
    };
    fill();
    return board({ el }, { title: "By shop", aside: picks({ el }, [{ id: "now", words: "This month" }, { id: "last", words: monthName(last) }, { id: "year", words: "A year" }], span, (id) => { span = id; fill(); }, "Which time") }, list);
  }

  function draw() {
    const sold = view.currencies.some((part) => part.months.some((m) => m.orders));
    moreSlot.replaceChildren(...(sold ? [moreMenu("sales", [{ words: "Download as a spreadsheet", run: () => downloadCsv(`colophon-shop-sales-${view.month}.csv`, ["Month", "Shop", "Orders", "Sold", "Currency"], sheetOf(view)) }], { dots: true })] : []));
    if (!sold) return host.replaceChildren(blank({ el }, { art: "till", tint: "mint", title: "No shop has sold anything yet", words: "Every order in every shop is added up here each night, on the website and at fairs." }));
    const part = view.currencies.find((one) => one.currency === code) ?? view.currencies[0];
    const now = part.months.at(-1);
    const last = monthName(part.months.at(-2).month);
    host.replaceChildren(...[
      view.currencies.length > 1 ? picks({ el }, view.currencies.map((one) => ({ id: one.currency, words: CODES[one.currency] ?? one.currency, n: one.shops.length })), part.currency, (id) => { code = id; draw(); }, "Which currency") : null,
      pair({ el }, "narrow-first", figureTile({ el }, { title: `Sold in ${monthName(now.month)}`, tint: "mint", figure: money(now.cents, part.currency), lead: besideLast({ now, before: part.before, last, words: (cents) => money(cents, part.currency) }) },
        el("p", { className: "cr-board-lead", textContent: now.orders ? `${plural(now.orders, "order")} in ${plural(now.shops, "shop")}, about ${money(Math.round(now.cents / now.orders), part.currency)} each.` : "" })), months(part)),
      shops(part),
      el("p", { className: "cr-foot-note", textContent: `What shoppers paid, before any money back. Counted each night${view.countedAt ? `, last on ${day(view.countedAt)}` : ""}. Test shops are left out.${view.waiting ? ` ${plural(view.waiting, "shop")} will be counted tonight.` : ""}` }),
    ].filter(Boolean));
  }
  return { open };
}
