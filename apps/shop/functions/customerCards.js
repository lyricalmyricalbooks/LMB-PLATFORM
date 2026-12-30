// The shop card: one card for each customer, made the first time they open it, and scanned at the till to say who they are.
//
//   shopCards/{sha256(email)}   { code, email, name, at, lastScanAt?, scans }   server only
//   shopCardMonths/{YYYY-MM}    { scans, salesMinor }: till sales that began with a scanned card, counted once each
//
// A code only says whose card it is, and only staff can ask (tillTabs.js "person"): it spends nothing by itself. The till
// then works as if the person had been found by name. How the card looks is public, in settings/website `shopCard`
// (shared/shopCard.ts). The privacy export and erase cover shopCards; the months hold no names.
"use strict";
const crypto = require("crypto");
const { cardCodeFrom, cleanCardCode, cleanShopCard } = require("./shared/shopCard");
const { websiteOf } = require("./featureGate");
const { featureOn } = require("./shared/featureSwitches");

const CARDS = "shopCards", MONTHS = "shopCardMonths";
const cardKey = (email) => crypto.createHash("sha256").update(email).digest("hex");
/** Members whose plan shows on the card. */
const MEMBER = ["trial", "active", "ending", "pastDue"];

/** The shop's card, or null while the platform or the owner has it off, or there are no customer accounts to keep it in. */
async function liveCard(db) {
  const website = await websiteOf(db), card = cleanShopCard(website.shopCard), design = website.design || {};
  const accounts = featureOn(website, "accounts") && (design.storefront?.customerAccounts ?? design.customerAccounts) !== false;
  return card.on && accounts && featureOn(website, "shopcard") ? card : null;
}

/** What the card says beside points and gift cards: their name, their next visit and what they belong to. Only what the shop shows. */
async function cardFacts(db, card, email, name, nowMs = Date.now()) {
  const rows = async (query) => (await query.limit(200).get()).docs.map((d) => d.data());
  const [visits, plans] = await Promise.all([
    card.shows.visit ? rows(db.collection("bookings").where("customer.email", "==", email)) : [],
    card.shows.plan ? rows(db.collection("memberships").where("customer.email", "==", email)) : [],
  ]);
  const next = visits.filter((b) => b.status === "confirmed" && Date.parse(b.start) > nowMs).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0];
  return { name: String(name || "").trim().slice(0, 60), visit: next ? next.start : "", plan: String(plans.find((m) => MEMBER.includes(m.state))?.plan?.name || "").slice(0, 60) };
}

/** This person's card, made if they have none. Safe to ask twice: a second ask finds the first one's code. */
async function cardOf(db, email, name) {
  const ref = db.collection(CARDS).doc(cardKey(email));
  return db.runTransaction(async (tx) => {
    const was = await tx.get(ref);
    if (was.exists && cleanCardCode(was.data().code)) return was.data().code;
    const code = cardCodeFrom(crypto.randomBytes(20));
    tx.set(ref, { code, email, name: String(name || "").trim().slice(0, 120), at: new Date().toISOString(), scans: 0 });
    return code;
  });
}

/** Whose card was scanned, or null. */
async function cardHolder(db, raw) {
  const code = cleanCardCode(raw);
  if (!code) return null;
  const found = (await db.collection(CARDS).where("code", "==", code).limit(1).get()).docs[0]?.data();
  return found?.email ? { email: found.email, name: String(found.name || "") } : null;
}

/** One finished till sale that began with a scan. Called inside the sale's own transaction, before its writes. */
async function countScan(db, tx, { email, paidMinor, day, at }) {
  const card = db.collection(CARDS).doc(cardKey(email)), month = db.collection(MONTHS).doc(day.slice(0, 7));
  const [was, sums] = await Promise.all([tx.get(card), tx.get(month)]);
  return () => {
    if (was.exists) tx.update(card, { scans: (Number(was.data().scans) || 0) + 1, lastScanAt: at });
    const now = sums.exists ? sums.data() : {};
    tx.set(month, { scans: (Number(now.scans) || 0) + 1, salesMinor: (Number(now.salesMinor) || 0) + paidMinor });
  };
}

function shopCardPage({ db, requireAdmin, publicErrorMessage, today, notes = null }) {
  const count = async (query) => Number((await query.count().get()).data().count) || 0;
  // Action "shopCardPage": how the card is going. Owner and staff only.
  return async function handleShopCardPage(req, res) {
    if (!(await requireAdmin(req, res))) return;
    try {
      const month = today().slice(0, 7), cards = db.collection(CARDS);
      const [carried, joined, sums, phones] = await Promise.all([count(cards), count(cards.where("at", ">=", month)), db.collection(MONTHS).doc(month).get(), notes?.look() ?? null]);
      const now = sums.exists ? sums.data() : {};
      return res.status(200).json({ cards: carried, joined, scans: Number(now.scans) || 0, salesMinor: Number(now.salesMinor) || 0, phones });
    } catch (err) {
      console.error("shopCardPage:", err);
      return res.status(500).json({ error: publicErrorMessage(err) });
    }
  };
}

/** The line in the order email that offers the card, or "" while it isn't offered there. */
async function cardEmailSection(db, { say, siteLink, escapeHtml }) {
  const card = await liveCard(db).catch(() => null);
  if (!card?.inReceipts) return "";
  return `<div style="margin-top:28px;padding:20px 24px;background:#f4f2ec;border-radius:16px;">
            <p style="font-size:15px;margin:0 0 6px;line-height:1.4;color:#1f1e1b;"><strong>${say("Keep our card on your phone")}</strong></p>
            <p style="font-size:13px;margin:0;line-height:1.6;"><a href="${escapeHtml(siteLink("/account/card"))}" style="color:#1f1e1b;">${say("Open your card")}</a></p>
          </div>`;
}

module.exports = { liveCard, cardFacts, cardOf, cardHolder, countScan, shopCardPage, cardEmailSection, cardKey, CARDS };
