// What the helper notices (shop helper plan, step 4): ordinary rules over the shop's own numbers, so looking costs no AI.
// Each item says what and why in one line, and either carries a change the owner can ask to see (shopActions.propose)
// a rule to remember (shopRules.js) or the screen to open. Only counts leave the orders and messages: no names, addresses or anything a customer wrote.
//
//   createShopNotices({ db, now }) -> { list(), skip(id) }   ("Not now" hides an item for 30 days)
"use strict";
const { lowStockLine, lowStockRows } = require("./lowStockAlert");
const { readRules } = require("./shopRules");
const { shopDate } = require("./shared/preorder");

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

/** This week's Monday, in the shop's days. */
function mondayOf(at) {
  const today = shopDate(new Date(at));
  const noon = Date.parse(`${today}T12:00:00Z`);
  return new Date(noon - ((new Date(noon).getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
}
const names = (list) => (list.length > 3 ? `${list.slice(0, 3).join(", ")} and ${list.length - 3} more` : list.join(", "));
const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
const paid = (order) => order.paymentStatus === "paid" && !order.isTest && !order.sandbox && order.status !== "cancelled";
const age = (order, at) => (at - Date.parse(order.paidAt || order.createdAt || "")) / DAY;

/** The items, most pressing first. Pure. */
function notices({ books, orders, messages, settings, rules = [], changes = [] }, at) {
  const found = [];
  // The weekly note, from Monday until it is read (the chat works it out: helper/reports.ts). Quiet until there has been an order.
  const real = orders.filter(paid);
  const monday = mondayOf(at);
  if (real.some((o) => shopDate(new Date(o.paidAt || o.createdAt || 0)) < monday)) found.push({ id: `week-${monday}`, title: "Your week", why: "What sold, what stalled and what to do next.", report: "week", prepareLabel: "Read it" });

  const late = real.filter((o) => !DISPATCHED.includes(o.fulfillmentStatus) && o.status !== "completed" && age(o, at) > LATE_AFTER_DAYS);
  if (late.length) found.push({ id: "late-orders", title: `${many(late.length, "order")} waiting to be sent`, why: `Paid more than ${LATE_AFTER_DAYS} days ago.`, tab: "orders" });

  const unread = messages.filter((m) => UNREAD.includes(m.status));
  if (unread.length) found.push({ id: "messages", title: `${many(unread.length, "message")} not read`, why: "Someone is waiting to hear from you.", tab: "messages" });

  // "Keep at least N" is a low point of its own: low below N.
  const keep = new Map(rules.filter((r) => r.kind === "keep_stock").map((r) => [r.productId, r.keep - 1]));
  const never = new Set(rules.filter((r) => r.kind === "never_sale").map((r) => r.productId));
  const low = lowStockRows(books.map((b) => (keep.has(b.id) ? { ...b, lowStockAt: keep.get(b.id) } : b)), lowStockLine(settings));
  if (low.length) {
    const titles = [...new Set(low.map((row) => (row.edition ? `${row.title} (${row.edition})` : row.title)))];
    found.push({ id: "restock", title: `${many(titles.length, "item")} running low or sold out`, why: names(titles), tab: "books" });
  }

  const published = books.filter((b) => b.status === "published" && b.productType !== "giftCard");
  const sold = new Set(real.filter((o) => age(o, at) <= SLOW_DAYS).flatMap((o) => (o.items || []).map((i) => i.id)));
  // A shop younger than the window has nothing to compare with, so nothing is called slow.
  const old = (iso) => at - Date.parse(iso || "") > SLOW_DAYS * DAY;
  const stockOf = (b) => (Array.isArray(b.variants) && b.variants.length ? b.variants.reduce((n, v) => n + (Number(v?.stockLevel ?? v?.stock) || 0), 0) : Number(b.stockLevel) || 0);
  const slow = published.filter((b) => b.trackInventory === true && !b.isOnSale && !never.has(b.id) && Number(b.retailPrice) > 0 && old(b.createdAt) && !sold.has(b.id) && stockOf(b) >= SLOW_STOCK)
    .sort((a, b) => stockOf(b) - stockOf(a)).slice(0, SLOW_PICKS);
  if (slow.length) {
    found.push({
      id: "slow-stock", routine: "slow-stock", title: `${many(slow.length, "product")} not selling`, why: `No sales in ${SLOW_DAYS} days: ${names(slow.map((b) => b.title))}.`,
      prepare: { action: "sale.start", productIds: slow.map((b) => b.id), percentOff: SALE.percentOff, endsAt: new Date(at + SALE.days * DAY).toISOString().slice(0, 10) },
      prepareLabel: `See a ${SALE.percentOff}% sale`,
    });
  }

  // A sale on the same thing turned down or undone twice: offer to remember it.
  const turnedDown = new Map();
  for (const change of changes) {
    if (change.action !== "sale.start" || (change.status !== "dismissed" && change.status !== "undone")) continue;
    for (const id of new Set((change.lines || []).map((l) => l.productId))) turnedDown.set(id, (turnedDown.get(id) || 0) + 1);
  }
  const often = books.find((b) => turnedDown.get(b.id) >= 2 && !never.has(b.id));
  if (often) {
    found.push({
      id: `never-sale-${often.id}`, title: `Leave ${often.title} out of sales?`, why: "You turned down a sale on it twice.",
      remember: [{ kind: "never_sale", productId: often.id, text: `Never put ${often.title} on sale` }], prepareLabel: "Remember that",
    });
  }

  // Search words from the shop's own description: nothing is made up, and no AI is asked.
  const plain = (b) => String(b.description || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const short = (words) => (words.length <= 155 ? words : `${words.slice(0, 154).replace(/\s+\S*$/, "")}…`);
  const unfound = published.filter((b) => plain(b) && !String(b.metaDescription || "").trim()).slice(0, 10);
  if (unfound.length) {
    found.push({
      id: "search-words", routine: "search-words", title: `${many(unfound.length, "product")} with no search words`, why: names(unfound.map((b) => b.title)),
      prepare: { action: "product.update", items: unfound.map((b) => ({ productId: b.id, set: { metaDescription: short(plain(b)) } })) },
      prepareLabel: "See them",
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
    const [books, orders, messages, settings, hidden, rules, changes] = await Promise.all([
      rows(db.collection("books").limit(1000)),
      rows(db.collection("orders").orderBy("createdAt", "desc").limit(500)),
      rows(db.collection("contactMessages").orderBy("createdAt", "desc").limit(100)),
      db.collection("settings").doc("website").get(),
      readSkipped(),
      readRules((ref) => ref.get(), db),
      rows(db.collection("helperChanges").orderBy("createdAt", "desc").limit(30)),
    ]);
    const at = now().getTime();
    return notices({ books, orders, messages, settings: settings.exists ? settings.data() : {}, rules, changes }, at).filter((item) => !(hidden[item.id] > at));
  }

  async function skip(id) {
    if (!/^[A-Za-z0-9_-]{1,140}$/.test(String(id))) return false;
    await skipped.set({ [id]: now().getTime() + SKIP_DAYS * DAY }, { merge: true });
    return true;
  }

  return { list, skip };
}

module.exports = { createShopNotices, notices };
