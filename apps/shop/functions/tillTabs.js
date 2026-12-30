// Sell in person › Till: what a customer can pay with at the counter (their store credit, gift cards and rewards), spent
// on the server so one balance is never used twice, online and at the till, and never lost when a signal drops.
//
//   tillTabs/{key}   one per sale that has a customer, a gift card or a reward. `key` is made on the till, once per sale:
//     { state: "spent"|"back"|"sold", email, name, parts: [{ kind: "credit"|"card"|"reward", id, minor, last4?, code? }],
//       reward (its id, for the Points page), num, paidMinor, soldBy, day, at, updatedAt }
//
// Everything is safe to send twice. "spend" takes all of its parts or none, and only the amounts the till showed. "back"
// returns them once, and leaves a mark even when nothing was spent yet, so a "spend" that arrives late is refused. Server
// only; the privacy export and erase cover it. Cash and cards stay with the till: this never takes or refunds money.
"use strict";
const { giftCardProblem, availableMinor, activeHolds, withHistory, giftCardId, last4, GIFT_CARD_MESSAGES } = require("./giftCards");
const { giftCardsFor } = require("./privacyData");
const { cardHolder, countScan } = require("./customerCards");

const KEY = /^[a-z0-9-]{12,60}$/;
const EMAIL = /^[^\s@/]{1,64}@[^\s@/]{1,190}\.[^\s@/]{2,}$/;
const MAX_PARTS = 6;
const TAKES = { credit: "card", card: "card", reward: "reward" };
const lower = (value) => String(value || "").trim().toLowerCase();
const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const whole = (value) => (Number.isInteger(value) && value > 0 ? value : 0);

class TillError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

/** Credit the shop owes this person (made from one of their orders or given by the owner), not a present they were sent. */
const isCredit = (card, email) => card.source === "admin" && !!card.orderId && (lower(card.purchaserEmail) === email || lower(card.recipientEmail) === email);
/** A gift card someone else bought for them. One they bought themselves may be a present, so the till waits for its code. */
const isTheirs = (card, email) => lower(card.recipientEmail) === email && lower(card.purchaserEmail) !== email;

/** Why a reward can't be used at the till now, or "". */
function rewardProblem(code, email, today) {
  if (!code || code.isActive === false || lower(code.allowedCustomerEmails) !== email || code.type !== "fixed") return "This reward isn't theirs.";
  if (code.usageLimit && (Number(code.usageCount) || 0) >= code.usageLimit) return "This reward was already used.";
  if (code.expiryDate && String(code.expiryDate).slice(0, 10) < today) return "This reward has run out.";
  return "";
}

/** deps: { db, requireAdmin, shopTestMode, today, publicErrorMessage, givePoints(email, key, paidMinor, name), pointsOf(email), now? } */
function tillTabs({ db, requireAdmin, shopTestMode, today, publicErrorMessage, givePoints, pointsOf, now = () => new Date() }) {
  const tabRef = (key) => db.collection("tillTabs").doc(key);
  const cardRef = (id) => db.collection("giftCards").doc(id);
  const rewardRef = (id) => db.collection("discounts").doc(id);

  /** What this person can pay with now. */
  async function look(email) {
    const testMode = await shopTestMode();
    const [cards, codes, points] = await Promise.all([
      giftCardsFor(db, email), db.collection("discounts").where("allowedCustomerEmails", "==", email).limit(50).get(), pointsOf(email).catch(() => null),
    ]);
    const usable = cards.map((d) => ({ id: d.id, card: d.data() })).filter(({ card }) => !giftCardProblem(card, { now: now(), testMode }))
      .map(({ id, card }) => ({ id, card, leftMinor: availableMinor(card, "", now().getTime()) })).filter((c) => c.leftMinor > 0);
    const row = ({ id, card, leftMinor }) => ({ id, last4: String(card.last4 || ""), leftMinor });
    return {
      credit: usable.filter(({ card }) => isCredit(card, email)).map(row), cards: usable.filter(({ card }) => !isCredit(card, email) && isTheirs(card, email)).map(row),
      rewards: codes.docs.filter((d) => !rewardProblem(d.data(), email, today())).map((d) => ({ id: d.id, minor: Math.round(Number(d.data().value) * 100), until: String(d.data().expiryDate || ""), birthday: d.data().madeFor === "birthday" }))
        .filter((r) => r.minor > 0).sort((a, b) => a.until.localeCompare(b.until)),
      points,
    };
  }

  /** A gift card by its code, typed or scanned. */
  async function card(code) {
    const id = giftCardId(code);
    const snap = id ? await cardRef(id).get() : null;
    const found = snap?.exists ? snap.data() : null;
    const problem = giftCardProblem(found, { now: now(), testMode: await shopTestMode() });
    if (problem) throw new TillError(GIFT_CARD_MESSAGES[problem], problem === "not_found" ? 404 : 409);
    const leftMinor = availableMinor(found, "", now().getTime());
    if (!leftMinor) throw new TillError(GIFT_CARD_MESSAGES.held, 409);
    return { id, last4: last4(code), leftMinor };
  }

  /** Whose shop card was scanned (customerCards.js), and what they can pay with. */
  async function person(code) {
    const who = await cardHolder(db, code);
    if (!who) throw new TillError("We don't know this card. Find them by name instead.", 404);
    return { ...who, can: await look(who.email) };
  }

  function cleanParts(value) {
    if (!Array.isArray(value) || !value.length || value.length > MAX_PARTS) throw new TillError("Nothing to use.");
    const parts = value.map((p) => ({ kind: p?.kind, id: String(p?.id || ""), minor: whole(p?.minor) }));
    if (parts.some((p) => !Object.hasOwn(TAKES, p.kind) || !/^[\w-]{6,128}$/.test(p.id) || !p.minor)) throw new TillError("Something about this payment isn't right. Go back to the till and try again.");
    if (new Set(parts.map((p) => p.id)).size !== parts.length) throw new TillError("The same card can't be used twice in one sale.");
    if (parts.filter((p) => p.kind === "reward").length > 1) throw new TillError("One reward for each sale.");
    return parts;
  }

  async function spend(key, body, by) {
    const parts = cleanParts(body.parts), email = EMAIL.test(lower(body.email)) ? lower(body.email) : "";
    const testMode = await shopTestMode(), at = now().toISOString();
    return db.runTransaction(async (tx) => {
      const [tab, ...snaps] = await Promise.all([tx.get(tabRef(key)), ...parts.map((p) => tx.get(TAKES[p.kind] === "card" ? cardRef(p.id) : rewardRef(p.id)))]);
      if (tab.exists) {
        // The same sale sent again after a dropped answer: what was taken stands. Anything else needs a fresh sale.
        const was = tab.data();
        if (was.state === "spent" && JSON.stringify(was.parts.map((p) => [p.kind, p.id, p.minor])) === JSON.stringify(parts.map((p) => [p.kind, p.id, p.minor]))) return { parts: was.parts };
        throw new TillError("This sale was already finished or undone. Go back to the till and try again.", 409);
      }
      const kept = parts.map((part, i) => {
        const data = snaps[i].exists ? snaps[i].data() : null;
        if (part.kind === "reward") {
          const problem = email ? rewardProblem(data, email, today()) : "Add the customer first.";
          if (problem) throw new TillError(problem, 409);
          if (part.minor > Math.round(Number(data.value) * 100)) throw new TillError("This reward is worth less than that. Go back to the till and try again.", 409);
          return { ...part, code: String(data.code || "") };
        }
        const problem = giftCardProblem(data, { now: now(), testMode });
        if (problem) throw new TillError(GIFT_CARD_MESSAGES[problem], 409);
        if (part.kind === "credit" && !(email && isCredit(data, email))) throw new TillError("This credit belongs to someone else.", 409);
        if (availableMinor(data, "", now().getTime()) < part.minor) throw new TillError("Some of this was just used somewhere else. Go back to the till and try again.", 409);
        return { ...part, last4: String(data.last4 || "") };
      });
      kept.forEach((part, i) => {
        const data = snaps[i].data();
        if (part.kind === "reward") return tx.update(snaps[i].ref, { usageCount: (Number(data.usageCount) || 0) + 1, updatedAt: at });
        tx.update(snaps[i].ref, {
          balanceMinor: Math.floor(Number(data.balanceMinor)) - part.minor, holds: activeHolds(data.holds, now().getTime()),
          history: withHistory(data, { type: "redeemed", minor: part.minor, till: key, reason: "Used at the till", actor: by, at }), updatedAt: at,
        });
      });
      tx.set(tabRef(key), { state: "spent", email, name: text(body.name, 120), parts: kept, reward: kept.find((p) => p.kind === "reward")?.id || "", by, at, updatedAt: at });
      return { parts: kept };
    });
  }

  /** The sale was undone, or never went through: everything it took goes back, once. */
  async function back(key, by) {
    const at = now().toISOString();
    return db.runTransaction(async (tx) => {
      const tab = await tx.get(tabRef(key));
      const was = tab.exists ? tab.data() : null;
      if (was?.state === "sold") throw new TillError("This sale is already in your records, so it can't be undone here.", 409);
      if (was?.state === "back") return { ok: true };
      const parts = was?.parts || [];
      const snaps = await Promise.all(parts.map((p) => tx.get(TAKES[p.kind] === "card" ? cardRef(p.id) : rewardRef(p.id))));
      parts.forEach((part, i) => {
        if (!snaps[i].exists) return;
        const data = snaps[i].data();
        if (part.kind === "reward") return tx.update(snaps[i].ref, { usageCount: Math.max(0, (Number(data.usageCount) || 0) - 1), updatedAt: at });
        tx.update(snaps[i].ref, { balanceMinor: Math.floor(Number(data.balanceMinor) || 0) + part.minor, history: withHistory(data, { type: "refunded", minor: part.minor, till: key, reason: "The till sale was undone", actor: by, at }), updatedAt: at });
      });
      tx.set(tabRef(key), { ...(was || { parts: [], email: "", name: "", by, at }), state: "back", updatedAt: at });
      return { ok: true };
    });
  }

  /** The sale is in the records: the customer's part of it, and their points for what they paid. */
  async function sold(key, body, by) {
    const email = EMAIL.test(lower(body.email)) ? lower(body.email) : "", at = now().toISOString();
    const paidMinor = Math.min(100_000_000, Math.max(0, Math.round(Number(body.paidMinor) || 0)));
    await db.runTransaction(async (tx) => {
      const tab = await tx.get(tabRef(key));
      const was = tab.exists ? tab.data() : { parts: [], by, at };
      if (was.state === "sold") return;
      if (was.state === "back") throw new TillError("This sale was undone.", 409);
      const day = /^\d{4}-\d{2}-\d{2}$/.test(body.day) ? body.day : today();
      const scanned = body.scanned === true && email ? await countScan(db, tx, { email, paidMinor, day, at }) : null;
      scanned?.();
      tx.set(tabRef(key), {
        ...was, state: "sold", email: email || was.email || "", name: text(body.name, 120) || was.name || "", num: text(body.num, 40), paidMinor,
        soldBy: text(body.soldBy, 60), day, ...(scanned ? { scanned: true } : {}), updatedAt: at,
      });
    });
    // Counted once under the sale's key, so a repeat after a dropped answer adds nothing.
    const points = email && paidMinor ? await givePoints(email, key, paidMinor, text(body.name, 120)) : 0;
    return { ok: true, points };
  }

  // Action "till" { op, ... }: owner and staff only.
  async function handleTill(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    const body = req.body || {}, by = adminUser.email || adminUser.uid || "admin", key = String(body.key || "");
    try {
      if (["spend", "back", "sold"].includes(body.op) && !KEY.test(key)) throw new TillError("Something about this sale isn't right. Go back to the till and try again.");
      const email = lower(body.email);
      if (body.op === "look") { if (!EMAIL.test(email)) throw new TillError("Check the email address."); return res.status(200).json(await look(email)); }
      if (body.op === "card") return res.status(200).json(await card(body.code));
      if (body.op === "person") return res.status(200).json(await person(body.code));
      if (body.op === "spend") return res.status(200).json(await spend(key, body, by));
      if (body.op === "back") return res.status(200).json(await back(key, by));
      if (body.op === "sold") return res.status(200).json(await sold(key, body, by));
      throw new TillError("Unknown request.");
    } catch (err) {
      if (err instanceof TillError) return res.status(err.status).json({ error: err.message, refused: true });
      console.error("till:", err);
      return res.status(500).json({ error: publicErrorMessage(err) });
    }
  }

  return { handleTill };
}

module.exports = { tillTabs, isCredit, isTheirs, rewardProblem };
