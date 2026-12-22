// What the helper notices (shop helper plan, step 4): ordinary rules over the shop's own numbers, so looking costs no AI.
// Each item says what and why in one line, and either carries a change the owner can ask to see (shopActions.propose)
// or the screen to open. Only counts leave the orders and messages: no names, addresses or anything a customer wrote.
//
//   createShopNotices({ db, now }) -> { list(), skip(id) }   ("Not now" hides an item for 30 days)
"use strict";
const { lowStockLine, lowStockRows } = require("./lowStockAlert");

const COLLECTION = "helperNotices";
const DAY = 86400000;
const SKIP_DAYS = 30;
const LATE_AFTER_DAYS = 3;
const SLOW_DAYS = 60;
const SLOW_STOCK = 10;
const SLOW_PICKS = 3;
const SALE = { percentOff: 20, days: 14 };
const DISPATCHED = ["shipped", "out_for_delivery", "delivered", "collected"];
const UNREAD = ["new", "emailed", undefined, ""];

const names = (list) => (list.length > 3 ? `${list.slice(0, 3).join(", ")} and ${list.length - 3} more` : list.join(", "));
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const paid = (order) => order.paymentStatus === "paid" && !order.isTest && !order.sandbox && order.status !== "cancelled";
const age = (order, at) => (at - Date.parse(order.paidAt || order.createdAt || "")) / DAY;

/** The items, most pressing first. Pure. */
function notices({ books, orders, messages, settings }, at) {
  const found = [];
  const real = orders.filter(paid);

  const late = real.filter((o) => !DISPATCHED.includes(o.fulfillmentStatus) && o.status !== "completed" && age(o, at) > LATE_AFTER_DAYS);
  if (late.length) found.push({ id: "late-orders", title: `${many(late.length, "order")} waiting to be sent`, why: `Paid more than ${LATE_AFTER_DAYS} days ago.`, tab: "orders" });

  const unread = messages.filter((m) => UNREAD.includes(m.status));
  if (unread.length) found.push({ id: "messages", title: `${many(unread.length, "message")} not read`, why: "Someone is waiting to hear from you.", tab: "messages" });

  const low = lowStockRows(books, lowStockLine(settings));
  if (low.length) {
    const titles = [...new Set(low.map((row) => (row.edition ? `${row.title} (${row.edition})` : row.title)))];
    found.push({ id: "restock", title: `${many(titles.length, "item")} running low or sold out`, why: names(titles), tab: "books" });
  }

  const published = books.filter((b) => b.status === "published" && b.productType !== "giftCard");
  const sold = new Set(real.filter((o) => age(o, at) <= SLOW_DAYS).flatMap((o) => (o.items || []).map((i) => i.id)));
  // A shop younger than the window has nothing to compare with, so nothing is called slow.
  const old = (iso) => at - Date.parse(iso || "") > SLOW_DAYS * DAY;
  const stockOf = (b) => (Array.isArray(b.variants) && b.variants.length ? b.variants.reduce((n, v) => n + (Number(v?.stockLevel ?? v?.stock) || 0), 0) : Number(b.stockLevel) || 0);
  const slow = published.filter((b) => b.trackInventory === true && !b.isOnSale && Number(b.retailPrice) > 0 && old(b.createdAt) && !sold.has(b.id) && stockOf(b) >= SLOW_STOCK)
    .sort((a, b) => stockOf(b) - stockOf(a)).slice(0, SLOW_PICKS);
  if (slow.length) {
    found.push({
      id: "slow-stock", title: `${many(slow.length, "product")} not selling`, why: `No sales in ${SLOW_DAYS} days: ${names(slow.map((b) => b.title))}.`,
      prepare: { action: "sale.start", productIds: slow.map((b) => b.id), percentOff: SALE.percentOff, endsAt: new Date(at + SALE.days * DAY).toISOString().slice(0, 10) },
      prepareLabel: `See a ${SALE.percentOff}% sale`,
    });
  }

  const bare = published.filter((b) => !String(b.description || "").trim());
  if (bare.length) found.push({ id: "descriptions", title: `${many(bare.length, "product")} with no description`, why: names(bare.map((b) => b.title)), tab: "books" });
  return found;
}

function createShopNotices({ db, now = () => new Date() }) {
  const skipped = db.collection(COLLECTION).doc("skipped");
  const readSkipped = async () => { const snap = await skipped.get(); return snap.exists ? snap.data() : {}; };
  const rows = async (query) => (await query.get()).docs.map((d) => ({ id: d.id, ...d.data() }));

  async function list() {
    const [books, orders, messages, settings, hidden] = await Promise.all([
      rows(db.collection("books").limit(1000)),
      rows(db.collection("orders").orderBy("createdAt", "desc").limit(500)),
      rows(db.collection("contactMessages").orderBy("createdAt", "desc").limit(100)),
      db.collection("settings").doc("website").get(),
      readSkipped(),
    ]);
    const at = now().getTime();
    return notices({ books, orders, messages, settings: settings.exists ? settings.data() : {} }, at).filter((item) => !(hidden[item.id] > at));
  }

  async function skip(id) {
    if (!/^[a-z-]{1,40}$/.test(String(id))) return false;
    await skipped.set({ [id]: now().getTime() + SKIP_DAYS * DAY }, { merge: true });
    return true;
  }

  return { list, skip };
}

module.exports = { createShopNotices, notices };
