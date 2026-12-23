// Did it work? (overnight round, step 4, 23 December 2026.) Two weeks after a sale, a new price or a code the owner said
// yes to, what sold is set beside the two weeks before. Ordinary sums over the shop's own orders: no AI is asked, and
// only counts and money leave the orders.
//
//   createShopResults({ db, now }) -> { list() what is finished, as morning items; all() every recent one, for the chat }
"use strict";
const { shopDate } = require("./shared/preorder");
const { sum, addDays } = require("./shopLookups");

const DAYS = 14;
/** How long a finished result is offered, and how far back a yes is looked for (a sale can be set up well ahead). */
const SHOWN_DAYS = 14;
const LOOK_BACK_DAYS = 120;
const MAX_READ = 3000;
const MAX_SHOWN = 2;
/** Fewer sales than this say little either way. */
const FEW = 8;
const WATCHED = ["sale.start", "discount.create", "product.update"];
const PRICES = ["price", "retailPrice"];

const money = (value) => `$${Number(value).toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2, maximumFractionDigits: 2 })}`;
const names = (list) => (list.length > 2 ? `${list[0]} and ${list.length - 1} more` : list.join(" and "));
const between = (orders, from, to) => orders.filter((o) => o.day >= from && o.day <= to);
const daysFrom = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);

/** What to watch in a change that was made, or null: { kind, name, ids | code, start }. */
function watched(change) {
  if (!WATCHED.includes(change.action) || !["done", "partly"].includes(change.status) || !change.appliedAt) return null;
  const made = shopDate(new Date(change.appliedAt));
  const later = (day) => (/^\d{4}-\d{2}-\d{2}/.test(day || "") && day.slice(0, 10) > made ? day.slice(0, 10) : made);
  if (change.action === "discount.create") {
    const data = change.make?.data || {};
    return data.code ? { kind: "code", name: data.code, code: String(data.code).toUpperCase(), start: later(data.startDate) } : null;
  }
  const applied = (change.lines || []).filter((_, i) => !change.applied || change.applied.includes(i));
  const lines = change.action === "sale.start" ? applied : applied.filter((l) => PRICES.includes(l.field));
  if (!lines.length) return null;
  const ids = [...new Set(lines.map((l) => l.productId))];
  // "Mug, Large" is a size: only the product's own name is wanted.
  const title = (id) => { const l = lines.find((x) => x.productId === id); return l.variantId ? String(l.product).replace(/, [^,]*$/, "") : l.product; };
  const start = change.action === "sale.start" ? later(lines.find((l) => l.field === "saleStartsAt")?.to) : made;
  return { kind: change.action === "sale.start" ? "sale" : "price", name: names(ids.map(title)), ids, start };
}

/** The figures either side of the first day. `days` is fewer than 14 while it is still running. */
function compare(what, orders, today, books) {
  const days = Math.min(DAYS, daysFrom(what.start, today));
  if (days < 1) return null;
  const after = between(orders, what.start, addDays(what.start, days - 1));
  if (what.kind === "code") {
    const { orders: count, money: brought, discountsGiven } = sum(after.filter((o) => String(o.appliedDiscount?.code || "").toUpperCase() === what.code));
    return { days, orders: count, money: brought, discountsGiven };
  }
  const now = sum(after, what.ids);
  const from = addDays(what.start, -days);
  // Added to the shop after the time before began: there is nothing fair to compare with.
  const isNew = what.ids.some((id) => shopDate(new Date(books.get(id)?.createdAt || 0)) > from);
  const then = isNew ? null : sum(between(orders, from, addDays(what.start, -1)), what.ids);
  return { days, sold: now.itemsSold, money: now.moneyBeforeDiscounts, ...(then ? { soldBefore: then.itemsSold, moneyBefore: then.moneyBeforeDiscounts } : { newProduct: true }) };
}

/** The two lines the owner reads, or null when there is nothing fair to say. */
function words(what, r) {
  if (what.kind === "code") {
    if (!r.orders) return { title: `Nobody has used the code ${what.name}`, why: "Two weeks in. It may need telling people about." };
    return { title: `The code ${what.name} brought in ${r.orders} order${r.orders === 1 ? "" : "s"}`, why: `Worth ${money(r.money)} in two weeks, after ${money(r.discountsGiven)} off.` };
  }
  if (r.newProduct) return null;
  const subject = what.kind === "sale" ? `The sale on ${what.name}` : `The new price of ${what.name}`;
  if (!r.sold && !r.soldBefore) return { title: `${subject} hasn’t brought any sales`, why: "None in the two weeks since, and none in the two before." };
  return { title: `${subject}: ${r.sold} sold, against ${r.soldBefore} before`, why: `Two weeks each side. ${money(r.money)} came in, against ${money(r.moneyBefore)}.${r.sold + r.soldBefore < FEW ? " Small numbers, so it could be chance." : ""}` };
}

function createShopResults({ db, now = () => new Date() }) {
  async function read(minDays) {
    const at = now(), today = shopDate(at);
    const since = new Date(at.getTime() - LOOK_BACK_DAYS * 86400000).toISOString();
    const snap = await db.collection("helperChanges").where("appliedAt", ">=", since).orderBy("appliedAt", "desc").limit(100).get();
    return { today, found: snap.docs.map((d) => ({ id: d.id, what: watched(d.data()) })).filter(({ what }) => what && daysFrom(what.start, today) >= minDays) };
  }

  async function measure(found, today) {
    if (!found.length) return [];
    const from = addDays(found.map((f) => f.what.start).sort()[0], -DAYS - 1);
    const ids = [...new Set(found.flatMap((f) => f.what.ids || []))];
    const [orders, books] = await Promise.all([
      db.collection("orders").where("createdAt", ">=", from).orderBy("createdAt", "desc").limit(MAX_READ).get(),
      Promise.all(ids.map((id) => db.collection("books").doc(id).get())),
    ]);
    const rows = orders.docs.map((d) => d.data()).map((o) => ({ ...o, day: shopDate(new Date(o.createdAt)) }));
    // A shop with more orders than that: the oldest weren't read, so what needs them isn't judged.
    const oldest = rows.length === MAX_READ ? rows[rows.length - 1].day : "";
    const byId = new Map(books.filter((b) => b.exists).map((b) => [b.id, b.data()]));
    return found.filter(({ what }) => !oldest || addDays(what.start, -DAYS) > oldest)
      .map(({ id, what }) => ({ id, what, result: compare(what, rows, today, byId) })).filter((r) => r.result);
  }

  /** Finished in the last two weeks, newest first. */
  async function list() {
    const { today, found } = await read(DAYS);
    const fresh = found.filter(({ what }) => daysFrom(what.start, today) < DAYS + SHOWN_DAYS);
    return (await measure(fresh, today)).flatMap(({ id, what, result }) => {
      const said = words(what, result);
      return said ? [{ id: `result-${id}`, ...said, done: true }] : [];
    }).slice(0, MAX_SHOWN);
  }

  /** Every recent one as plain figures, for a question like "did the candle sale work?". */
  async function all() {
    const { today, found } = await read(1);
    const what_ = { code: "the code", sale: "the sale on", price: "the new price of" };
    return (await measure(found.slice(0, 15), today)).map(({ what, result: { days, ...figures } }) => ({
      what: `${what_[what.kind]} ${what.name}`, from: what.start, daysCounted: days, ...figures,
      ...(what.kind !== "code" && !figures.newProduct && figures.sold + figures.soldBefore < FEW ? { note: "Small numbers: it could be chance." } : {}),
    }));
  }

  return { list, all };
}

module.exports = { createShopResults };
