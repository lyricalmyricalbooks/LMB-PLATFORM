// Marketing › Bring people back › Left in the cart: who has left a cart this week, what is in it and which reminder comes
// next, and what the reminders brought back. Admin only, read only: the hourly job (scheduledJobs.js) decides and sends.
// Cart records are written by visitors' browsers, so what is in a cart and what it is worth come from the catalog.
const { nextRecoveryStep, stepSent, HOUR_MS, MIN_GAP_BETWEEN_STEPS_MS, MAX_CART_AGE_MS } = require("./cartRecoveryCadence");
const { CART_REMINDERS, cartReminderOn, cartWaitHours } = require("./shared/cartReminders");
const { mayRemind, orderedSince, reminderKey, COLLECTION } = require("./cartReminderJobs");
const { catalogUnitPrice } = require("./catalogPrice");
const { bookPhotos } = require("./socialLink");

const MAX_CARTS = 60; // people looked at for one page view
const MAX_LINES = 10;
const BACK_DAYS = 90;
const iso = (ms) => new Date(ms).toISOString();

/** When the next reminder about this cart goes: `{ step, at }`, or null when none will. Pure; the same rules as the job. */
function nextReminder(cart, settings = {}, nowMs = Date.now()) {
  if (nextRecoveryStep(cart, settings, nowMs)) return { step: nextRecoveryStep(cart, settings, nowMs).step, at: iso(nowMs) };
  if (cart.recovered === true || cart.notifySkipped) return null;
  const leftAt = Date.parse(cart.updatedAt || cart.createdAt || "");
  const sent = stepSent(cart);
  const next = CART_REMINDERS.find((r) => r.step > sent && cartReminderOn(r.id, settings[r.id]));
  if (!next || !Number.isFinite(leftAt)) return null;
  const at = Math.max(leftAt + cartWaitHours(next.id, settings[next.id]) * HOUR_MS, sent ? (Date.parse(cart.notifiedAt || "") || 0) + MIN_GAP_BETWEEN_STEPS_MS : 0);
  return at <= leftAt + MAX_CART_AGE_MS && at > nowMs ? { step: next.step, at: iso(at) } : null;
}

/** This week's carts, the newest for each person who hasn't bought since. */
async function cartsWaiting({ db, settings = {}, optOutId, hasAddress = true, now = Date.now() }) {
  const snap = await db.collection("abandoned-carts").where("recovered", "==", false)
    .where("updatedAt", ">=", iso(now - MAX_CART_AGE_MS)).where("updatedAt", "<", iso(now - HOUR_MS)).orderBy("updatedAt", "desc").limit(300).get();
  const people = new Map();
  for (const d of snap.docs) {
    const cart = d.data();
    const email = String(cart.email || "").trim().toLowerCase();
    if (!/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(email) || !Array.isArray(cart.items) || !cart.items.length) continue;
    if (!people.has(email) || String(cart.updatedAt) > String(people.get(email).cart.updatedAt)) people.set(email, { id: d.id, cart, email });
  }
  const books = new Map();
  const loadBook = (id) => {
    if (!books.has(id)) books.set(id, db.collection("books").doc(id).get().then((s) => (s.exists ? s.data() : null)));
    return books.get(id);
  };
  const found = await Promise.all([...people.values()].slice(0, MAX_CARTS).map(async ({ id, cart, email }) => {
    const items = (await Promise.all(cart.items.slice(0, MAX_LINES).map(async (line) => {
      if (!line || typeof line.id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(line.id)) return null;
      const book = await loadBook(line.id);
      const variant = book && line.variantId ? (book.variants || []).find((v) => v.id === line.variantId) : null;
      const price = book && (!line.variantId || variant) ? catalogUnitPrice(book, variant) : NaN;
      if (!(price >= 0)) return null;
      return { id: line.id, title: `${book.title || ""}${variant?.name ? ` (${variant.name})` : ""}`.slice(0, 200), quantity: Math.max(1, Math.min(99, Math.floor(Number(line.qty || line.quantity) || 1))), price, photo: bookPhotos(book)[0] || "" };
    }))).filter(Boolean);
    if (!items.length || await orderedSince(db, email, cart)) return null;
    const [optedOut, had] = await Promise.all([db.collection("marketing-optout").doc(optOutId(email)).get(), db.collection(COLLECTION).doc(reminderKey(email)).get()]);
    const due = nextReminder(cart, settings, now);
    const allowed = due && mayRemind({ record: had.exists ? had.data() : null, cart, cartId: id, step: due.step });
    return {
      id, email, name: String(cart.customer?.name || [cart.customer?.firstName, cart.customer?.lastName].filter(Boolean).join(" ") || "").trim().slice(0, 80),
      leftAt: String(cart.updatedAt), items, valueMinor: Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100), sent: stepSent(cart),
      next: !optedOut.exists && allowed && hasAddress ? due : null,
      ...(optedOut.exists ? { why: "no_email" } : due && !allowed ? { why: "had_theirs" } : due && !hasAddress ? { why: "no_address" } : {}),
    };
  }));
  return found.filter(Boolean).sort((a, b) => b.leftAt.localeCompare(a.leftAt));
}

/** Orders that came soon after a reminder in the last 90 days. Ones from before the amount was kept count without it. */
async function cartsWonBack(db, now = Date.now()) {
  const snap = await db.collection(COLLECTION).where("boughtAt", ">=", iso(now - BACK_DAYS * 86400000)).limit(1000).get();
  return { orders: snap.size, soldMinor: snap.docs.reduce((sum, d) => sum + (Number(d.data().sold) || 0), 0) };
}

module.exports = { nextReminder, cartsWaiting, cartsWonBack };
