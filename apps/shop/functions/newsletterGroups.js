// Marketing › Newsletter › Send to › Your groups: who is in a group saved on the Customers page, worked out here from the
// same records and the same rules the page uses (shared/customerGroups.js), so the number shown there is the number
// reached. Only people on the mailing list are ever mailed (newsletterSend.js walks the list and asks `has`): buying
// something, or carrying a tag, is never permission.
//
// A newsletter keeps the group's filters as they were when it was set (`newsletterIssues/{id}.group`), and who fits them
// is worked out again when it goes: someone who has ordered since is no longer "No order for a while".
"use strict";
const {
  buildCustomers, cleanFilters, inGroup, readGroups, refundedOf, withBookings, withInPerson, withMovedCustomers,
} = require("./shared/customerGroups");

const DAY_MS = 86_400_000;
// The page's own reach (Customers.tsx BOOKINGS_BACK_DAYS, BOOKINGS_AHEAD_DAYS).
const BOOKINGS_BACK_DAYS = 365, BOOKINGS_AHEAD_DAYS = 183;
const ORDER_FIELDS = ["customer", "shippingAddress", "paymentStatus", "createdAt", "isTest", "total", "refundedAmountMinor", "expectedAmountMinor", "checkoutCurrency", "expectedCurrency"];
const lower = value => String(value || "").trim().toLowerCase();
const isoOf = value => (value && typeof value.toMillis === "function" ? new Date(value.toMillis()).toISOString() : value);

/** The stockroom's buyers in person, from its sales records (apps/stockroom customer-list.js buildCustomerList). Pure. */
function inPersonBuyers(books) {
  const people = new Map();
  for (const book of books || []) for (const h of book.hist || []) {
    if (!h || h.voided || h.gratuity || h.chan === "Gratuity") continue;
    const email = String(h.shipEmail || h.email || "").trim();
    if (!email) continue;
    const person = people.get(lower(email)) || { email, name: "", lines: [] };
    const name = String(h.shipName || h.customer || "").trim();
    if (name.length > person.name.length) person.name = name;
    person.lines.push({ date: String(h.date || "").slice(0, 10), amount: Number(h.payment?.amount) || 0, currency: String(h.payment?.currency || book.currency || ""), channel: h.chan || "" });
    people.set(lower(email), person);
  }
  return [...people.values()];
}

/** deps: { db, optOutId, currency() -> "CAD", inPersonSales?() -> [{ currency, hist }], now? } */
function newsletterGroups({ db, optOutId, currency, inPersonSales, now = Date.now }) {
  const saved = async () => {
    const snap = await db.collection("adminPrefs").doc("customerGroups").get();
    return snap.exists ? readGroups(snap.data().data) : [];
  };

  /** Everyone the Customers page lists, reading only what these groups can hold. */
  async function people(groups, orderDocs) {
    const has = (...segs) => groups.some(g => segs.includes(g.seg));
    const nowMs = now();
    const day = n => new Date(nowMs + n * DAY_MS).toISOString();
    const [orders, notes, bookings, sales] = await Promise.all([
      orderDocs || db.collection("orders").select(...ORDER_FIELDS).limit(20000).get().then(snap => snap.docs),
      db.collection("customerNotes").limit(10000).get(),
      has("all", "booked") ? db.collection("bookings").where("start", ">=", day(-BOOKINGS_BACK_DAYS)).where("start", "<", day(BOOKINGS_AHEAD_DAYS)).orderBy("start").select("start", "customer").limit(5000).get() : null,
      // A shop without the stockroom has none; one that can't be read must stop the send, not shrink the group.
      has("all", "in-person") && inPersonSales ? inPersonSales() : [],
    ]);
    const noteRows = notes.docs.map(d => ({ id: d.id, ...d.data() }));
    const rows = withInPerson(withBookings(withMovedCustomers(
      buildCustomers(orders.map(d => ({ ...d.data(), createdAt: isoOf(d.data().createdAt) })), o => refundedOf(o, currency()), nowMs), noteRows),
    bookings ? bookings.docs.map(d => d.data()) : []), inPersonBuyers(sales));
    return { rows, tags: new Map(noteRows.map(n => [n.id, n.tags || []])) };
  }

  /**
   * Who is in each of these groups now: [{ id, name, emails: Set, names: [], leftOut, people: [{ email, name, on }] }]. `mayReach(email)` is the mailing
   * list's own answer; the rest are only counted. `orderDocs`: the orders (ORDER_FIELDS), when they are already read.
   */
  async function membersOf(groups, { mayReach, optedOut, orderDocs }) {
    if (!groups.length) return [];
    const { rows, tags } = await people(groups, orderDocs);
    const about = rows.map(c => {
      const hash = optOutId(c.key), on = mayReach(c.key);
      return { c, on, consent: optedOut.has(hash) ? "opted-out" : on ? "subscribed" : "none", tags: tags.get(hash) || [] };
    });
    return groups.map(g => {
      const inside = about.filter(a => inGroup(a.c, g, a));
      const reached = inside.filter(a => a.on);
      return { id: g.id, name: g.name, emails: new Set(reached.map(a => a.c.key)), names: reached.map(a => a.c.name || a.c.email).slice(0, 4), leftOut: inside.length - reached.length, people: inside.map(a => ({ email: a.c.key, name: a.c.name || "", on: a.on })) };
    });
  }

  return { saved, membersOf };
}

/** A group as a newsletter keeps it, or null. */
const keptGroup = g => (g && g.id && g.name ? { id: String(g.id).slice(0, 40), name: String(g.name).slice(0, 60), ...cleanFilters(g) } : null);

module.exports = { ORDER_FIELDS, newsletterGroups, inPersonBuyers, keptGroup };
