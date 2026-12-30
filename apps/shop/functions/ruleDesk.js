// Settings › Rules (shared/ownerRules.ts): what the shop does by itself when something happens. Every rule is off until the
// owner switches it on, runs once per order, and only marks, reminds, holds or emails the owner. Nothing reaches a customer.
//
//   ruleBook/main             the owner's rules
//   ruleBook/runs             { month, counts: { big: 4 } }, how often each one ran this month (written here only)
//   order-operations/{id}     marks [words], todo { text }, hold, rulesRun (the time they ran, so they never run twice)
//   customerNotes/{hash}      tags gets the group a returning customer joins
//   books/{id}.hiddenSoldOut  when a rule hid it; it comes back by itself once it is in stock
"use strict";
const { shopHas } = require("./featureGate");
const crypto = require("crypto");
const { cleanOwnerRules, countsForRules, ruleMatches, soldOutStep } = require("./shared/ownerRules");
const { takenDownOf } = require("./shared/takenDown");

const ORDER_RULES = ["big", "first", "regular", "abroad"];
const LOOK_BACK = 60;
const noteId = (email) => crypto.createHash("sha256").update(email).digest("hex");

function ruleDesk({ db, remove, home, today, countryName, emailBigOrder, now = () => new Date() }) {
  const book = () => db.collection("ruleBook").doc("main");
  const runs = () => db.collection("ruleBook").doc("runs");
  // Switched off in the platform's control room, every rule reads as off; the owner's own choices stay saved.
  const rules = async () => { const [snap, on] = await Promise.all([book().get(), shopHas(db, "rules")]); return cleanOwnerRules(on && snap.exists ? snap.data() : null); };

  /** The month's counts with these rules added; the caller writes them. */
  const counted = (data, ids) => {
    const month = today().slice(0, 7), counts = data?.month === month ? { ...data.counts } : {};
    for (const id of ids) counts[id] = (counts[id] || 0) + 1;
    return { month, counts };
  };

  /** How many real orders this person paid for before this one. */
  async function earlierOrders(order, orderId) {
    const email = String(order.customer?.email || "").trim();
    if (!email) return 0;
    const found = new Map();
    for (const address of new Set([email, email.toLowerCase()])) {
      const snap = await db.collection("orders").where("customer.email", "==", address).limit(LOOK_BACK).get();
      snap.docs.forEach((d) => found.set(d.id, d.data()));
    }
    found.delete(orderId);
    return [...found.values()].filter(countsForRules).length;
  }

  /** An order was just paid. Answers which rules ran. */
  async function orderPaid(orderId, order) {
    const mine = await rules();
    const on = ORDER_RULES.filter((id) => mine[id].on);
    if (!on.length || !countsForRules(order)) return [];
    const earlier = mine.first.on || mine.regular.on ? await earlierOrders(order, orderId) : 0;
    const hits = on.filter((id) => ruleMatches(id, order, mine, { earlier, home: home() }));
    if (!hits.length) return [];
    const at = now().toISOString();
    const email = String(order.customer?.email || "").trim().toLowerCase();
    const opsRef = db.collection("order-operations").doc(orderId);
    const personRef = hits.includes("regular") ? db.collection("customerNotes").doc(noteId(email)) : null;
    const did = await db.runTransaction(async (tx) => {
      const [opsSnap, runsSnap, person] = await Promise.all([tx.get(opsRef), tx.get(runs()), personRef ? tx.get(personRef) : null]);
      const ops = opsSnap.data() || {};
      if (ops.rulesRun) return [];
      const next = { ...ops, rulesRun: at, updatedAt: at }, said = [];
      if (hits.includes("big")) { next.marks = [...new Set([...(ops.marks || []), mine.big.mark])]; said.push(`A rule marked this order ${mine.big.mark}.`); }
      if (hits.includes("first")) { const text = mine.first.todo[0].toUpperCase() + mine.first.todo.slice(1); next.todo = { text }; said.push(`A rule left a reminder: ${text}. It's their first order.`); }
      if (hits.includes("abroad") && !ops.hold) { next.hold = `Going to ${countryName(order.customer.address.country)}. Check it before it leaves.`; said.push("A rule is holding this order for you to check, because it leaves the country."); }
      if (person) {
        const was = person.data() || {}, tags = Array.isArray(was.tags) ? was.tags : [];
        if (!tags.includes(mine.regular.group)) tx.set(personRef, { ...was, email: was.email || email, note: was.note || "", tags: [...tags, mine.regular.group], updatedAt: at });
        said.push(`A rule put this customer in ${mine.regular.group}.`);
      }
      next.activity = [...(ops.activity || []), ...said.map((message) => ({ type: "event", message, createdAt: at }))];
      tx.set(opsRef, next);
      tx.set(runs(), counted(runsSnap.data(), hits));
      return hits;
    });
    // The order already carries its mark, so an email that fails is only logged.
    if (did.includes("big") && mine.big.email) await Promise.resolve(emailBigOrder(orderId, order, mine.big)).catch((err) => console.error(`The big order email for ${orderId} didn't go:`, err?.message || err));
    return did;
  }

  /** A product was saved: hide it when it just sold out, bring it back when it is in stock again. */
  async function productSaved(ref, before, after) {
    const might = after?.hiddenSoldOut || soldOutStep(before, after, true, now());
    if (!might) return null;
    const { on } = after.hiddenSoldOut ? { on: false } : (await rules()).soldOut;
    if (!soldOutStep(before, after, on, now())) return null;
    return db.runTransaction(async (tx) => {
      const [snap, runsSnap] = [await tx.get(ref), await tx.get(runs())];
      const fresh = snap.exists ? snap.data() : null;
      // Read again: a restock may have landed since.
      let step = fresh && soldOutStep(before, fresh, on, now());
      if (!step) return null;
      // Colophon took it down meanwhile: it stays off, and back in stock is news to nobody (shared/takenDown).
      if (step === "show" && takenDownOf(ref.id, (await tx.get(db.collection("platform").doc("takenDown"))).data?.())) return null;
      const at = now().toISOString();
      if (step === "hide") { tx.update(ref, { status: "draft", hiddenSoldOut: at, updatedAt: at }); tx.set(runs(), counted(runsSnap.data(), ["soldOut"])); }
      if (step === "show") tx.update(ref, { status: "published", hiddenSoldOut: remove(), updatedAt: at });
      if (step === "forget") tx.update(ref, { hiddenSoldOut: remove() });
      return step;
    });
  }

  return { rules, orderPaid, productSaved };
}

module.exports = { ruleDesk };
