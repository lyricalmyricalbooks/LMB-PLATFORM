// Reminders about a cart left at checkout: who may still get one, the last one's code, who bought, and the page's figures
// (Marketing › Bring people back › Left in the cart). The hourly job itself is scheduledJobs.js abandonedCartSweep; which
// reminder is due is cartRecoveryCadence.js; the words and choices are shared/cartReminders.ts.
//
// One set of reminders per address, ever (owner's rule, 14 October 2026). `abandoned-cart-throttle/{sha256(email)}`:
//   lastSentAt  the first reminder this address got (records from before December 2026 hold only this)
//   cartId      the cart it was about: only that cart gets the later ones
//   started     2 or 3 when the first one it got was the second or last reminder (the earlier ones were off)
//   step2At, step3At   when those went
//   bought, boughtAt   which reminder was the latest when they paid, and when; `sold` is that order in cents (since 25 December 2026)
const crypto = require("crypto");
const { CART_CODE_DAYS, cartOffer, offerWords, cartLinesTable } = require("./shared/cartReminders");
const { bookPhotos } = require("./socialLink");
const { productCard, priceOf } = require("./stillThinking");
const { productRow, newestProducts } = require("./bringBack");

const COLLECTION = "abandoned-cart-throttle";
const DAY = 86400000;
const CREDIT_DAYS = 14; // an order this soon after a reminder counts as "bought"
const CODE_KEEP_DAYS = 14; // a personal code nobody used is deleted this long after its last day
const CODE_PAGE = 400;
const PAID = ["paid", "partially_refunded", "refunded", "refund_pending"];
const isPaidFor = (o) => !!o && PAID.includes(o.paymentStatus) && o.isTest !== true && !o.sandboxPayment && !o.practiceOrder;
const iso = (ms) => new Date(ms).toISOString();
const lower = (email) => String(email || "").trim().toLowerCase();
const reminderKey = (email) => crypto.createHash("sha256").update(lower(email)).digest("hex");

/** Whether this address may get this reminder about this cart. Pure. */
function mayRemind({ record, cart, cartId, step }) {
  if (!record?.lastSentAt) return true;
  if (step === 1 || record.boughtAt || record[`step${step}At`]) return false;
  return record.cartId ? record.cartId === cartId : cart.notified === true && !cart.notifySkipped;
}

/**
 * Claims one reminder before it is sent, so two runs never both send it. Resolves with `{ release() }`, which gives the
 * claim back after a failed send, or null when this address must not get it.
 */
async function claimReminder(db, { email, cart, cartId, step, now = Date.now() }) {
  const ref = db.collection(COLLECTION).doc(reminderKey(email));
  let before = null;
  const claimed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const record = snap.exists ? snap.data() : null;
    if (!mayRemind({ record, cart, cartId, step })) {
      // Records once written with a 30-day expiry lose it, so the address is never freed for another set.
      if (record.expiresAt) { const { expiresAt: _gone, ...kept } = record; tx.set(ref, kept); }
      return false;
    }
    before = record;
    const { expiresAt: _gone, ...kept } = record || {};
    tx.set(ref, {
      ...kept, lastSentAt: kept.lastSentAt || iso(now), cartId,
      ...(step > 1 ? { [`step${step}At`]: iso(now), ...(kept.lastSentAt ? {} : { started: step }) } : {}),
    });
    return true;
  }).catch(() => false);
  if (!claimed) return null;
  return { release: () => (before ? ref.set(before) : ref.delete()).catch(() => {}) };
}

/** Whether they have ordered since this cart was started, on this device or another. */
async function orderedSince(db, email, cart) {
  const since = String(cart.createdAt || cart.updatedAt || "");
  const snaps = await Promise.all([...new Set([String(email).trim(), lower(email)])]
    .map((a) => db.collection("orders").where("customer.email", "==", a).limit(50).get()));
  return snaps.some((s) => s.docs.some((d) => {
    const o = d.data();
    return (isPaidFor(o) || o.paymentStatus === "pending") && String(o.paidAt || o.createdAt || "") > since;
  }));
}

/** The products of a cart as the second and last reminder show them. */
function cartProducts(lines, { url, theme, escapeHtml }) {
  const views = lines.map((line) => ({ title: line.title, photo: line.photo, price: line.amount, url }));
  return views.length === 1 ? productCard({ ...views[0], theme, escapeHtml }) : productRow(views.slice(0, 3), theme, escapeHtml);
}

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const codeWord = (prefix) => `${prefix}-${[...crypto.randomBytes(6)].map((b) => LETTERS[b % LETTERS.length]).join("")}`;

/**
 * A discount code for one person that works once: `{ code, remove() }`. `madeFor` says which email made it, which keeps
 * it off the Discounts page and lets dropOldCodes clear it away.
 */
async function personalCode(db, { email, offer, prefix, madeFor, expiry, now = Date.now() }) {
  let code = codeWord(prefix);
  for (let tries = 0; tries < 3; tries += 1) {
    if ((await db.collection("discounts").where("code", "==", code).limit(1).get()).empty) break;
    code = codeWord(prefix);
  }
  const at = iso(now);
  const ref = await db.collection("discounts").add({
    code, type: offer.type, value: offer.value, isActive: true, startDate: null, expiryDate: expiry,
    minOrderAmount: null, minQuantity: null, maxDiscountAmount: null, usageLimit: 1, usageCount: 0, onePerCustomer: true,
    forBookings: false, forTickets: false, appliesTo: "all", selectedCategories: [], selectedProducts: [], selectedTags: [],
    allowedEmailDomains: "", allowedCustomerEmails: lower(email), description: "", buyQuantity: null, getQuantity: null,
    getDiscountValue: null, tiers: null, method: "code", title: "", giftBookId: null, giftVariantId: null,
    madeFor, createdAt: at, updatedAt: at,
  });
  return { code, id: ref.id, remove: () => ref.delete().catch(() => {}) };
}

/** Clears away personal codes nobody used, a while after they stopped working. Codes somebody used stay with their orders. */
async function dropOldCodes(db, madeFor, now = Date.now()) {
  const before = iso(now - CODE_KEEP_DAYS * DAY).slice(0, 10);
  let cleared = 0;
  // Page by page: the used codes stay for good, so one page would one day hold nothing but those.
  for (let last = null; ;) {
    let query = db.collection("discounts").where("madeFor", "==", madeFor).orderBy("__name__");
    if (last) query = query.startAfter(last);
    const { docs } = await query.limit(CODE_PAGE).get();
    const old = docs.filter((d) => { const c = d.data(); return c.expiryDate && c.expiryDate < before && !(Number(c.usageCount) > 0); });
    if (old.length) {
      const batch = db.batch();
      old.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      cleared += old.length;
    }
    if (docs.length < CODE_PAGE) return cleared;
    last = docs[docs.length - 1].id;
  }
}

/** A paid order from someone who was reminded lately: the latest reminder gets the credit, once. */
async function noteCartBought({ db, email, order, now = Date.now() }) {
  if (!lower(email) || !isPaidFor(order)) return false;
  const ref = db.collection(COLLECTION).doc(reminderKey(email));
  const snap = await ref.get();
  const record = snap.exists ? snap.data() : null;
  if (!record?.lastSentAt || record.boughtAt) return false;
  const latest = record.step3At ? [3, record.step3At] : record.step2At ? [2, record.step2At] : [1, record.lastSentAt];
  if (now - Date.parse(latest[1]) > CREDIT_DAYS * DAY) return false;
  await ref.set({ bought: latest[0], boughtAt: iso(now), sold: Math.max(0, Math.round((Number(order.total) || 0) * 100)) }, { merge: true });
  return true;
}

/** How many of each reminder went out, and how many bought after it. */
async function cartFigures(db) {
  const coll = db.collection(COLLECTION);
  const count = async (field, op, value) => Number((await coll.where(field, op, value).count().get()).data().count) || 0;
  const [all, late2, late3, sent2, sent3, ...bought] = await Promise.all([
    count("lastSentAt", ">", ""), count("started", "==", 2), count("started", "==", 3), count("step2At", ">", ""), count("step3At", ">", ""),
    count("bought", "==", 1), count("bought", "==", 2), count("bought", "==", 3),
  ]);
  return [{ sent: Math.max(0, all - late2 - late3), bought: bought[0] }, { sent: sent2, bought: bought[1] }, { sent: sent3, bought: bought[2] }];
}

/** Settings › Emails and the page's "Send me a test": the shop's newest products as if they were in a cart. */
async function sampleValues(db, templateId, { notificationSettings, siteLink, sign, escapeHtml, french = false }) {
  const found = (await newestProducts(db, 1)).map((r) => r.book);
  const book = found[0] || { title: "Canvas tote bag", retailPrice: 35 };
  const amount = `${sign()}${(priceOf(book)?.price ?? 0).toFixed(2)}`;
  const url = siteLink("/checkout");
  const lines = [{ title: String(book.title || "").slice(0, 200), qty: 1, amount, photo: bookPhotos(book)[0] || "" }];
  const offer = cartOffer(notificationSettings[templateId]);
  return {
    customer_name: "Ann", cart_url: url, button_url: url,
    code: "BACK-4TQ9", offer: offer ? offerWords(offer, sign(), french) : "",
    items_table: templateId === "abandoned_cart" ? cartLinesTable(lines, amount, "Total")
      : cartProducts(lines, { url, theme: notificationSettings.brand?.emailTheme, escapeHtml }),
  };
}

module.exports = {
  mayRemind, claimReminder, orderedSince, cartProducts, personalCode, dropOldCodes, noteCartBought, cartFigures, sampleValues,
  reminderKey, COLLECTION, CART_CODE_DAYS,
};
