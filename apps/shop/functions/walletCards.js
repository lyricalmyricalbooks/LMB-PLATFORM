// The shop card in Google Wallet (30 December 2026). The platform holds the one issuer account (LMB-PLATFORM
// services/wallet); this asks its door, proving who the shop is with its service key, like texts.
//
//   shopCards/{key}.google  { at, words, lang, sent, until }   there once the customer pressed Google's button
//                           words, lang: the shop's words in their language, so a later change reads the same
//                           sent: what Google last got (a hash), so nothing is sent twice; until: when the visit on it is over
//
// A card follows what it shows: points and gift cards (index.js walletPoints, walletGiftCards), visits (bookingHooksOut)
// and the shop's look (onPoliciesChanged). None of it ever throws: the card in their account is always right by itself.
"use strict";
const crypto = require("crypto");
const { cardLines, cleanShopCard, CARD_PICTURES } = require("./shared/shopCard");
const { pressName } = require("./shared/shopIdentity");
const { normEmail } = require("./orderAccess");
const { CARDS, cardFacts, cardKey, liveCard } = require("./customerCards");

const STATUS_MS = 5 * 60_000;

/** The platform's wallet door: `call(op, args)` → its answer, or { ok: false } on any trouble. */
function walletDoor({ url, shopId, serviceKey, fetch = globalThis.fetch, timeoutMs = 20_000 }) {
  return async (op, args = {}) => {
    const key = String(serviceKey() || "").trim();
    if (!url || !key) return { ok: false };
    try {
      const response = await fetch(`${url}/shop`, {
        method: "POST", headers: { "Content-Type": "application/json", "X-Shop-Id": String(shopId()), Authorization: `Bearer ${key}` },
        body: JSON.stringify({ op: `wallet.${op}`, args }), signal: AbortSignal.timeout(timeoutMs),
      });
      return (response.ok && await response.json().catch(() => null)) || { ok: false };
    } catch (err) {
      console.warn(`wallet ${op}:`, err?.message || err);
      return { ok: false };
    }
  };
}

const ENGLISH = { name: "Name", points: "Points", reward: "Next reward", off: "{amount} off", gift: "Gift cards", visit: "Next visit", plan: "Member" };
/** The words the page sent, held to size; anything missing is said in English. */
const cleanWords = (raw) => Object.fromEntries(Object.entries(ENGLISH).map(([key, word]) => [key, String(typeof raw?.[key] === "string" ? raw[key] : "").replace(/\s+/g, " ").trim().slice(0, 40) || word]));
const cleanLang = (raw) => (/^[a-z]{2}(-[A-Za-z]{2})?$/.test(raw || "") ? raw : "en");

/** The shop's look as the platform takes it. Google needs PNG or JPG files, so the drawings are kept as files too (public/card-art). */
function lookOf(website, site, setupName) {
  const card = cleanShopCard(website?.shopCard), name = pressName(website, setupName), base = site.replace(/\/+$/, "");
  const icon = String(website?.design?.storefront?.faviconUrl || website?.design?.faviconUrl || "").trim();
  const letter = name.normalize("NFD").charAt(0).toUpperCase();
  return {
    name, colour: card.colour, site: base,
    picture: CARD_PICTURES.includes(card.picture) ? `${base}/card-art/${card.picture}.png` : card.picture,
    logo: /^https:\/\/\S+$/.test(icon) && !/\.(svg|ico)(\?|$)/i.test(icon) ? icon : `${base}/card-art/${/[A-Z]/.test(letter) ? letter.toLowerCase() : "shop"}.png`,
  };
}

function createWalletCards({ db, door, cardMoney, site, setupName, sign, zone, now = () => Date.now() }) {
  let kept = null; // { at, open }
  const website = async () => (await db.collection("settings").doc("website").get()).data() || {};
  const quietly = (name, work) => async (...args) => { try { return await work(...args); } catch (err) { console.warn(`wallet card ${name}:`, err?.message || err); return undefined; } };

  /** One card as the platform takes it, and when the visit on it is over. */
  async function personOf(card, look, { words, lang }) {
    const [money, facts] = await Promise.all([cardMoney(card.email), cardFacts(db, look, card.email, card.name, now())]);
    // In the shop's own money, and always with the date: a card can sit in a wallet for weeks.
    const price = (minor) => `${sign()}${(minor / 100).toLocaleString("en", { minimumFractionDigits: minor % 100 ? 2 : 0 })}`;
    const when = (iso) => new Intl.DateTimeFormat(lang, { timeZone: zone(), month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
    const { top, lines } = cardLines(look.shows, { ...money, ...facts }, words, price, when);
    // Google shows their name in its own place.
    return { person: { key: cardKey(card.email), code: card.code, name: facts.name, points: top, lines: lines.filter((l) => l.label !== words.name) }, until: look.shows.visit && facts.visit ? facts.visit : "" };
  }
  const hash = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);

  /** Bring one wallet card up to date, when there is one and it changed. */
  const freshen = quietly("refresh", async (key) => {
    const ref = db.collection(CARDS).doc(key), card = (await ref.get()).data();
    if (!card?.google) return;
    const look = await liveCard(db);
    if (!look) return;
    const { person, until } = await personOf(card, look, card.google), sent = hash(person);
    if (sent === card.google.sent) { if (until !== card.google.until) await ref.update({ google: { ...card.google, until } }); return; }
    if ((await door("change", { person })).ok) await ref.update({ google: { ...card.google, sent, until } });
  });

  return {
    freshen,
    freshenFor: async (emails) => { for (const email of new Set(emails.map(normEmail).filter(Boolean))) await freshen(cardKey(email)); },
    /** Can cards go to Google Wallet now? Asked at most every five minutes. */
    async open() {
      if (kept && now() - kept.at < STATUS_MS) return kept.open;
      kept = { at: now(), open: (await door("status")).google === true };
      return kept.open;
    },
    /** The customer pressed the button: Google's page for their card, or "" when it couldn't be made. */
    add: async (email, asked) => {
      const ref = db.collection(CARDS).doc(cardKey(email)), look = await liveCard(db), card = (await ref.get()).data();
      if (!look || !card) return "";
      const google = { words: cleanWords(asked?.words), lang: cleanLang(asked?.lang) };
      const { person, until } = await personOf(card, look, google);
      const answer = await door("add", { look: lookOf(await website(), site(), setupName()), person });
      if (!answer.ok || !/^https:\/\/pay\.google\.com\//.test(answer.link || "")) return "";
      await ref.update({ google: { at: new Date(now()).toISOString(), ...google, sent: hash(person), until } });
      return answer.link;
    },
    /** The shop's name, colour, picture or icon changed: every card in a wallet changes with it. */
    lookChanged: quietly("look", async (before, after) => {
      const [was, is] = [before, after].map((w) => lookOf(w, site(), setupName()));
      if (JSON.stringify(was) === JSON.stringify(is) || !(await liveCard(db))) return;
      if ((await db.collection(CARDS).where("google.at", ">", "").limit(1).get()).empty) return;
      await door("change", { look: is });
    }),
    /** Cards still showing a visit that is over. */
    pastVisits: quietly("visits", async () => {
      const due = await db.collection(CARDS).where("google.until", ">", "").where("google.until", "<", new Date(now()).toISOString()).limit(50).get();
      for (const card of due.docs) await freshen(card.id);
    }),
    /** They asked to be forgotten: their card in Google Wallet is emptied. */
    forget: quietly("forget", (key) => door("forget", { key })),
  };
}

module.exports = { createWalletCards, walletDoor, lookOf };
