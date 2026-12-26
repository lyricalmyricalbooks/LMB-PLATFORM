// What the shop helper can look up for itself while it works on a question (overnight round, step 2, 23 December 2026).
// The AI names a look-up and its dates; this file reads the shop and does every sum, comparison and ordering, so the AI
// only has to read figures out. Nothing here changes the shop, and nothing about a customer is ever in a result: no
// name, contact detail, note, address or review text. Customers are counted, never listed.
//
//   LOOK_RULES                    -> how to ask for one, part of what the AI is told
//   createShopLookups({ db, now }).run(look) -> { label, result }   (`label`: what the owner reads under the answer)
"use strict";
const { shopDate } = require("./shared/preorder");
const { moneyKept, visitName } = require("./shared/bookingTimes");
const { LINK_PLACES, LINK_RESULT_DAYS, isLinkCardId } = require("./shared/linkPage");

const KINDS = ["sales", "codes", "customers", "margins", "stock_history", "reviews", "past_bookings", "results", "orders", "link_page"];
const GROUPS = ["none", "product", "day", "week", "month", "weekday", "code", "country"];
const MAX_READ = 3000;
const MAX_ROWS = 25;
const MAX_PRODUCTS = 2000;
const DAY_MS = 86400000;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const LOOK_RULES = `Looking things up: when a question needs figures that aren't already given, use kind "look" and put up to 3 look-ups in looks. The shop answers with the figures, then you answer the owner. Give dates as YYYY-MM-DD. from and to are both included. A field a look-up doesn't use is "".
- "sales": paid orders between from and to: orders, money (after refunds), itemsSold, averageOrder, discountsGiven, and refunds given on orders from those days. productId for one product only. groupBy splits it by ${GROUPS.slice(1).map((g) => `"${g}"`).join(", ")}, or "none". To compare two periods, give the earlier one in compareFrom and compareTo: the difference comes back worked out.
- "codes": what each discount code brought in between from and to, best first, and whether it still works.
- "customers": how many people ordered between from and to, and how many were new or had bought before. Never who: to show who, use customer.show under What else you can do.
- "margins": what each product costs, sells for and earns, least earned first. productId for one.
- "stock_history": how a product's stock was changed by hand between from and to, and why. productId is needed.
- "reviews": how many reviews each product has, their average, and how many wait for approval.
- "results": what each sale, new price and discount code made here did: what sold since, against the same number of days before; and what new words on Google brought. For "did it work?". No dates needed.
- "past_bookings": visits between from and to, money kept, no-shows and cancellations, by service and by team member.
- "orders": one order or the ones still to send, never who ordered (to show one whole order, use order.show). find is an order's number ("LM-1042", or its last digits), "waiting" (paid and not sent yet, longest first, with everything to pack added up), "refunded" or "latest". from and to are only needed with "refunded" and "latest".
- "link_page": visits, taps by card and where visitors came from for the link page (/links). Optional from and to (defaults to the last 28 days).
Don't look up what is already given (products, prices, stock, the last 7, 30 and 90 days, coming bookings). Never add, subtract or compare figures yourself: ask for the look-up that does it. A month still under way is only counted up to today, so say so when you compare it.`;

const cents = (value) => Math.round((Number(value) || 0) * 100) / 100;
const share = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : null);
const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(value);
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const weekdayOf = (day) => WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()];
const mondayOf = (day) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));
const dayWords = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** "November 2026" for a whole month, else the two days. */
function period(from, to) {
  if (from.endsWith("-01") && addDays(to, 1) === addDays(from, 32).slice(0, 8) + "01") return new Date(`${from}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return from === to ? dayWords(from) : `${dayWords(from)} to ${dayWords(to)}`;
}

/** Money given back on an order. Without the card's own total, the refund is read in cents. */
function refundOf(order) {
  const total = Number(order.total) || 0, minor = Number(order.refundedAmountMinor) || 0, expected = Number(order.expectedAmountMinor) || 0;
  if (order.paymentStatus === "refunded") return total;
  if (minor <= 0 || total <= 0) return 0;
  return Math.min(total, expected > 0 ? (total * minor) / expected : minor / 100);
}
const isReal = (order) => order.isTest !== true;
/** The same orders Overview counts: paid ones. One refunded in full is a refund, not a sale. */
const isSale = (order) => isReal(order) && order.paymentStatus === "paid";
/** Typed by a customer, so only a real two-letter code is ever passed on. */
const countryOf = (order) => { const c = String(order.customer?.address?.country || "").trim().toUpperCase(); return /^[A-Z]{2}$/.test(c) ? c : "other or not given"; };
const codeOf = (order) => String(order.appliedDiscount?.code || "").slice(0, 40);

/** Orders as figures. `only`: one product's id, or several; then money is what they were sold for, before discounts. */
function sum(orders, only) {
  const wanted = only?.length ? new Set([only].flat()) : null;
  const sales = orders.filter(isSale), back = orders.filter((o) => isReal(o) && refundOf(o) > 0);
  const items = sales.flatMap((o) => (o.items || []).filter((i) => !wanted || wanted.has(i.id)));
  const units = items.reduce((n, i) => n + (Number(i.quantity) || 1), 0);
  if (wanted) {
    const mine = sales.filter((o) => (o.items || []).some((i) => wanted.has(i.id)));
    return { orders: mine.length, itemsSold: units, moneyBeforeDiscounts: cents(items.reduce((n, i) => n + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0)) };
  }
  const money = cents(sales.reduce((n, o) => n + (Number(o.total) || 0) - refundOf(o), 0));
  return {
    orders: sales.length, money, itemsSold: units, averageOrder: sales.length ? cents(money / sales.length) : 0,
    discountsGiven: cents(sales.reduce((n, o) => n + (Number(o.discount) || 0), 0)),
    // Counted on the day of the order: that is the day the sale leaves.
    refunds: { orders: back.length, money: cents(back.reduce((n, o) => n + refundOf(o), 0)) },
  };
}

class CantLook extends Error {}
const cant = (message) => { throw new CantLook(message); };

function createShopLookups({ db, now = () => new Date() }) {
  const today = () => shopDate(now());
  // One question often asks about the same orders twice.
  const read = new Map();
  const once = (key, load) => { if (!read.has(key)) read.set(key, load()); return read.get(key); };

  function dates(from, to) {
    if (!isDay(from) || !isDay(to)) cant("Give from and to as YYYY-MM-DD.");
    if (from > to) cant("from is after to.");
    return { from, to: to > today() ? (from > today() ? cant("Those days haven't happened yet.") : today()) : to };
  }

  /** Records by their own time between two of the shop's days. A day more is read each side: the shop's day isn't UTC's. */
  const between = (collection, field, from, to) => once(`${collection}|${from}|${to}`, async () => {
    const snap = await db.collection(collection).where(field, ">=", addDays(from, -1)).where(field, "<", addDays(to, 2)).orderBy(field, "desc").limit(MAX_READ).get();
    const rows = snap.docs.map((d) => ({ ...d.data(), id: d.id })).map((r) => ({ ...r, day: shopDate(new Date(r[field])) })).filter((r) => r.day >= from && r.day <= to);
    return { rows, cut: snap.docs.length === MAX_READ };
  });
  const titles = () => once("titles", async () => new Map((await db.collection("books").limit(MAX_PRODUCTS).get()).docs.map((d) => [d.id, d.data()])));
  const nameOf = (books, id) => String(books.get(id)?.title || "A product no longer in the shop").slice(0, 120);
  const cutNote = (cut) => (cut ? { note: `Counted from the latest ${MAX_READ} records in those days only.` } : {});

  async function groups(orders, by, productId) {
    if (by === "product") {
      const books = await titles(), rows = new Map();
      for (const item of orders.filter(isSale).flatMap((o) => o.items || [])) {
        if (productId && item.id !== productId) continue;
        const row = rows.get(item.id) || { product: nameOf(books, item.id), itemsSold: 0, moneyBeforeDiscounts: 0 };
        row.itemsSold += Number(item.quantity) || 1;
        row.moneyBeforeDiscounts = cents(row.moneyBeforeDiscounts + (Number(item.price) || 0) * (Number(item.quantity) || 1));
        rows.set(item.id, row);
      }
      return [...rows.values()].sort((a, b) => b.itemsSold - a.itemsSold || b.moneyBeforeDiscounts - a.moneyBeforeDiscounts);
    }
    const key = {
      day: (o) => o.day, week: (o) => `week of ${mondayOf(o.day)}`, month: (o) => o.day.slice(0, 7), weekday: (o) => weekdayOf(o.day),
      code: (o) => codeOf(o) || "no code", country: (o) => countryOf(o),
    }[by];
    const rows = new Map();
    for (const order of orders) rows.set(key(order), [...(rows.get(key(order)) || []), order]);
    const out = [...rows].map(([name, list]) => { const { orders: count, money, itemsSold } = sum(list, productId); return { [by]: name, orders: count, ...(productId ? {} : { money }), itemsSold }; }).filter((r) => r.orders);
    return ["day", "week", "month"].includes(by) ? out.sort((a, b) => String(a[by]).localeCompare(String(b[by]))) : out.sort((a, b) => (b.money ?? b.itemsSold) - (a.money ?? a.itemsSold));
  }

  const LOOKS = {
    async sales({ from, to, productId, groupBy, compareFrom, compareTo }) {
      const span = dates(from, to);
      if (productId && !isId(productId)) cant("There's no such product.");
      const books = productId ? await titles() : null;
      if (productId && !books.has(productId)) cant("There's no such product.");
      const { rows, cut } = await between("orders", "createdAt", span.from, span.to);
      const result = { ...span, ...(productId ? { product: nameOf(books, productId) } : {}), ...sum(rows, productId), ...cutNote(cut) };
      if (GROUPS.includes(groupBy) && groupBy !== "none") {
        const split = await groups(rows, groupBy, productId);
        result.split = split.slice(0, groupBy === "day" ? 62 : MAX_ROWS);
        if (split.length > result.split.length) result.notShown = split.length - result.split.length;
      }
      let label = `sales, ${period(span.from, span.to)}${productId ? `, ${result.product}` : ""}`;
      if (compareFrom && compareTo) {
        const then = dates(compareFrom, compareTo);
        const old = await between("orders", "createdAt", then.from, then.to);
        const before = sum(old.rows, productId);
        const measure = productId ? "itemsSold" : "money";
        const moved = cents(result[measure] - before[measure]);
        result.comparedWith = { ...then, ...before, ...cutNote(old.cut) };
        result.change = { of: measure, difference: moved, percent: share(moved, before[measure]), direction: moved > 0 ? "up" : moved < 0 ? "down" : "the same" };
        label += ` and ${period(then.from, then.to)}`;
      }
      return { label, result };
    },

    async codes({ from, to }) {
      const span = dates(from, to);
      const [{ rows, cut }, snap] = await Promise.all([between("orders", "createdAt", span.from, span.to), db.collection("discounts").limit(300).get()]);
      const used = new Map();
      for (const order of rows.filter(isSale)) if (codeOf(order)) used.set(codeOf(order).toUpperCase(), [...(used.get(codeOf(order).toUpperCase()) || []), order]);
      const known = new Map(snap.docs.map((d) => d.data()).filter((d) => d.code && !d.madeFor).map((d) => [String(d.code).toUpperCase().slice(0, 40), d]));
      const works = (d) => (!d ? "deleted since" : d.isActive === false ? "switched off" : d.expiryDate && String(d.expiryDate).slice(0, 10) < today() ? "ended" : d.startDate && String(d.startDate).slice(0, 10) > today() ? "not started" : d.usageLimit && Number(d.usageCount) >= Number(d.usageLimit) ? "used up" : "working");
      const list = [...new Set([...known.keys(), ...used.keys()])].map((code) => {
        const { orders, money, discountsGiven } = sum(used.get(code) || []);
        return { code, orders, money, discountsGiven, now: works(known.get(code)) };
      }).sort((a, b) => b.money - a.money || b.orders - a.orders || a.code.localeCompare(b.code));
      return { label: `discount codes, ${period(span.from, span.to)}`, result: { ...span, codes: list.slice(0, MAX_ROWS), ...(list.length > MAX_ROWS ? { notShown: list.length - MAX_ROWS } : {}), ...cutNote(cut) } };
    },

    async customers({ from, to }) {
      const span = dates(from, to);
      const { rows, cut } = await between("orders", "createdAt", span.from, span.to);
      const earlier = await once(`before|${span.from}`, () => db.collection("orders").where("createdAt", "<", addDays(span.from, 1)).orderBy("createdAt", "desc").limit(MAX_READ).get());
      const who = (o) => String(o.customer?.email || "").trim().toLowerCase();
      const known = new Set(earlier.docs.map((d) => d.data()).filter((o) => isSale(o) && shopDate(new Date(o.createdAt)) < span.from).map(who));
      const orders = rows.filter(isSale), people = new Map();
      for (const order of orders) if (who(order)) people.set(who(order), (people.get(who(order)) || 0) + 1);
      const returning = [...people.keys()].filter((p) => known.has(p)).length;
      return {
        label: `how many customers, ${period(span.from, span.to)}`,
        result: { ...span, people: people.size, new: people.size - returning, boughtBefore: returning, orderedMoreThanOnce: [...people.values()].filter((n) => n > 1).length, ordersWithNoEmail: orders.filter((o) => !who(o)).length, ...cutNote(cut || earlier.docs.length === MAX_READ) },
      };
    },

    async margins({ productId }) {
      const [books, costs] = await Promise.all([titles(), db.collection("inventoryCosts").limit(MAX_PRODUCTS).get()]);
      const cost = new Map(costs.docs.map((d) => [d.id, Number(d.data().costPrice)]));
      const wanted = [...books].filter(([id, b]) => (!productId || id === productId) && b.status !== "archived" && b.productType !== "giftCard");
      if (productId && !wanted.length) cant("There's no such product.");
      const rows = [], none = [];
      for (const [id, b] of wanted) {
        const sells = cents(b.isOnSale && Number(b.salePrice) > 0 ? b.salePrice : b.retailPrice);
        if (!(cost.get(id) > 0)) { none.push(nameOf(books, id)); continue; }
        if (!(sells > 0)) continue;
        const earns = cents(sells - cost.get(id));
        rows.push({ product: nameOf(books, id), sellsFor: sells, ...(b.isOnSale ? { onSale: true } : {}), costs: cents(cost.get(id)), earns, percentOfPrice: share(earns, sells) });
      }
      rows.sort((a, b) => a.earns - b.earns);
      return {
        label: productId ? `cost and price of ${nameOf(books, productId)}` : "costs and prices",
        result: { products: rows.slice(0, MAX_ROWS), ...(rows.length > MAX_ROWS ? { mostEarned: rows.slice(-5).reverse(), notShown: rows.length - MAX_ROWS } : {}), noCostEntered: none.length, ...(none.length ? { noCostExamples: none.slice(0, 10) } : {}), means: "Before fees, tax and shipping. A size or colour with its own price isn't counted." },
      };
    },

    async stock_history({ productId, from, to }) {
      const span = dates(from, to), books = await titles();
      if (!isId(productId) || !books.has(productId)) cant("Say which product.");
      const snap = await db.collection("inventoryLog").where("bookId", "==", productId).orderBy("at", "desc").limit(200).get();
      const rows = snap.docs.map((d) => d.data()).map((r) => ({ day: shopDate(new Date(r.at)), was: r.from, became: r.to, changedBy: r.delta, reason: String(r.reason || "").slice(0, 40), ...(r.edition ? { size: String(r.edition).slice(0, 60) } : {}) })).filter((r) => r.day >= span.from && r.day <= span.to);
      return { label: `stock changes of ${nameOf(books, productId)}`, result: { ...span, product: nameOf(books, productId), changes: rows.slice(0, 40), added: rows.reduce((n, r) => n + Math.max(0, Number(r.changedBy) || 0), 0), takenAway: rows.reduce((n, r) => n - Math.min(0, Number(r.changedBy) || 0), 0), means: "Changes made by hand. Sales aren't in this list." } };
    },

    async reviews({ productId }) {
      const [books, snap] = await Promise.all([titles(), db.collection("reviews").limit(MAX_READ).get()]);
      const rows = new Map();
      let waiting = 0;
      for (const r of snap.docs.map((d) => d.data())) {
        if (r.status === "pending") waiting += 1;
        if (r.status !== "approved" || (productId && r.bookId !== productId) || !(Number(r.rating) > 0)) continue;
        const row = rows.get(r.bookId) || { product: nameOf(books, r.bookId), reviews: 0, stars: 0 };
        row.reviews += 1; row.stars += Number(r.rating);
        rows.set(r.bookId, row);
      }
      const list = [...rows.values()].map(({ stars, ...row }) => ({ ...row, average: Math.round((stars / row.reviews) * 10) / 10 })).sort((a, b) => b.average - a.average || b.reviews - a.reviews);
      return { label: "review scores", result: { products: list.slice(0, MAX_ROWS), ...(list.length > MAX_ROWS ? { notShown: list.length - MAX_ROWS } : {}), waitingForApproval: waiting } };
    },

    async orders({ find, from, to }) {
      const where = { shipped: "sent", out_for_delivery: "out for delivery", delivered: "delivered", collected: "collected" };
      const row = (o, id) => {
        const gave = refundOf(o), days = Math.max(0, Math.floor((now().getTime() - Date.parse(o.createdAt || "")) / DAY_MS));
        const standing = o.status === "cancelled" ? "cancelled" : o.paymentStatus === "refunded" ? "refunded" : o.paymentStatus === "refund_pending" ? "being refunded" : o.paymentStatus !== "paid" ? "not paid" : where[o.fulfillmentStatus] || (o.status === "completed" ? "done" : "paid, still to send");
        return {
          order: String(o.orderId || id).slice(0, 60), placed: shopDate(new Date(o.createdAt)), standing, ...(standing === "paid, still to send" ? { daysWaiting: days } : {}),
          total: cents(o.total), ...(gave ? { givenBack: cents(gave) } : {}), ...(o.checkoutCurrency ? { paidIn: String(o.checkoutCurrency).slice(0, 3) } : {}),
          items: (o.items || []).slice(0, 20).map((i) => ({ product: String(i.title || "").slice(0, 120), ...(i.variantName ? { size: String(i.variantName).slice(0, 60) } : {}), quantity: Number(i.quantity) || 1 })),
          ...((o.fulfillment?.method || o.fulfillmentSelection?.method) === "pickup" ? { pickUp: true } : {}),
        };
      };
      const said = String(find || "waiting").toLowerCase();
      if (said === "waiting") {
        const snap = await once("latest", () => db.collection("orders").orderBy("createdAt", "desc").limit(MAX_READ).get());
        const list = snap.docs.map((d) => ({ id: d.id, o: d.data() })).filter(({ o }) => isSale(o) && !where[o.fulfillmentStatus] && !["completed", "cancelled"].includes(o.status)).reverse().map(({ id, o }) => row(o, id));
        const pack = new Map();
        for (const i of list.flatMap((o) => o.items)) { const key = `${i.product}|${i.size || ""}`; pack.set(key, { ...i, quantity: (pack.get(key)?.quantity || 0) + i.quantity }); }
        return { label: "orders still to send", result: { waiting: list.length, waitingOver3Days: list.filter((o) => o.daysWaiting > 3).length, waitingOver7Days: list.filter((o) => o.daysWaiting > 7).length, orders: list.slice(0, MAX_ROWS), ...(list.length > MAX_ROWS ? { notShown: list.length - MAX_ROWS } : {}), toPack: [...pack.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 40) } };
      }
      if (said === "refunded" || said === "latest") {
        const span = dates(from, to), { rows, cut } = await between("orders", "createdAt", span.from, span.to);
        const list = rows.filter((o) => isReal(o) && (said === "latest" ? o.paymentStatus === "paid" || o.paymentStatus === "refunded" : refundOf(o) > 0)).map((o) => row(o, o.id));
        return { label: `${said === "latest" ? "orders" : "refunded orders"}, ${period(span.from, span.to)}`, result: { ...span, found: list.length, orders: list.slice(0, MAX_ROWS), ...(list.length > MAX_ROWS ? { notShown: list.length - MAX_ROWS } : {}), ...cutNote(cut) } };
      }
      try {
        const { id, order } = await require("./shopDo/orders").findOrder({ db, get: (ref) => ref.get() }, find);
        return { label: `order ${String(order.orderId || id).slice(0, 60)}`, result: row(order, id) };
      } catch (error) { if (error?.constructor?.name !== "Refused") throw error; return cant(error.message); }
    },

    async results() {
      const [made, words] = await Promise.all([require("./shopResults").createShopResults({ db, now }).all(), require("./searchLook").createSearchLook({ db, now }).all()]);
      const changes = [...made, ...words];
      return { label: "what your sales, prices, codes and Google words did", result: { changes, ...(changes.length ? {} : { note: "No sale, price, code or Google words were changed here in the last few months, or it is too soon to say." }) } };
    },

    async past_bookings({ from, to }) {
      const span = dates(from, to);
      const { rows, cut } = await between("bookings", "start", span.from, span.to);
      const total = { visits: 0, moneyKept: 0, noShows: 0, cancelled: 0 }, service = {}, team = {};
      for (const b of rows.filter((r) => Date.parse(r.start) <= now().getTime())) {
        if (b.status === "cancelled") { total.cancelled += 1; continue; }
        if (b.status !== "confirmed") continue;
        if (b.noShow) { total.noShows += 1; continue; }
        const money = moneyKept(b) / 100;
        total.visits += 1; total.moneyKept = cents(total.moneyKept + money);
        for (const [group, name] of [[service, visitName(b) || "A booking"], [team, b.staffName]]) {
          if (!name) continue;
          const row = (group[String(name).slice(0, 80)] ||= { visits: 0, moneyKept: 0 });
          row.visits += 1; row.moneyKept = cents(row.moneyKept + money);
        }
      }
      return { label: `past bookings, ${period(span.from, span.to)}`, result: { ...span, ...total, byService: service, byTeamMember: team, ...cutNote(cut) } };
    },

    async link_page({ from, to, days }) {
      let span;
      if (from || to) {
        span = dates(from, to);
      } else {
        const n = days ? Number(days) : LINK_RESULT_DAYS;
        if (!Number.isInteger(n) || n < 1 || n > 90) cant("Give days as a whole number from 1 to 90.");
        span = { from: addDays(today(), -(n - 1)), to: today() };
      }
      const snap = await db.collection("linkPageStats").where("day", ">=", span.from).limit(400).get();
      let visits = 0, taps = 0;
      const tapsByCard = {}, places = {};
      for (const doc of snap.docs) {
        const row = doc.data() || {};
        const d = String(row.day || doc.id);
        if (d < span.from || d > span.to) continue;
        visits += Math.max(0, Math.round(Number(row.visits) || 0));
        taps += Math.max(0, Math.round(Number(row.taps) || 0));
        for (const [cardId, count] of Object.entries(row.cards || {})) {
          if (!isLinkCardId(cardId)) continue;
          const v = Math.max(0, Math.round(Number(count) || 0));
          if (v > 0) tapsByCard[cardId] = (tapsByCard[cardId] || 0) + v;
        }
        for (const [place, count] of Object.entries(row.places || {})) {
          if (!Object.hasOwn(LINK_PLACES, place)) continue;
          const v = Math.max(0, Math.round(Number(count) || 0));
          if (v > 0) places[place] = (places[place] || 0) + v;
        }
      }
      return {
        label: `link page, ${period(span.from, span.to)}`,
        result: { ...span, visits, taps, tapsByCard, places },
      };
    },
  };

  /** One look-up. What can't be looked up comes back as words the AI can act on, never as an error. */
  async function run(look = {}) {
    const wanted = look?.what || look?.kind;
    const kind = KINDS.includes(wanted) ? wanted : "";
    if (!kind) return { label: "", result: { problem: "There's no such look-up." } };
    const field = (name) => String(look[name] ?? "").trim().slice(0, 128);
    const args = Object.fromEntries(["from", "to", "compareFrom", "compareTo", "productId", "groupBy", "find", "days"].map((name) => [name, field(name)]));
    try { return await LOOKS[kind](args); }
    catch (error) {
      if (error instanceof CantLook) return { label: "", result: { problem: error.message } };
      console.error("The helper could not look up", kind, error);
      return { label: "", result: { problem: "That couldn't be read just now. Say so." } };
    }
  }
  return { run };
}

module.exports = { createShopLookups, sum, addDays, LOOK_RULES, KINDS, GROUPS };
