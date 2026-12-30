// The shop card in Google Wallet (30 December 2026). The platform holds the one issuer account (LMB-PLATFORM
// services/wallet); this asks its door, proving who the shop is with its service key, like texts.
//
//   shopCards/{key}.google  { at, words, lang, sent, until }   there once the customer pressed Google's button
//                           words, lang: the shop's words in their language, so a later change reads the same
//                           told: how many rewards they had earned when the last one was said
//                           sent: what Google last got (a hash), so nothing is sent twice; until: when the visit on it is over
//
// A card follows what it shows: points and gift cards (index.js walletPoints, walletGiftCards), visits (bookingHooksOut)
// and the shop's look (onPoliciesChanged). None of it ever throws: the card in their account is always right by itself.
"use strict";
const crypto = require("crypto");
const { cardLines, cleanShopCard, shopAddressLine, CARD_PICTURES } = require("./shared/shopCard");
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

const ENGLISH = { name: "Name", points: "Points", reward: "Next reward", off: "{amount} off", gift: "Gift cards", visit: "Next visit", plan: "Member", ready: "{amount} off is ready for you" };
/** The words the page sent, held to size; anything missing is said in English. */
const cleanWords = (raw) => Object.fromEntries(Object.entries(ENGLISH).map(([key, word]) => [key, String(typeof raw?.[key] === "string" ? raw[key] : "").replace(/\s+/g, " ").trim().slice(0, key === "ready" ? 80 : 40) || word]));
const cleanLang = (raw) => (/^[a-z]{2}(-[A-Za-z]{2})?$/.test(raw || "") ? raw : "en");

/** The shop's look as the platform takes it. Google needs PNG or JPG files, so the drawings are kept as files too (public/card-art). */
function lookOf(website, site, setupName) {
  const card = cleanShopCard(website?.shopCard), name = pressName(website, setupName), base = site.replace(/\/+$/, "");
  const icon = String(website?.design?.storefront?.faviconUrl || website?.design?.faviconUrl || "").trim();
  const letter = name.normalize("NFD").charAt(0).toUpperCase();
  return {
    name, colour: card.colour, site: base,
    // Only while it is the address the place was looked up for: a shop that moved is never announced at its old door.
    ...(card.speaks.nearby && card.place && card.place.of === shopAddressLine(website?.location) ? { place: { lat: card.place.lat, lng: card.place.lng } } : {}),
    picture: CARD_PICTURES.includes(card.picture) ? `${base}/card-art/${card.picture}.png` : card.picture,
    logo: /^https:\/\/\S+$/.test(icon) && !/\.(svg|ico)(\?|$)/i.test(icon) ? icon : `${base}/card-art/${/[A-Z]/.test(letter) ? letter.toLowerCase() : "shop"}.png`,
  };
}

function createWalletCards({ db, door, cardMoney, site, setupName, sign, zone, now = () => Date.now() }) {
  let kept = null; // { at, open }
  const website = async () => (await db.collection("settings").doc("website").get()).data() || {};
  const quietly = (name, work) => async (...args) => { try { return await work(...args); } catch (err) { console.warn(`wallet card ${name}:`, err?.message || err); return undefined; } };

  /** In the shop's own money. */
  const price = (minor) => `${sign()}${(minor / 100).toLocaleString("en", { minimumFractionDigits: minor % 100 ? 2 : 0 })}`;

  /** One card as the platform takes it, and when the visit on it is over. */
  async function personOf(card, look, { words, lang }) {
    const [money, facts] = await Promise.all([cardMoney(card.email), cardFacts(db, look, card.email, card.name, now())]);
    // Always with the date: a card can sit in a wallet for weeks.
    const when = (iso) => new Intl.DateTimeFormat(lang, { timeZone: zone(), month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
    const { top, lines } = cardLines(look.shows, { ...money, ...facts }, words, price, when);
    // Google shows their name in its own place.
    return { person: { key: cardKey(card.email), code: card.code, name: facts.name, points: top, lines: lines.filter((l) => l.label !== words.name) }, until: look.shows.visit && facts.visit ? facts.visit : "" };
  }
  const hash = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);

  /** Bring one wallet card up to date, when there is one and it changed. */
  const freshen = quietly("refresh", async (key, { tell = false } = {}) => {
    const ref = db.collection(CARDS).doc(key), card = (await ref.get()).data();
    if (!card?.google) return;
    const look = await liveCard(db);
    if (!look) return;
    const { person, until } = await personOf(card, look, card.google), sent = hash(person);
    if (sent === card.google.sent) { if (until !== card.google.until) await ref.update({ google: { ...card.google, until } }); return; }
    if ((await door("change", { person: { ...person, ...(tell ? { tell: true } : {}) } })).ok) await ref.update({ google: { ...card.google, sent, until } });
  });

  /** Their points changed (loyalty/{key}): the card follows, and says so when the shop lets it. A reward is said once. */
  const pointsMoved = quietly("points", async (key, before, after) => {
    const look = await liveCard(db), earned = Number(after?.rewards) || 0, more = earned > (Number(before?.rewards) || 0);
    const up = (Number(after?.points) || 0) > (Number(before?.points) || 0);
    await freshen(key, { tell: up && !more && Boolean(look?.speaks.points) });
    if (!more || !look?.speaks.reward) return;
    const ref = db.collection(CARDS).doc(key), card = (await ref.get()).data();
    if (!card?.google || (Number(card.google.told) || 0) >= earned) return;
    const minor = (await cardMoney(card.email)).points?.rewardMinor;
    if (!minor) return;
    const { ready } = cleanWords(card.google.words), title = pressName(await website(), setupName());
    const said = await door("say", { note: { id: `reward-${earned}`, title, text: ready.replace("{amount}", () => price(minor)) }, keys: [key] });
    if (said.ok) await ref.update({ google: { ...card.google, told: earned } });
  });

  return {
    freshen, pointsMoved,
    /** A note to phones: `keys`, or everyone. { ok, reached }, reached null when Google doesn't say how many. */
    say: (note, keys) => door("say", { note, ...(keys ? { keys } : {}) }),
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
      await ref.update({ google: { ...(card.google?.told ? { told: card.google.told } : {}), at: new Date(now()).toISOString(), ...google, sent: hash(person), until } });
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
