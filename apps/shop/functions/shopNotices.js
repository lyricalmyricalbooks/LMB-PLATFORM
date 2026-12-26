// What the helper notices (shop helper plan, step 4): ordinary rules over the shop's own numbers, so looking costs no AI.
// Each item says what and why in one line, and either carries a change the owner can ask to see (shopActions.propose)
// a rule to remember (shopRules.js) or the screen to open. Only counts leave the orders and messages: no names, addresses or anything a customer wrote.
//
//   createShopNotices({ db, now }) -> { list(), skip(id) }   ("Not now" hides an item for 30 days)
"use strict";
const { lowStockLine, lowStockRows } = require("./lowStockAlert");
const { readRules } = require("./shopRules");
const { waiting, waitingReads } = require("./shopWaiting");
const { shopDate } = require("./shared/preorder");
const { saleActive } = require("./shared/promotions");
const { forwards } = require("./shared/missedPages");

const COLLECTION = "helperNotices";
const DAY = 86400000;
const SKIP_DAYS = 30;
const LATE_AFTER_DAYS = 3;
const SLOW_DAYS = 60;
const SLOW_STOCK = 10;
const SLOW_PICKS = 3;
/** Trouble: a quiet week is judged against at least this many weeks before it, of at least this many orders each. */
const NORMAL_WEEKS = 8;
const FEWEST_WEEKS = 4;
const NORMAL_ORDERS = 5;
const MAX_ORDERS = 500;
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

function isExpiredDiscount(d, at, today) {
  if (!d || d.isActive === false || d.madeFor) return false;
  const raw = String(d.expiryDate || "").trim();
  if (!raw) return false;
  const day = raw.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  if (day < today) return true;
  return raw.length > 10 && Date.parse(raw) < at;
}

/**
 * Something going wrong: far fewer orders than usual, more refunds than usual, or a price below what the thing cost.
 * `costs` is what each product cost, by id. Pure.
 */
function trouble({ books, orders, costs = {} }, at) {
  const found = [];
  const weekOf = (iso) => { const days = (at - Date.parse(iso || "")) / DAY; return days >= 0 ? Math.floor(days / 7) : -1; };
  const real = orders.filter((o) => !o.isTest && !o.sandbox);
  // Only whole weeks count, and only as far back as was read.
  const oldest = Math.max(-1, ...orders.map((o) => weekOf(o.createdAt)));
  const weeks = Math.min(NORMAL_WEEKS, oldest - 1);
  if (weeks >= FEWEST_WEEKS) {
    const perWeek = (list, field) => { const n = Array(weeks + 1).fill(0); for (const o of list) { const w = weekOf(field(o)); if (w >= 0 && w <= weeks) n[w] += 1; } return n; };
    const usual = (n) => n.slice(1).reduce((a, b) => a + b, 0) / weeks;
    const sales = perWeek(real.filter((o) => ["paid", "refunded"].includes(o.paymentStatus)), (o) => o.createdAt);
    if (usual(sales) >= NORMAL_ORDERS && sales[0] <= usual(sales) * 0.4) found.push({ id: `quiet-${mondayOf(at)}`, title: "Sales are well below normal", why: `${many(sales[0], "order")} in the last 7 days, usually about ${Math.round(usual(sales))}.`, asks: "Why are my sales down this week, compared with the weeks before?", prepareLabel: "Look into it" });
    const refunds = perWeek(real.filter((o) => o.refundedAt), (o) => o.refundedAt);
    if (refunds[0] >= 3 && refunds[0] >= usual(refunds) * 3) found.push({ id: `refunds-${mondayOf(at)}`, title: "Refunds are up", why: `${refunds[0]} this week, usually ${usual(refunds) < 0.5 ? "none" : `about ${Math.round(usual(refunds))}`}.`, tab: "orders" });
  }
  const now = new Date(at);
  const priced = (b) => Number(saleActive(b, now) ? b.salePrice : b.retailPrice);
  const below = books.filter((b) => b.status === "published" && b.productType !== "giftCard" && Number(costs[b.id]) > 0 && priced(b) > 0 && priced(b) < Number(costs[b.id]));
  if (below.length) {
    const cash = (n) => `$${Number(n).toFixed(2).replace(/\.00$/, "")}`;
    // On sale below cost, and fine at its own price: ending the sale puts it right.
    const bySale = below.filter((b) => saleActive(b, now) && Number(b.retailPrice) >= Number(costs[b.id]));
    found.push({
      id: "below-cost", title: below.length === 1 ? `${below[0].title} sells for less than it cost` : `${below.length} products sell for less than they cost`,
      why: below.length === 1 ? `It sells for ${cash(priced(below[0]))} and cost you ${cash(costs[below[0].id])}.` : `${names(below.map((b) => b.title))}.`,
      ...(bySale.length === below.length ? { routine: "below-cost", prepare: { action: "sale.end", productIds: below.slice(0, 50).map((b) => b.id) }, prepareLabel: "See ending the sale" } : { tab: "catalog" }),
    });
  }
  return found;
}

/** The items, most pressing first. Pure. */
function notices({ books, orders, messages, settings, rules = [], changes = [], costs = {}, goals = [], results = [], search = [], reads = {}, pages = [], missed = [], discounts = [] }, at) {
  const waits = waiting({ books, orders, ...reads, settings }, at), later = waits.filter((i) => i.later).map(({ later: _, ...item }) => item);
  const found = waits.filter((i) => !i.later);
  // The weekly note, from Monday until it is read (the chat works it out: helper/reports.ts). Quiet until there has been an order.
  const real = orders.filter(paid);
  const monday = mondayOf(at);
  if (real.some((o) => shopDate(new Date(o.paidAt || o.createdAt || 0)) < monday)) found.push({ id: `week-${monday}`, title: "Your week", why: "What sold, what stalled and what to do next.", report: "week", prepareLabel: "Read it" });

  const late = real.filter((o) => !DISPATCHED.includes(o.fulfillmentStatus) && o.status !== "completed" && age(o, at) > LATE_AFTER_DAYS);
  if (late.length) found.push({ id: "late-orders", title: `${many(late.length, "order")} waiting to be sent`, why: `Paid more than ${LATE_AFTER_DAYS} days ago.`, tab: "orders" });

  const unread = messages.filter((m) => UNREAD.includes(m.status));
  if (unread.length) found.push({ id: "messages", title: `${many(unread.length, "message")} not read`, why: "Someone is waiting to hear from you.", tab: "messages" });

  found.push(...later, ...trouble({ books, orders, costs }, at), ...goals, ...results, ...search);

  const lost = forwards(missed, { books, pages, settings }).filter((m) => m.to).slice(0, 20);
  if (lost.length) {
    found.push({
      id: "broken-links",
      routine: "broken-links",
      title: lost.length === 1 ? "1 broken link can be forwarded" : `${lost.length} broken links can be forwarded`,
      why: lost.length === 1
        ? `${lost[0].path} leads nowhere; send it to ${lost[0].name}.`
        : `${lost[0].path} and ${lost.length - 1} more lead nowhere.`,
      prepare: { action: "redirect.add", items: lost.map((m) => ({ from: m.path, to: m.to })) },
      prepareLabel: lost.length === 1 ? "See forwarding it" : `See forwarding ${lost.length}`,
    });
  }

  const today = shopDate(new Date(at));
  const expired = discounts.filter((d) => isExpiredDiscount(d, at, today)).slice(0, 50);
  if (expired.length) {
    const codeNames = expired.map((d) => String(d.code || d.title || d.id).trim()).filter(Boolean);
    found.push({
      id: "expired-codes",
      routine: "expired-codes",
      title: expired.length === 1 ? `Discount ${codeNames[0]} has expired` : `${expired.length} expired discount codes are still active`,
      why: expired.length === 1 ? `It ended on ${String(expired[0].expiryDate).slice(0, 10)} and is still switched on.` : `${names(codeNames)}.`,
      prepare: { action: "discount.disable_expired", discountIds: expired.map((d) => d.id) },
      prepareLabel: expired.length === 1 ? "See switching it off" : `See switching off ${expired.length}`,
    });
  }

  // "Keep at least N" is a low point of its own: low below N.
  const keep = new Map(rules.filter((r) => r.kind === "keep_stock").map((r) => [r.productId, r.keep - 1]));
  const never = new Set(rules.filter((r) => r.kind === "never_sale").map((r) => r.productId));
  const low = lowStockRows(books.map((b) => (keep.has(b.id) ? { ...b, lowStockAt: keep.get(b.id) } : b)), lowStockLine(settings));
  if (low.length) {
    const titles = [...new Set(low.map((row) => (row.edition ? `${row.title} (${row.edition})` : row.title)))];
    found.push({ id: "restock", title: `${many(titles.length, "item")} running low or sold out`, why: names(titles), tab: "catalog" });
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
  if (bare.length) found.push({ id: "descriptions", title: `${many(bare.length, "product")} with no description`, why: names(bare.map((b) => b.title)), tab: "catalog" });
  return found;
}

function createShopNotices({ db, now = () => new Date() }) {
  const skipped = db.collection(COLLECTION).doc("skipped");
  const readSkipped = async () => { const snap = await skipped.get(); return snap.exists ? snap.data() : {}; };
  const rows = async (query) => (await query.get()).docs.map((d) => ({ id: d.id, ...d.data() }));

  /** Worked out apart: a fault in one never takes the morning list with it. */
  const extra = (name, work) => work().catch((error) => { console.error(`shopNotices: ${name} could not be read`, error); return []; });

  async function list() {
    const [books, orders, messages, settings, hidden, rules, changes, costs, results, goals, search, reads, pages, missed, discounts] = await Promise.all([
      rows(db.collection("books").limit(1000)),
      rows(db.collection("orders").orderBy("createdAt", "desc").limit(MAX_ORDERS)),
      rows(db.collection("contactMessages").orderBy("createdAt", "desc").limit(100)),
      db.collection("settings").doc("website").get(),
      readSkipped(),
      readRules((ref) => ref.get(), db),
      rows(db.collection("helperChanges").orderBy("createdAt", "desc").limit(30)),
      rows(db.collection("inventoryCosts").limit(1000)),
      extra("results", require("./shopResults").createShopResults({ db, now }).list),
      extra("goals", require("./shopGoals").createShopGoals({ db, now }).notices),
      extra("search", require("./searchLook").createSearchLook({ db, now }).notices),
      waitingReads(db, now().getTime()),
      extra("pages", () => rows(db.collection("pages").limit(500))),
      extra("missed", () => require("./missedPagesStore").missedList({ db, now, tidy: false })),
      extra("discounts", () => rows(db.collection("discounts").limit(500))),
    ]);
    const at = now().getTime();
    return notices({ books, orders, messages, settings: settings.exists ? settings.data() : {}, rules, changes, costs: Object.fromEntries(costs.map((c) => [c.id, c.costPrice])), goals, results, search, reads, pages, missed, discounts }, at).filter((item) => !(hidden[item.id] > at));
  }

  async function skip(id) {
    if (!/^[A-Za-z0-9_-]{1,140}$/.test(String(id))) return false;
    await skipped.set({ [id]: now().getTime() + SKIP_DAYS * DAY }, { merge: true });
    return true;
  }

  return { list, skip };
}

module.exports = { createShopNotices, notices, trouble };
