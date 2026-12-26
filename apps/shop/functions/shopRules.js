// What the owner asked the helper to remember (shop helper plan, step 7): a short list they can read and clear.
// Only the owner's own words and picks go in, never anything a customer wrote. Kept in `helperRules/main` (server only).
//
//   never_sale  { productId }        a sale leaves it out (shopActions.js)
//   keep_stock  { productId, keep }  the morning list says when there are fewer (shopNotices.js)
//   note        { text }             how the owner likes things, for asking and writing
//
//   createShopRules({ db }) -> { list(), check(rules), add(rules), remove(id), notes() }
"use strict";

const COLLECTION = "helperRules";
const MAX_RULES = 40;
const MAX_NOTE = 200;

const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const isId = (value) => /^[A-Za-z0-9_-]{1,128}$/.test(value);
const keyOf = (rule) => (rule.kind === "note" ? `note:${rule.text.toLowerCase()}` : `${rule.kind}:${rule.productId}`);

/** The saved list, read with any `get` (a transaction's too). */
async function readRules(get, db) {
  const snap = await get(db.collection(COLLECTION).doc("main"));
  const rules = snap.exists ? snap.data().rules : null;
  return Array.isArray(rules) ? rules.filter((r) => r && typeof r.kind === "string") : [];
}

function createShopRules({ db, refuse = (message) => { const { Refused } = require("./shopActions"); throw new Refused(message); } }) {
  const doc = () => db.collection(COLLECTION).doc("main");
  const list = () => readRules((ref) => ref.get(), db);

  async function one(rule) {
    if (rule?.kind === "note") {
      const note = text(rule.text, MAX_NOTE);
      if (!note) refuse("Say what to remember.");
      return { kind: "note", text: note };
    }
    if (rule?.kind !== "never_sale" && rule?.kind !== "keep_stock") refuse("I can't remember that kind of thing.");
    const productId = text(rule.productId, 128);
    const snap = isId(productId) ? await db.collection("books").doc(productId).get() : null;
    if (!snap?.exists) refuse("There's no such product.");
    const title = text(snap.data().title, 120);
    if (rule.kind === "never_sale") return { kind: "never_sale", productId, text: `Never put ${title} on sale` };
    const keep = Number(rule.keep);
    if (!(Number.isInteger(keep) && keep >= 1 && keep <= 10000)) refuse("Say how many to keep, as a whole number.");
    if (snap.data().trackInventory !== true) refuse(`The shop doesn't count stock for ${title}.`);
    return { kind: "keep_stock", productId, keep, text: `Keep at least ${keep} of ${title}` };
  }

  /** The rules as they would be saved, written nowhere. */
  async function check(rules) {
    const asked = Array.isArray(rules) ? rules : [];
    if (!asked.length || asked.length > MAX_RULES) refuse("Say what to remember.");
    return Promise.all(asked.map(one));
  }

  async function add(rules) {
    const checked = await check(rules);
    return db.runTransaction(async (tx) => {
      const saved = await readRules((ref) => tx.get(ref), db);
      // A newer word on the same thing replaces the old one.
      const fresh = new Map(checked.map((r) => [keyOf(r), r]));
      const next = saved.filter((r) => !fresh.has(keyOf(r)));
      next.push(...[...fresh.values()].map((r) => ({ id: db.collection(COLLECTION).doc().id, ...r })));
      if (next.length > MAX_RULES) refuse(`I can remember ${MAX_RULES} things. Clear one first.`);
      tx.set(doc(), { rules: next });
      return next;
    });
  }

  async function remove(id) {
    return db.runTransaction(async (tx) => {
      const next = (await readRules((ref) => tx.get(ref), db)).filter((r) => r.id !== id);
      tx.set(doc(), { rules: next });
      return next;
    });
  }

  const notes = async () => (await list()).filter((r) => r.kind === "note").map((r) => r.text);

  return { list, check, add, remove, notes };
}

module.exports = { createShopRules, readRules, keyOf, MAX_RULES };
