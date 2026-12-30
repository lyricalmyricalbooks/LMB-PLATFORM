// Donations & tips (beta; LMB-PLATFORM tasks/todo/2026-11-18-giving-g1.md). A shop takes gifts on its Support page: the
// giver picks or types an amount, may cover the card fee, give in someone's honour or memory and stay anonymous, then
// pays on the shop's own card page (Stripe or Square, no shop order, no sales tax; the order webhook ignores it). A
// thank-you email goes to the giver and a short note to the owner.
//
// On only while both switches are: the platform's (`platform/features` › `ways.giving`, the control room) and the
// owner's (`firstWeek/start` › `ways.giving`, Settings › Ways to sell). Every public action checks them first.
//
// Records, all server-only (no rule opens them to a browser; the admin reads through `givingAdmin`):
//   givingSettings/main     the owner's choices (shared/givingRules `cleanGivingSettings`)
//   gifts/{id}              one gift: `held` while the giver pays, then `paid`, `cancelled` (page closed unpaid) or
//                           `refunded`
//   givingBlocked/{day}     tries refused that day by the card-testing guard, per reason (the admin and the control room
//                           show them)
//   givingSecret/key        the shop's own key for the page's form token
//   fundraisers/{id}        a fundraiser (G2): title, story, goal, last day, `draft`/`live`/`ended`, and the server's own
//                           count of what it raised (`raisedMinor`, `supporters`, `wallEntries`), changed only when a
//                           gift given to it is paid or refunded. One runs at a time. Its `rewards` (G2b) each carry the
//                           server's `taken`: raised when a gift claims one at giftStart (inside the same transaction, so
//                           a limit can't be passed), lowered when that gift's page closes unpaid or it is refunded, and
//                           raised again if a closed page turns out paid (the giver paid, so they get it even past the limit).
//   givingReceipts/{year}   the next tax receipt number of that year (`test-<year>` for test gifts), raised in the same
//                           transaction that gives a gift its receipt (G3, shared/charityReceipts): numbers never repeat
//   givingPledges/{id}      a monthly gift (M3d): `held` while the giver is on the card page, `active` once the
//                           subscription runs, `ended` when it stops. Each paid month becomes its own `gifts` record
//                           (`pledgeId`, fixed id from the invoice, so never twice) and goes through confirmPaid like any gift.
//   fundraiserUpdates/{id}  an update emailed to a fundraiser's givers (G2c, fundraiserUpdates.js, passed in as `updates`)
//
// Card-testing guard (people trying stolen cards with small gifts): the lowest gift is $5 (shared/givingRules MIN_GIFT_MINOR);
// one visitor may open GIFT_PAGES_PER_HOUR card pages an hour and one email GIFT_PAGES_PER_EMAIL; the page's form token
// must be at least FORM_MIN_SECONDS old (a person reads the page first) and a hidden field only bots fill in must be
// empty. The card page itself takes one payment. Every refusal is counted in `givingBlocked`.
//
// Public actions (through validateDiscountCode, rate limited): givingInfo, giftStart, giftView. Owner ops go through
// createStripeCheckoutSession `action: "givingAdmin"`. `sweep()` (inside bookingSweep, every 5 minutes) confirms a paid
// page nobody came back to and closes an unpaid one.
"use strict";

const crypto = require("crypto");
const { cleanGivingSettings, startingGivingSettings, giftAmountProblem, giftCharge, cleanGiver, centsOf, MIN_GIFT_MINOR, MAX_GIFT_MINOR, GIVING_MESSAGES } = require("./shared/givingRules");
const { waysOn } = require("./shared/waysToSell");
const { closedToNew } = require("./shared/featureSwitches");
const { markPagesChanged } = require("./catalogVersion");
const { cleanFundraiser, fundraiserState, publicFundraiser, wallWith, wallWithout, rewardProblem, rewardsWithTaken, cleanShipTo } = require("./shared/fundraiserRules");
const { dayOf: shopDayOf } = require("./shared/bookingTimes");
const { cleanCharity, cleanReceiptAddress, receiptEligibleMinor, receiptNumber, receiptCounterId, receiptAddressLine, CHARITY_MESSAGES } = require("./shared/charityReceipts");
const { shopTimeZone } = require("./shared/shopTimeZone");
const { watchReads, worthWaiting } = require("./cardPages");

/** How long a card page stays open; the sweep closes it after that. Stripe's shortest is 30 minutes. */
const PAGE_MINUTES = 31;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** Card pages one visitor may open in an hour, and one email address. */
const GIFT_PAGES_PER_HOUR = 5;
const GIFT_PAGES_PER_EMAIL = 3;
/** The page's form token: at least this old (a person reads before giving) and at most FORM_MAX_HOURS. */
const FORM_MIN_SECONDS = 3;
const FORM_MAX_HOURS = 6;
/** Gifts the admin lists, newest first. */
const MAX_LISTED = 500;
const BLOCK_REASONS = Object.freeze(["tooSmall", "tooMany", "bot"]);
const ID = /^[A-Za-z0-9_-]{6,40}$/;
const KEY = /^[a-f0-9]{48}$/;
const SESSION_ID = /^(cs_[A-Za-z0-9_]{8,200}|sqlink_[A-Za-z0-9_-]{1,192})$/;
const PUBLIC_GIVING_ACTIONS = Object.freeze(["givingInfo", "giftStart", "giftView", "pledgeView", "pledgeEnd"]);
/** How often the sweep re-reads a running monthly gift for new payments (an invoice event reads it at once too). */
const PLEDGE_CHECK_HOURS = 6;

const hash = (key) => crypto.createHash("sha256").update(String(key)).digest("hex");
const sameHash = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const fail = (res, status, error, code) => res.status(status).json({ error, ...(code ? { code } : {}) });
const moneyWords = (minor, currency, locale = "en-CA") => new Intl.NumberFormat(locale, { style: "currency", currency: String(currency || "CAD").toUpperCase() }).format(minor / 100);
const french = (locale) => /^fr\b/i.test(String(locale || ""));

// The fixed words of the thank-you email, in the giver's language (the page sends the browser's).
const WORDS = {
  en: {
    subject: (shop) => `Thank you for your gift to ${shop}`,
    heading: "Thank you",
    intro: (shop) => `Your gift to ${shop} came through. It makes a real difference.`,
    gift: "Your gift", fee: "Card fee you covered", total: "Paid", honour: "In honour of", memory: "In memory of",
    reward: "Your reward", rewardPost: "We'll post it to", rewardWhen: "Expected",
    anonymous: "You asked to stay anonymous, so your name won't be shown anywhere.",
    button: "See your gift",
    monthly: "This is your monthly gift. Thank you for giving every month.", manage: "Change or end your monthly gift",
    refundSubject: (shop) => `Your gift to ${shop} was refunded`,
    refundIntro: (shop) => `${shop} has refunded your gift.`,
    refundWhen: "The money goes back to the card you paid with, usually within 5 to 10 business days.",
    receiptCancelled: (n) => `Your tax receipt ${n} is cancelled.`,
    receiptTitle: { ca: "Official donation receipt for income tax purposes", us: "Receipt for your tax records" },
    receiptNo: "Receipt number", issued: "Date issued", received: "Gift received", donor: "Donor", amount: "Amount of gift",
    eligible: "Eligible amount of gift for tax purposes", charityNo: { ca: "Charity registration number", us: "Tax ID (EIN)" },
    signed: "Signed by", replaces: "Replaces receipt", cra: "Canada Revenue Agency: canada.ca/charities-giving",
    noGoods: "No goods or services were given in exchange for this gift.", test: "Test gift: this receipt can't be used for taxes.",
  },
  fr: {
    subject: (shop) => `Merci pour votre don à ${shop}`,
    heading: "Merci",
    intro: (shop) => `Votre don à ${shop} a bien été reçu. Il fait une vraie différence.`,
    gift: "Votre don", fee: "Frais de carte que vous avez couverts", total: "Payé", honour: "En l'honneur de", memory: "À la mémoire de",
    reward: "Votre récompense", rewardPost: "Nous l'enverrons à", rewardWhen: "Prévue",
    anonymous: "Vous avez demandé à rester anonyme : votre nom ne sera affiché nulle part.",
    button: "Voir votre don",
    monthly: "Ceci est votre don mensuel. Merci de donner chaque mois.", manage: "Modifier ou arrêter votre don mensuel",
    refundSubject: (shop) => `Votre don à ${shop} a été remboursé`,
    refundIntro: (shop) => `${shop} a remboursé votre don.`,
    refundWhen: "L'argent est remis sur la carte utilisée pour le paiement, habituellement en 5 à 10 jours ouvrables.",
    receiptCancelled: (n) => `Votre reçu fiscal ${n} est annulé.`,
    receiptTitle: { ca: "Reçu officiel de don aux fins de l'impôt sur le revenu", us: "Reçu pour vos dossiers fiscaux" },
    receiptNo: "Numéro du reçu", issued: "Date d'émission", received: "Don reçu le", donor: "Donateur", amount: "Montant du don",
    eligible: "Montant admissible du don aux fins de l'impôt", charityNo: { ca: "Numéro d'enregistrement de l'organisme", us: "Numéro fiscal (EIN)" },
    signed: "Signé par", replaces: "Remplace le reçu", cra: "Agence du revenu du Canada : canada.ca/organismes-bienfaisance-dons",
    noGoods: "Aucun bien ni service n'a été fourni en échange de ce don.", test: "Don d'essai : ce reçu ne peut pas servir aux impôts.",
  },
};

/** What the giver's own page may see of a gift (never payment ids or key hashes). */
function publicGift(id, g) {
  return {
    id, status: g.status, amountMinor: g.amountMinor || 0, feeMinor: g.feeMinor || 0, chargedMinor: g.chargedMinor || 0, currency: g.currency,
    name: g.customer?.name || "", anonymous: g.anonymous === true, honour: g.honour || null, paidAt: g.paidAt || "", refunded: g.status === "refunded",
    reward: g.reward ? { title: g.reward.title || "", ships: g.reward.ships === true, when: g.reward.when || "", sent: !!g.reward.sentAt } : null,
    receipt: g.receipt || null,
  };
}

/** The tax receipt block of an email (G3): the charity's wording for its kind, in the giver's language. */
function receiptHtml(receipt, charity, say, locale, escapeHtml) {
  if (!receipt || !charity) return "";
  const money = (minor) => escapeHtml(moneyWords(minor, receipt.currency, locale));
  const line = (label, value) => (value ? `<p style="margin:0 0 4px;"><strong>${label}:</strong> ${escapeHtml(value)}</p>` : "");
  const kind = charity.kind === "us" ? "us" : "ca";
  return `<div style="margin:20px 0 0;padding:16px;border:1px solid #ccc;">
    <p style="margin:0 0 10px;font-weight:bold;">${say.receiptTitle[kind]}</p>
    ${receipt.test ? `<p style="margin:0 0 8px;color:#a00;">${say.test}</p>` : ""}
    ${line(say.receiptNo, receipt.number)}${line(say.replaces, receipt.replaces)}
    ${line(say.issued, receipt.issuedOn)}${line(say.received, receipt.receivedOn)}
    ${line(say.donor, [receipt.name, receiptAddressLine(receipt.address)].filter(Boolean).join(", "))}
    <p style="margin:0 0 4px;"><strong>${say.amount}:</strong> ${money(receipt.eligibleMinor)}</p>
    ${kind === "ca" ? `<p style="margin:0 0 4px;"><strong>${say.eligible}:</strong> ${money(receipt.eligibleMinor)}</p>` : ""}
    <p style="margin:10px 0 4px;">${escapeHtml(charity.name)}, ${escapeHtml(charity.address)}</p>
    ${line(say.charityNo[kind], charity.number)}${kind === "ca" ? line(say.signed, charity.signer) : ""}
    <p style="margin:8px 0 0;font-size:12px;">${kind === "ca" ? say.cra : say.noGoods}</p>
  </div>`;
}

/** A gift as the admin lists it: the giver's details are the owner's to see, even when the giver stays anonymous to others. */
const adminGift = (id, g) => ({
  id, status: g.status, name: g.customer?.name || "", email: g.customer?.email || "", anonymous: g.anonymous === true, honour: g.honour || null, note: g.note || "",
  amountMinor: g.amountMinor || 0, feeMinor: g.feeMinor || 0, chargedMinor: g.chargedMinor || 0, currency: g.currency,
  createdAt: g.createdAt || "", paidAt: g.paidAt || "", refundedAt: g.refundedAt || "", test: g.mode === "test",
  fundraiserId: g.fundraiserId || "",
  reward: g.reward ? { id: g.reward.id || "", title: g.reward.title || "", ships: g.reward.ships === true, when: g.reward.when || "", sentAt: g.reward.sentAt || "" } : null,
  shipTo: g.shipTo || null,
  receipt: g.receipt || null, receiptHistory: Array.isArray(g.receiptHistory) ? g.receiptHistory : [],
  receiptAsked: g.receiptAsked === true, receiptAddress: g.receiptAddress || null,
});

/** One line of an address, for the emails and the admin. */
const shipToLine = (a) => (a ? [a.name, a.street, a.street2, a.city, a.state, a.zip, a.country].filter(Boolean).join(", ") : "");

/** A fundraiser as the owner sees it: what anyone sees, plus when it started and ended. */
const adminFundraiser = (id, f, today) => ({
  ...publicFundraiser(id, f, today), status: f.status || "draft", createdAt: f.createdAt || "", startedAt: f.startedAt || "", endedAt: f.endedAt || "",
  // The owner sees every reward in full, with how many were taken.
  rewards: (Array.isArray(f.rewards) ? f.rewards : []).map((r) => ({ id: r.id, title: r.title || "", description: r.description || "", minMinor: r.minMinor || 0, limit: r.limit || 0, ships: r.ships === true, when: r.when || "", taken: r.taken || 0 })),
});

function givingActions({
  db, requireAdmin, payments, shopTestMode, hitLimit, LIMITS, siteLink, shopName = () => "", currency,
  sendEmail = async () => {}, emailBrand = async () => ({}), ownerEmail = () => "",
  updates = null,
  escapeHtml, risoLayout, risoButton, now = () => new Date(), timeZone = shopTimeZone,
  randomId = () => crypto.randomBytes(12).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 16).padEnd(8, "0"),
  randomKey = () => crypto.randomBytes(24).toString("hex"),
}) {
  const gifts = () => db.collection("gifts");
  const settingsRef = () => db.collection("givingSettings").doc("main");
  const blockedRef = (day) => db.collection("givingBlocked").doc(day);
  const fundraisers = () => db.collection("fundraisers");
  /** The shop's own day (YYYY-MM-DD in its time zone): a fundraiser runs to the end of its last day there. */
  const shopToday = (ms = now().getTime()) => shopDayOf(ms, timeZone());
  const receiptCounter = (year, test) => db.collection("givingReceipts").doc(receiptCounterId(year, test));
  /** A receipt from a counter read in the caller's transaction; `n` is the number used (the caller raises the counter). */
  function newReceipt(counter, gift, eligibleMinor, issuedOn, receivedOn, replaces = "") {
    const n = Math.max(1, Number(counter.exists ? counter.data().next : 1) || 1);
    const year = Number(issuedOn.slice(0, 4));
    return {
      n, number: receiptNumber(year, n, gift.mode === "test"), year: Number(receivedOn.slice(0, 4)), issuedOn, receivedOn, eligibleMinor,
      currency: gift.currency || currency(), name: String(gift.customer?.name || "").slice(0, 100),
      address: cleanReceiptAddress(gift.receiptAddress), status: "issued", cancelledOn: "", replaces, test: gift.mode === "test",
    };
  }

  /** The fundraiser running now, or null. Started ones whose last day passed count as ended. */
  async function liveFundraiser(today = shopToday()) {
    const snap = await fundraisers().where("status", "==", "live").limit(10).get();
    const doc = snap.docs.find((d) => fundraiserState(d.data(), today) === "live");
    return doc ? { id: doc.id, data: doc.data() } : null;
  }
  const keyFits = (g, key) => KEY.test(String(key || "")) && (g.keyHashes || []).some((h) => sameHash(h, hash(key)));
  const pledges = () => db.collection("givingPledges");
  const pledgeUrl = (id, key) => siteLink(`/support?pledge=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`);
  const giftUrl = (id, key) => siteLink(`/support?gift=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`);
  const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

  /** Both switches: the platform lets this shop take gifts, and the owner turned it on. */
  async function featureOn({ forNew = false } = {}) {
    const [features, start] = await Promise.all([
      db.collection("platform").doc("features").get().catch(() => null),
      db.collection("firstWeek").doc("start").get().catch(() => null),
    ]);
    const platform = features?.exists ? features.data() : null;
    // `forNew`: may somebody new start? Not once the control room closed it, though what was already sold is looked after.
    if (forNew && closedToNew(platform, "giving")) return false;
    return waysOn(platform, start?.exists ? start.data() : null).includes("giving");
  }
  async function readSettings() {
    const snap = await settingsRef().get().catch(() => null);
    return snap?.exists ? cleanGivingSettings(snap.data()) : startingGivingSettings();
  }
  /** Whether checkout may take a tip now: both switches on and the owner asks for tips. Read on every pricing. */
  async function tipsTaken() {
    if (!(await featureOn({ forNew: true }))) return false;
    return (await readSettings()).checkoutTip === true;
  }
  async function standalone() {
    const mode = (await shopTestMode()) ? "test" : "live";
    return { mode, checkout: await payments.standaloneCheckout(mode) };
  }

  // The website shows its Support links from `settings/website.givingLive`, which the pages already read. Kept in step
  // when the owner flips the switch (admin op `hint`) or saves the settings. Only a hint for showing a link: every
  // public action still checks the real switches. A shop with no website settings yet is left alone.
  // `givingTips` (the tip percents, empty when tips are off) tells the checkout page whether to ask for a tip.
  async function tellWebsite() {
    try {
      const live = await featureOn();
      const settings = await readSettings();
      const tips = live && settings.checkoutTip ? settings.tipPercents : [];
      const ref = db.collection("settings").doc("website");
      const snap = await ref.get();
      const had = snap.exists ? snap.data() : null;
      const hadTips = Array.isArray(had?.givingTips) ? had.givingTips : [];
      if (had && ((had.givingLive === true) !== live || hadTips.join(",") !== tips.join(","))) await ref.set({ givingLive: live, givingTips: tips }, { merge: true });
      if (live) await markPagesChanged(db);
      return live;
    } catch (err) {
      console.warn("giving: the website link wasn't updated:", err?.message || err);
      return null;
    }
  }

  // ── The card-testing guard ────────────────────────────────────────────────────────────────────────────────────

  /** The shop's own key for form tokens, made the first time it's needed. */
  async function formKey() {
    const ref = db.collection("givingSecret").doc("key");
    const snap = await ref.get();
    if (snap.exists && typeof snap.data()?.key === "string" && snap.data().key.length >= 32) return snap.data().key;
    const key = crypto.randomBytes(32).toString("hex");
    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(ref);
      if (!(fresh.exists && fresh.data()?.key)) tx.set(ref, { key, createdAt: now().toISOString() });
    });
    const again = await ref.get();
    return again.data()?.key || key;
  }
  const sign = (key, issued) => crypto.createHmac("sha256", key).update(`gift-form:${issued}`).digest("hex").slice(0, 32);
  async function formToken(nowMs) {
    return `${nowMs}.${sign(await formKey(), nowMs)}`;
  }
  /** A person's form: a token this shop gave out a few seconds to a few hours ago, and the hidden field left empty. */
  async function looksHuman(body, nowMs) {
    if (typeof body?.website === "string" && body.website.trim()) return false;
    const [issuedRaw, mac] = String(body?.form || "").split(".");
    const issued = Number(issuedRaw);
    if (!Number.isFinite(issued) || typeof mac !== "string" || mac.length !== 32) return false;
    if (nowMs - issued < FORM_MIN_SECONDS * 1000 || nowMs - issued > FORM_MAX_HOURS * HOUR) return false;
    return sameHash(mac, sign(await formKey(), issued));
  }
  /** Counts one refused try for the day (never throws: counting must not stop the answer). */
  async function countBlocked(reason, nowMs) {
    try {
      await db.runTransaction(async (tx) => {
        const ref = blockedRef(dayOf(nowMs));
        const snap = await tx.get(ref);
        const had = snap.exists ? snap.data() : {};
        tx.set(ref, { ...had, day: dayOf(nowMs), [reason]: (Number(had[reason]) || 0) + 1, total: (Number(had.total) || 0) + 1, updatedAt: new Date(nowMs).toISOString() });
      });
    } catch (err) {
      console.warn("giving: a blocked try wasn't counted:", err?.message || err);
    }
  }
  /** Refused tries in the last `days` days, per reason. */
  async function blockedSince(nowMs, days = 30) {
    const out = { tooSmall: 0, tooMany: 0, bot: 0, total: 0 };
    const refs = Array.from({ length: days }, (_, i) => blockedRef(dayOf(nowMs - i * 24 * HOUR)));
    const snaps = await Promise.all(refs.map((r) => r.get().catch(() => null)));
    for (const s of snaps) {
      if (!s?.exists) continue;
      for (const k of [...BLOCK_REASONS, "total"]) out[k] += Number(s.data()?.[k]) || 0;
    }
    return out;
  }

  // ── Emails ──────────────────────────────────────────────────────────────────────────────────────────────────

  /** The giver's thank-you (with a link to their own page) and the owner's note. Never throws. */
  async function tellThanks(id, g, key, { toOwner = true } = {}) {
    try {
      const to = g.customer?.email;
      if (!to) return false;
      const fr = french(g.locale);
      const say = fr ? WORDS.fr : WORDS.en;
      const locale = fr ? "fr-CA" : "en-CA";
      const brand = await emailBrand();
      const shop = brand.shopName || shopName() || "the shop";
      const settings = await readSettings();
      const layout = { logoUrl: brand.logoUrl || "", accent: brand.accent || "", theme: brand.theme || "light", shopName: shop };
      const line = (label, value) => `<p style="margin:0 0 4px;"><strong>${label}:</strong> ${escapeHtml(value)}</p>`;
      const thanks = settings.thanks ? `<p style="margin:0 0 16px;white-space:pre-line;">${escapeHtml(settings.thanks)}</p>` : "";
      await sendEmail({
        to,
        kind: "gift-thanks",
        subject: say.subject(shop),
        html: risoLayout(`
          <h2 style="margin:0 0 12px;">${say.heading}, ${escapeHtml(g.customer?.name || "")}</h2>
          <p style="margin:0 0 16px;">${escapeHtml(say.intro(shop))}</p>
          ${thanks}
          ${line(say.gift, moneyWords(g.amountMinor, g.currency, locale))}
          ${g.feeMinor > 0 ? line(say.fee, moneyWords(g.feeMinor, g.currency, locale)) : ""}
          ${g.feeMinor > 0 ? line(say.total, moneyWords(g.chargedMinor, g.currency, locale)) : ""}
          ${g.honour ? line(g.honour.kind === "memory" ? say.memory : say.honour, g.honour.name) : ""}
          ${g.reward ? line(say.reward, g.reward.title) : ""}
          ${g.reward?.when ? line(say.rewardWhen, g.reward.when) : ""}
          ${g.reward?.ships && g.shipTo ? line(say.rewardPost, shipToLine(g.shipTo)) : ""}
          ${g.anonymous ? `<p style="margin:12px 0 0;">${say.anonymous}</p>` : ""}
          ${receiptHtml(g.receipt, settings.charity, say, locale, escapeHtml)}
          <div style="margin:16px 0 0;">${key ? risoButton(escapeHtml(giftUrl(id, key)), say.button, brand.accent, brand.theme) : ""}</div>
          ${g.pledgeId && key ? `<p style="margin:16px 0 0;">${say.monthly} <a href="${escapeHtml(pledgeUrl(g.pledgeId, key))}">${say.manage}</a></p>` : ""}
        `, layout),
      });
      const owner = toOwner ? ownerEmail() : "";
      if (owner) {
        const who = `${g.customer?.name || "Someone"}${g.anonymous ? " (asked to stay anonymous)" : ""}`;
        await sendEmail({
          to: owner,
          kind: "new-gift",
          subject: `[GIFT] ${who} gave ${moneyWords(g.amountMinor, g.currency)}`,
          html: risoLayout(`<h2 style="margin:0 0 12px;">${escapeHtml(who)} gave ${escapeHtml(moneyWords(g.amountMinor, g.currency))}</h2>
            <p style="margin:0 0 4px;">${escapeHtml(g.customer?.email || "")}${g.honour ? ` · ${g.honour.kind === "memory" ? "In memory of" : "In honour of"} ${escapeHtml(g.honour.name)}` : ""}</p>
            ${g.reward ? `<p style="margin:8px 0 0;"><strong>Reward:</strong> ${escapeHtml(g.reward.title)}${g.reward.ships && g.shipTo ? ` · post to ${escapeHtml(shipToLine(g.shipTo))}` : ""}</p>` : ""}
            ${g.note ? `<p style="margin:8px 0 0;white-space:pre-line;">“${escapeHtml(g.note)}”</p>` : ""}
            <div style="margin:16px 0 0;">${risoButton(escapeHtml(siteLink("/admin#giving")), "Open Gifts", brand.accent, brand.theme)}</div>`, layout),
        });
      }
      return true;
    } catch (err) {
      console.warn("giving: the thank-you email failed:", err?.message || err);
      return false;
    }
  }

  async function tellRefund(g) {
    try {
      const to = g.customer?.email;
      if (!to) return false;
      const fr = french(g.locale);
      const say = fr ? WORDS.fr : WORDS.en;
      const locale = fr ? "fr-CA" : "en-CA";
      const brand = await emailBrand();
      const shop = brand.shopName || shopName() || "the shop";
      await sendEmail({
        to,
        kind: "gift-refund",
        subject: say.refundSubject(shop),
        html: risoLayout(`
          <h2 style="margin:0 0 12px;">${escapeHtml(say.refundSubject(shop))}</h2>
          <p style="margin:0 0 16px;">${escapeHtml(say.refundIntro(shop))} ${escapeHtml(moneyWords(g.chargedMinor, g.currency, locale))}.</p>
          <p style="margin:0;">${say.refundWhen}</p>
          ${g.receipt?.number ? `<p style="margin:12px 0 0;">${escapeHtml(say.receiptCancelled(g.receipt.number))}</p>` : ""}
        `, { logoUrl: brand.logoUrl || "", accent: brand.accent || "", theme: brand.theme || "light", shopName: shop }),
      });
      return true;
    } catch (err) {
      console.warn("giving: the refund email failed:", err?.message || err);
      return false;
    }
  }

  // ── Paying ──────────────────────────────────────────────────────────────────────────────────────────────────

  /** Marks a held gift paid, once, and sends the thank-you. A page that closed unpaid but turns out paid still counts. */
  async function confirmPaid(id, g, { session = "", paymentIntent = null } = {}) {
    const at = now().toISOString();
    const changes = { status: "paid", paidAt: at, paidSession: session || null, paymentIntent, updatedAt: at, pendingKey: null };
    const { charity } = await readSettings();
    let receipt = null;
    const done = await db.runTransaction(async (tx) => {
      const fresh = await tx.get(gifts().doc(id));
      if (!fresh.exists || !["held", "cancelled"].includes(fresh.data()?.status) || fresh.data()?.paidAt) return false;
      const gift = fresh.data();
      // A gift to a fundraiser counts toward it here, once, as it is paid (even after the last day: the giver paid in time).
      const fund = gift.fundraiserId ? await tx.get(fundraisers().doc(gift.fundraiserId)) : null;
      // A registered charity's tax receipt, numbered in this same transaction so a number is never given twice (G3).
      const eligibleMinor = gift.receipt ? 0 : receiptEligibleMinor(gift, charity);
      const today = shopToday(Date.parse(at));
      const counter = eligibleMinor > 0 ? await tx.get(receiptCounter(Number(today.slice(0, 4)), gift.mode === "test")) : null;
      tx.set(gifts().doc(id), changes, { merge: true });
      if (counter) {
        receipt = newReceipt(counter, gift, eligibleMinor, today, today);
        tx.set(counter.ref, { next: receipt.n + 1, updatedAt: at }, { merge: true });
        delete receipt.n;
        tx.set(gifts().doc(id), { receipt }, { merge: true });
      }
      if (fund?.exists) {
        const f = fund.data();
        const entry = gift.wall === true && !gift.anonymous && gift.customer?.name ? { gift: id, name: String(gift.customer.name).slice(0, 80), at } : null;
        // A closed page that turns out paid takes its reward back (the giver paid, even if that passes the limit).
        const reclaim = gift.reward?.id && gift.rewardHeld !== true;
        tx.set(fundraisers().doc(gift.fundraiserId), {
          raisedMinor: (Number(f.raisedMinor) || 0) + (Number(gift.amountMinor) || 0), supporters: (Number(f.supporters) || 0) + 1,
          ...(entry ? { wallEntries: wallWith(Array.isArray(f.wallEntries) ? f.wallEntries : [], entry) } : {}),
          ...(reclaim ? { rewards: rewardsWithTaken(f.rewards, gift.reward.id, 1) } : {}), updatedAt: at,
        }, { merge: true });
        if (reclaim) tx.set(gifts().doc(id), { rewardHeld: true }, { merge: true });
      }
      return true;
    });
    if (!done) return { ...g, ...((await gifts().doc(id).get()).data() || {}) };
    const next = { ...g, ...changes, ...(receipt ? { receipt } : {}) };
    await tellThanks(id, next, g.pendingKey || "");
    return next;
  }

  /** Reads a held gift's card pages; the first one paid for the gift's exact amount confirms it. */
  async function refreshGift(id, g, checkout) {
    if (g.status !== "held" || !checkout) return g;
    for (const sid of (g.sessions || []).slice(-5)) {
      if (!SESSION_ID.test(sid)) continue;
      const session = await checkout.read(sid).catch(() => null);
      if (!session || (session.metadata?.gift && session.metadata.gift !== id) || session.payment_status !== "paid") continue;
      if (Number.isFinite(session.amount_total) && session.amount_total !== g.chargedMinor) continue;
      return confirmPaid(id, g, { session: sid, paymentIntent: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || null });
    }
    return g;
  }

  async function cancelGift(id, why) {
    const at = now().toISOString();
    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(gifts().doc(id));
      if (!fresh.exists || fresh.data()?.status !== "held") return;
      const g = fresh.data();
      // An unpaid page gives its reward back for someone else.
      const release = g.rewardHeld === true && g.reward?.id && g.fundraiserId;
      const fund = release ? await tx.get(fundraisers().doc(g.fundraiserId)) : null;
      tx.set(gifts().doc(id), { status: "cancelled", cancelledAt: at, cancelledBy: why, pendingKey: null, updatedAt: at, ...(release ? { rewardHeld: false } : {}) }, { merge: true });
      if (fund?.exists) tx.set(fundraisers().doc(g.fundraiserId), { rewards: rewardsWithTaken(fund.data().rewards, g.reward.id, -1), updatedAt: at }, { merge: true });
    });
  }

  /** Confirms paid pages nobody came back to and closes the ones that ran out unpaid. Runs whatever the switches say. */
  async function sweep() {
    const snap = await gifts().where("status", "==", "held").limit(100).get();
    const pledgesWaiting = (await Promise.all(["held", "active"].map((st) => pledges().where("status", "==", st).limit(1).get()))).some((q) => !q.empty);
    if (snap.empty && !pledgesWaiting) return { confirmed: 0, closed: 0 };
    const reads = watchReads((await standalone()).checkout);
    const { checkout } = reads;
    const monthly = pledgesWaiting ? await sweepPledges().catch((err) => (console.warn("giving: monthly gifts sweep failed:", err?.message || err), {})) : {};
    let confirmed = 0;
    let closed = 0;
    for (const doc of snap.docs) {
      let g = await refreshGift(doc.id, doc.data(), checkout);
      if (g.status === "paid") { confirmed += 1; continue; }
      if (Date.parse(g.createdAt || "") + PAGE_MINUTES * MINUTE > now().getTime()) continue;
      // Close every page first, then read once more: a payment that landed just before the close still counts.
      for (const sid of g.sessions || []) if (SESSION_ID.test(sid)) await checkout?.close(sid).catch(() => {});
      reads.fresh();
      g = await refreshGift(doc.id, g, checkout);
      if (g.status === "paid") { confirmed += 1; continue; }
      // A page that couldn't be read may have been paid: keep the hold and read it again next time (cardPages.js).
      if (reads.unread() && worthWaiting(g.createdAt, now().getTime())) continue;
      await cancelGift(doc.id, "not paid in time");
      closed += 1;
    }
    return { confirmed, closed, ...monthly };
  }


  // ── Monthly gifts (M3d) ─────────────────────────────────────────────────────────────────────────────────────

  /** The gift record id for one paid invoice of a pledge: fixed, so a month is recorded once whoever reads it first. */
  const monthGiftId = (pledgeId, invoiceId) => `m${hash(`${pledgeId}:${invoiceId}`).slice(0, 23)}`;

  /**
   * Brings a pledge up to date with the provider: a held one starts once its page finished with a subscription; a
   * running one records every paid month as a gift (receipt, thank-you, Bookkeeping like any gift) and ends when the
   * subscription does. Never throws for a provider read; answers the pledge as it now stands.
   */
  async function refreshPledge(id, p, checkout) {
    if (!checkout?.subscriptions || p.status === "ended" || p.status === "cancelled") return p;
    const at = now().toISOString();
    let next = { ...p };
    if (next.status === "held") {
      for (const sid of (next.sessions || []).slice(-5)) {
        if (!SESSION_ID.test(sid)) continue;
        const session = await checkout.read(sid).catch(() => null);
        if (!session || (session.metadata?.pledge && session.metadata.pledge !== id) || session.status !== "complete") continue;
        const sub = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
        if (!sub) continue;
        const started = { status: "active", subscription: sub, startedAt: at, updatedAt: at };
        const ok = await db.runTransaction(async (tx) => {
          const fresh = await tx.get(pledges().doc(id));
          if (!fresh.exists || fresh.data().status !== "held") return false;
          tx.set(pledges().doc(id), started, { merge: true });
          return true;
        });
        next = ok ? { ...next, ...started } : { ...next, ...((await pledges().doc(id).get()).data() || {}) };
        break;
      }
      if (next.status !== "active") return next;
    }
    const sub = await checkout.subscriptions.read(next.subscription).catch(() => null);
    const invoices = await checkout.subscriptions.invoices(next.subscription, 12).catch(() => null);
    const recorded = new Set(next.invoices || []);
    for (const inv of (invoices || []).slice().reverse()) {
      if (inv.status !== "paid" || !(inv.amountMinor > 0) || recorded.has(inv.id)) continue;
      const giftId = monthGiftId(id, inv.id);
      const gift = {
        status: "held", pledgeId: id, monthly: true, invoice: inv.id, customer: next.customer, anonymous: next.anonymous === true,
        honour: next.honour || null, note: "", locale: next.locale || "en", amountMinor: inv.amountMinor, feeMinor: 0, chargedMinor: inv.amountMinor,
        currency: inv.currency || next.currency, mode: next.mode, keyHashes: next.keyHashes || [], pendingKey: next.manageKey || "", sessions: [],
        ...(next.receiptAsked ? { receiptAsked: true, ...(next.receiptAddress ? { receiptAddress: next.receiptAddress } : {}) } : {}),
        createdAt: inv.paidAt || at, updatedAt: at,
      };
      // Covered fee: the giver's monthly amount includes it, so split it back out the way giftStart priced it.
      if (next.feeMinor > 0 && inv.amountMinor === next.chargedMinor) Object.assign(gift, { amountMinor: next.amountMinor, feeMinor: next.feeMinor });
      const made = await db.runTransaction(async (tx) => {
        const fresh = await tx.get(gifts().doc(giftId));
        // Written earlier but never confirmed (the server stopped in between): the month was paid, so finish it now.
        if (fresh.exists) return !fresh.data().paidAt;
        tx.set(gifts().doc(giftId), gift);
        return true;
      });
      if (made) await confirmPaid(giftId, gift, { paymentIntent: inv.paymentIntent || null });
      recorded.add(inv.id);
    }
    // An ended gift is never read again, so it only ends once its paid months were read: the last one still gets its receipt.
    const ended = sub && invoices && ["canceled", "incomplete_expired"].includes(sub.status);
    const changes = {
      invoices: [...recorded].slice(-120), months: recorded.size, checkAfter: ended ? null : new Date(now().getTime() + PLEDGE_CHECK_HOURS * HOUR).toISOString(),
      ...(sub ? { subState: sub.status, nextAt: sub.periodEnd || "" } : {}),
      ...(ended ? { status: "ended", endedAt: sub.endedAt || at } : {}), updatedAt: at,
    };
    await pledges().doc(id).set(changes, { merge: true });
    return { ...next, ...changes };
  }

  /** What the giver's own page may see of a pledge. */
  function publicPledge(id, p) {
    return {
      id, status: p.status, amountMinor: p.amountMinor || 0, feeMinor: p.feeMinor || 0, chargedMinor: p.chargedMinor || 0, currency: p.currency,
      name: p.customer?.name || "", honour: p.honour || null, months: p.months || 0, nextAt: p.status === "active" ? p.nextAt || "" : "",
      startedAt: p.startedAt || "", endedAt: p.endedAt || "",
    };
  }

  /** Ends a pledge now (the giver or the owner): no further month is taken; the months given stay recorded. */
  async function endPledge(id, p, checkout, by) {
    if (p.status === "ended") return p;
    const at = now().toISOString();
    if (p.status === "held") {
      // Its page may have just been finished: close it, read it once more, and never call a gift ended that may be running.
      const reads = watchReads(checkout);
      for (const sid of p.sessions || []) if (SESSION_ID.test(sid)) await checkout?.close(sid).catch(() => {});
      p = await refreshPledge(id, p, reads.checkout);
      if (p.status === "held" && reads.unread()) throw Object.assign(new Error("the card page couldn't be read"), { code: "not_available" });
    }
    if (p.status === "active" && p.subscription) {
      if (!checkout?.subscriptions) throw Object.assign(new Error("no provider"), { code: "not_available" });
      await checkout.subscriptions.endNow(p.subscription);
    }
    const changes = { status: "ended", endedAt: at, endedBy: by, checkAfter: null, updatedAt: at };
    await pledges().doc(id).set(changes, { merge: true });
    return { ...p, ...changes };
  }

  /** The provider in the mode a pledge was started in: its subscription lives there, whatever the shop's mode is now. */
  const pledgeCheckout = async (p) => (p?.mode ? payments.standaloneCheckout(p.mode === "test" ? "test" : "live") : (await standalone()).checkout);

  async function sweepPledges() {
    let started = 0;
    let closed = 0;
    const held = await pledges().where("status", "==", "held").limit(100).get();
    for (const doc of held.docs) {
      const reads = watchReads(await pledgeCheckout(doc.data()).catch(() => null));
      const { checkout } = reads;
      let p = await refreshPledge(doc.id, doc.data(), checkout);
      if (p.status !== "held") { started += 1; continue; }
      if (Date.parse(p.createdAt || "") + PAGE_MINUTES * MINUTE > now().getTime()) continue;
      for (const sid of p.sessions || []) if (SESSION_ID.test(sid)) await checkout?.close(sid).catch(() => {});
      reads.fresh();
      p = await refreshPledge(doc.id, p, checkout);
      if (p.status !== "held") { started += 1; continue; }
      // A page that couldn't be read may have started the monthly gift: read it again next time (cardPages.js).
      if ((!checkout || reads.unread()) && worthWaiting(p.createdAt, now().getTime())) continue;
      await pledges().doc(doc.id).set({ status: "cancelled", cancelledAt: now().toISOString(), manageKey: null, updatedAt: now().toISOString() }, { merge: true });
      closed += 1;
    }
    const due = await pledges().where("status", "==", "active").limit(200).get();
    let checked = 0;
    for (const doc of due.docs) {
      if (checked >= 40) break;
      const p = doc.data();
      if (p.checkAfter && Date.parse(p.checkAfter) > now().getTime()) continue;
      await pledgeCheckout(p).then((checkout) => refreshPledge(doc.id, p, checkout)).catch((err) => console.warn("giving: a monthly gift wasn't read:", err?.message || err));
      checked += 1;
    }
    return { pledgesStarted: started, pledgesClosed: closed, pledgesChecked: checked };
  }

  /** A subscription event for a pledge (invoice paid, subscription ended): read it now rather than at the next sweep. */
  async function onEvent(event) {
    const obj = event?.data?.object || {};
    const pledgeId = obj.metadata?.pledge || obj.subscription_details?.metadata?.pledge || obj.parent?.subscription_details?.metadata?.pledge;
    if (!pledgeId || !ID.test(String(pledgeId))) return false;
    const snap = await pledges().doc(String(pledgeId)).get();
    if (!snap.exists) return false;
    await refreshPledge(snap.id, snap.data(), await pledgeCheckout(snap.data()));
    return true;
  }

  // ── Givers (validateDiscountCode actions; no sign-in) ──────────────────────────────────────────────────────────

  async function handlePublic(req, res) {
    const action = req.body?.action;
    res.set("Cache-Control", "private, no-store");
    if (!(await hitLimit(db, "giving", req, LIMITS.giving))) return fail(res, 429, "Too many tries. Please wait a few minutes and try again.");
    try {
      const nowMs = now().getTime();
      if (action === "giftView") {
        // The giver's own page works even after the shop stops taking gifts.
        const id = String(req.body?.giftId || "");
        const snap = ID.test(id) ? await gifts().doc(id).get() : null;
        if (!snap?.exists || !keyFits(snap.data(), req.body?.key)) return fail(res, 404, "We couldn't find that gift. Check the link in your email.", "not_found");
        const g = await refreshGift(id, snap.data(), snap.data().status === "held" ? (await standalone()).checkout : null);
        const view = publicGift(id, g);
        const { charity } = view.receipt ? await readSettings() : { charity: null };
        return res.status(200).json({ gift: view, charity: view.receipt && charity ? charity : null });
      }
      if (action === "pledgeView" || action === "pledgeEnd") {
        // The giver's monthly gift works even after the shop stops taking gifts, so it can always be ended.
        const id = String(req.body?.pledgeId || "");
        const snap = ID.test(id) ? await pledges().doc(id).get() : null;
        if (!snap?.exists || !keyFits(snap.data(), req.body?.key)) return fail(res, 404, "We couldn't find that monthly gift. Check the link in your email.", "not_found");
        const checkout = await pledgeCheckout(snap.data());
        let p = await refreshPledge(id, snap.data(), checkout);
        if (action === "pledgeEnd") {
          try {
            p = await endPledge(id, p, checkout, "giver");
          } catch (err) {
            if (err?.code === "not_available") return fail(res, 409, "This monthly gift can't be ended here right now. Please contact the shop.", "not_available");
            throw err;
          }
        }
        return res.status(200).json({ pledge: publicPledge(id, p) });
      }
      if (!(await featureOn({ forNew: true }))) return res.status(200).json({ on: false });
      const settings = await readSettings();
      if (action === "givingInfo") {
        const { checkout } = await standalone();
        return res.status(200).json({
          on: true, currency: currency(), minMinor: MIN_GIFT_MINOR, maxMinor: MAX_GIFT_MINOR, cardsReady: !!checkout, monthly: !!checkout?.subscriptions,
          amounts: settings.amounts, otherAmount: settings.otherAmount, coverFee: settings.coverFee, honour: settings.honour,
          form: await formToken(nowMs), today: shopToday(nowMs), receipts: settings.charity ? { kind: settings.charity.kind } : null, fundraiser: await liveFundraiser(shopToday(nowMs)).then((f) => (f ? publicFundraiser(f.id, f.data, shopToday(nowMs)) : null)),
        });
      }
      if (action === "giftStart") {
        // Bots first: a form filled in too fast, never given out by this shop, or with the hidden field filled.
        if (!(await looksHuman(req.body, nowMs))) {
          await countBlocked("bot", nowMs);
          return fail(res, 400, "Something went wrong with the form. Please reload the page and try again.", "form");
        }
        const amountMinor = centsOf(req.body?.amountMinor);
        const problem = giftAmountProblem(amountMinor, settings);
        if (problem) {
          if (problem.code === "tooSmall") await countBlocked("tooSmall", nowMs);
          const words = problem.code === "tooSmall" ? GIVING_MESSAGES.tooSmall(moneyWords(MIN_GIFT_MINOR, currency()))
            : problem.code === "tooBig" ? GIVING_MESSAGES.tooBig(moneyWords(MAX_GIFT_MINOR, currency())) : GIVING_MESSAGES.amount;
          return fail(res, 400, words, "amount");
        }
        const giver = cleanGiver(req.body?.giver, settings);
        if ("problem" in giver) return fail(res, 400, giver.problem, giver.code);
        // A few card pages an hour per visitor and per email: enough for anyone giving, too few to try a list of cards.
        const perVisitor = await hitLimit(db, "giftPage", req, { max: GIFT_PAGES_PER_HOUR, windowMs: HOUR });
        const perEmail = perVisitor && (await hitLimit(db, "giftEmail", req, { max: GIFT_PAGES_PER_EMAIL, windowMs: HOUR }, { key: `gift:${giver.email}` }));
        if (!perVisitor || !perEmail) {
          await countBlocked("tooMany", nowMs);
          return fail(res, 429, "You've tried several times in a short while. Please wait an hour and try again, or contact the shop.", "too_many");
        }
        // A gift to the fundraiser: only the one running now (a page left open past its last day gives to the shop instead).
        let fund = null;
        if (req.body?.fundraiserId) {
          fund = await liveFundraiser(shopToday(nowMs));
          if (!fund || fund.id !== String(req.body.fundraiserId)) return fail(res, 409, "This fundraiser has ended. You can still give to the shop: reload the page.", "fundraiser_ended");
        }
        // A reward: checked here for a quick answer, then claimed with the gift in one transaction below.
        const rewardId = fund && req.body?.rewardId ? String(req.body.rewardId) : "";
        let shipTo = null;
        if (rewardId) {
          const check = rewardProblem(fund.data.rewards, rewardId, amountMinor);
          if ("problem" in check) return fail(res, 409, check.problem, check.code);
          if (check.reward.ships) {
            shipTo = cleanShipTo(req.body?.shipTo);
            if ("problem" in shipTo) return fail(res, 400, shipTo.problem, shipTo.code);
          }
        }
        // A tax receipt (registered charities only, G3): never with a reward; a Canadian one needs the giver's address.
        const receiptAsked = !!settings.charity && !rewardId && req.body?.receipt === true;
        const receiptAddress = receiptAsked ? cleanReceiptAddress(req.body?.receiptAddress) : null;
        if (receiptAsked && settings.charity.kind === "ca" && !receiptAddress) return fail(res, 400, CHARITY_MESSAGES.receiptAddress, "receiptAddress");
        const { checkout, mode } = await standalone();
        if (!checkout) return fail(res, 409, "This shop can't take card payments for gifts yet. Please contact the shop.", "not_available");
        const charge = giftCharge(amountMinor, req.body?.coverFee, settings);
        const id = randomId();
        const key = randomKey();
        const at = new Date(nowMs).toISOString();
        if (req.body?.monthly === true) {
          // A monthly gift (M3d): to the shop only, never a fundraiser or a reward. Each paid month becomes a gift.
          if (fund) return fail(res, 409, "A monthly gift goes to the shop, not to a fundraiser. Give once to support the fundraiser.", "monthly_fundraiser");
          if (!checkout.subscriptions) return fail(res, 409, "This shop can't take monthly gifts yet. You can still give once.", "monthly_unavailable");
          await pledges().doc(id).set({
            status: "held", customer: { name: giver.name, email: giver.email }, anonymous: giver.anonymous, honour: giver.honour, note: giver.note,
            ...(receiptAsked ? { receiptAsked: true, ...(receiptAddress ? { receiptAddress } : {}) } : {}),
            locale: french(req.body?.locale) ? "fr" : "en", ...charge, currency: currency(), mode, keyHashes: [hash(key)], manageKey: key,
            sessions: [], invoices: [], months: 0, createdAt: at, updatedAt: at,
          });
          const shopLabel = shopName();
          const name = `${shopLabel ? `${shopLabel}: ` : ""}Monthly gift${charge.feeMinor ? " (card fee covered)" : ""}`.slice(0, 250);
          const metadata = { pledge: id };
          let session;
          try {
            session = await checkout.open({
              mode: "subscription", customer_email: giver.email, metadata, expires_at: Math.floor(nowMs / 1000) + PAGE_MINUTES * 60,
              success_url: pledgeUrl(id, key), cancel_url: siteLink("/support"),
              line_items: [{ quantity: 1, price_data: { currency: currency().toLowerCase(), unit_amount: charge.chargedMinor, recurring: { interval: "month" }, product_data: { name } } }],
              subscription_data: { description: name, metadata },
            }, `pledge-${id}`);
          } catch (err) {
            await pledges().doc(id).set({ status: "cancelled", cancelledAt: now().toISOString(), manageKey: null, updatedAt: now().toISOString() }, { merge: true });
            if (err?.code === "currency_mismatch") return fail(res, 409, err.message, "currency_mismatch");
            if (err?.code === "monthly_plan_only" || err?.code === "reconnect") return fail(res, 409, "This shop can't take repeating payments yet. Please contact the shop.", "not_available");
          if (["test_only", "not_connected", "not_available"].includes(err?.code)) return fail(res, 409, "This shop can't take card payments for gifts yet. Please contact the shop.", "not_available");
            throw err;
          }
          await pledges().doc(id).set({ sessions: [session.id] }, { merge: true });
          return res.status(200).json({ url: session.url, pledgeId: id });
        }
        const record = {
          status: "held", customer: { name: giver.name, email: giver.email }, anonymous: giver.anonymous, honour: giver.honour, note: giver.note,
          ...(fund ? { fundraiserId: fund.id, wall: fund.data.wall !== false && req.body?.wall === true && !giver.anonymous } : {}),
          ...(receiptAsked ? { receiptAsked: true, ...(receiptAddress ? { receiptAddress } : {}) } : {}),
          locale: french(req.body?.locale) ? "fr" : "en", ...charge, currency: currency(), mode, keyHashes: [hash(key)], pendingKey: key, sessions: [], createdAt: at, updatedAt: at,
        };
        if (rewardId) {
          const claimed = await db.runTransaction(async (tx) => {
            const snap = await tx.get(fundraisers().doc(fund.id));
            const check = rewardProblem(snap.exists ? snap.data().rewards : [], rewardId, amountMinor);
            if ("problem" in check) return check;
            const r = check.reward;
            tx.set(fundraisers().doc(fund.id), { rewards: rewardsWithTaken(snap.data().rewards, rewardId, 1), updatedAt: at }, { merge: true });
            tx.set(gifts().doc(id), { ...record, reward: { id: r.id, title: r.title, ships: r.ships, when: r.when }, rewardHeld: true, ...(r.ships ? { shipTo } : {}) });
            return { ok: true };
          });
          if ("problem" in claimed) return fail(res, 409, claimed.problem, claimed.code);
        } else {
          await gifts().doc(id).set(record);
        }
        const shop = shopName();
        const description = `${shop ? `${shop}: ` : ""}Gift${fund ? ` to ${fund.data.title}` : ""}${charge.feeMinor ? " (card fee covered)" : ""}`.slice(0, 250);
        const metadata = { gift: id };
        let session;
        try {
          session = await checkout.open({
            customer_email: giver.email, metadata, mode: "payment", expires_at: Math.floor(nowMs / 1000) + PAGE_MINUTES * 60,
            success_url: giftUrl(id, key),
            line_items: [{ quantity: 1, price_data: { currency: currency().toLowerCase(), unit_amount: charge.chargedMinor, product_data: { name: description } } }],
            payment_intent_data: { description, metadata },
          }, `gift-${id}`);
        } catch (err) {
          await cancelGift(id, "the card page didn't open");
          if (err?.code === "currency_mismatch") return fail(res, 409, err.message, "currency_mismatch");
          if (err?.code === "monthly_plan_only" || err?.code === "reconnect") return fail(res, 409, "This shop can't take repeating payments yet. Please contact the shop.", "not_available");
          if (["test_only", "not_connected", "not_available"].includes(err?.code)) return fail(res, 409, "This shop can't take card payments for gifts yet. Please contact the shop.", "not_available");
          throw err;
        }
        await gifts().doc(id).set({ sessions: [session.id] }, { merge: true });
        return res.status(200).json({ url: session.url, giftId: id });
      }
      return fail(res, 400, "Unknown request.");
    } catch (err) {
      console.error("giving: a giver's action failed:", err?.message || err);
      return fail(res, 500, "Something went wrong on our side. Please try again in a moment.");
    }
  }

  // ── The owner (createStripeCheckoutSession action "givingAdmin") ──────────────────────────────────────────────

  async function handleAdmin(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    const op = req.body?.op;
    const by = adminUser.email || "admin";
    try {
      // The owner just flipped the switch (Settings › Ways to sell): the website's links follow, on or off.
      if (op === "hint") return res.status(200).json({ ok: true, givingLive: (await tellWebsite()) === true });
      // The books read past sales whether the way is on or off: money that came in stays in the reports and tax returns.
      if (!(op === "list" && req.body?.books === true) && !(await featureOn())) return fail(res, 403, "Donations & tips aren't turned on for this shop.", "off");
      const nowMs = now().getTime();
      // Updates to a fundraiser's supporters (G2c, fundraiserUpdates.js).
      const fundraiserData = async (fid) => { const snap = await fundraisers().doc(fid).get(); return snap.exists ? snap.data() : null; };
      if (updates && (await updates.handle(op, req.body || {}, adminUser, res, fundraiserData))) return;
      if (op === "list") {
        const [paid, refunded] = await Promise.all(["paid", "refunded"].map((s) => gifts().where("status", "==", s).limit(MAX_LISTED).get()));
        const list = [...paid.docs, ...refunded.docs].map((d) => adminGift(d.id, d.data()))
          .sort((a, b) => String(b.paidAt || b.createdAt).localeCompare(String(a.paidAt || a.createdAt))).slice(0, MAX_LISTED);
        const month = shopToday(nowMs).slice(0, 7);
        const counted = list.filter((g) => g.status === "paid" && !g.test);
        const totals = {
          givenMinor: counted.reduce((s, g) => s + g.amountMinor, 0),
          monthMinor: counted.filter((g) => g.paidAt && shopToday(Date.parse(g.paidAt)).startsWith(month)).reduce((s, g) => s + g.amountMinor, 0),
          gifts: counted.length,
          givers: new Set(counted.map((g) => g.email)).size,
        };
        const today = shopToday(nowMs);
        const funds = (await fundraisers().limit(50).get()).docs.map((d) => adminFundraiser(d.id, d.data(), today))
          .sort((a, b) => (a.state === "ended") - (b.state === "ended") || String(b.startedAt || b.createdAt).localeCompare(String(a.startedAt || a.createdAt)));
        const running = (await pledges().where("status", "==", "active").limit(MAX_LISTED).get()).docs
          .map((d) => ({ ...publicPledge(d.id, d.data()), email: d.data().customer?.email || "", test: d.data().mode === "test" }))
          .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
        const monthlyTotals = { givers: running.filter((p) => !p.test).length, monthMinor: running.filter((p) => !p.test).reduce((sum, p) => sum + p.amountMinor, 0) };
        return res.status(200).json({ currency: currency(), settings: await readSettings(), gifts: list, totals, pledges: running, monthlyTotals, blocked: await blockedSince(nowMs), minMinor: MIN_GIFT_MINOR, maxMinor: MAX_GIFT_MINOR, fundraisers: funds, today, updates: updates ? await updates.recent() : {} });
      }
      if (op === "endPledge") {
        const id = String(req.body?.pledgeId || "");
        const snap = ID.test(id) ? await pledges().doc(id).get() : null;
        if (!snap?.exists) return fail(res, 404, "Unknown monthly gift.");
        const checkout = await pledgeCheckout(snap.data());
        try {
          const p = await endPledge(id, snap.data(), checkout, by);
          return res.status(200).json({ ok: true, pledge: publicPledge(id, p) });
        } catch (err) {
          if (err?.code === "not_available") return fail(res, 409, "Card payments aren't connected, so this monthly gift can't be ended here.", "not_available");
          throw err;
        }
      }
      if (op === "saveFundraiser") {
        // New or edited; `start` puts it on the Support page. One runs at a time, and an ended one stays as it was.
        const today = shopToday(nowMs);
        const first = cleanFundraiser(req.body?.fundraiser, today);
        if ("problem" in first && first.field !== "rewards") return fail(res, 400, first.problem, first.field);
        const start = req.body?.start === true;
        const at = new Date(nowMs).toISOString();
        const asked = String(req.body?.id || "");
        const id = asked || randomId();
        if (asked && !ID.test(asked)) return fail(res, 404, "Unknown fundraiser.");
        const running = start ? await liveFundraiser(today) : null;
        const saved = await db.runTransaction(async (tx) => {
          const snap = await tx.get(fundraisers().doc(id));
          if (asked && !snap.exists) return { error: [404, "Unknown fundraiser."] };
          const before = snap.exists ? snap.data() : null;
          if (before && fundraiserState(before, today) === "ended") return { error: [409, "This fundraiser has ended, so it can't be changed.", "ended"] };
          // Rewards are cleaned against what is stored now, so a gift claimed meanwhile keeps its count.
          const clean = cleanFundraiser(req.body?.fundraiser, today, before?.rewards || []);
          if ("problem" in clean) return { error: [400, clean.problem, clean.field] };
          const live = before && fundraiserState(before, today) === "live";
          if (start && !live && running && running.id !== id) return { error: [409, `"${running.data.title}" is running now. End it first: one fundraiser runs at a time.`, "one_at_a_time"] };
          const next = {
            ...clean, status: live || start ? "live" : "draft", updatedAt: at, updatedBy: by,
            ...(before ? {} : { createdAt: at, raisedMinor: 0, supporters: 0, wallEntries: [] }),
            ...(start && !live ? { startedAt: at } : {}),
          };
          tx.set(fundraisers().doc(id), next, { merge: true });
          return { data: { ...(before || {}), ...next } };
        });
        if (saved.error) return fail(res, ...saved.error);
        return res.status(200).json({ ok: true, fundraiser: adminFundraiser(id, saved.data, today) });
      }
      if (op === "endFundraiser") {
        // A live one ends now (its gifts and wall are kept); a draft that never ran is removed.
        const id = String(req.body?.id || "");
        const snap = ID.test(id) ? await fundraisers().doc(id).get() : null;
        if (!snap?.exists) return fail(res, 404, "Unknown fundraiser.");
        const today = shopToday(nowMs);
        const f = snap.data();
        if (fundraiserState(f, today) === "draft") {
          await fundraisers().doc(id).delete();
          return res.status(200).json({ ok: true, removed: true });
        }
        if (fundraiserState(f, today) === "ended" && f.status === "ended") return res.status(200).json({ ok: true, already: true, fundraiser: adminFundraiser(id, f, today) });
        const at = new Date(nowMs).toISOString();
        const next = { ...f, status: "ended", endedAt: at, endedBy: by, updatedAt: at };
        await fundraisers().doc(id).set({ status: "ended", endedAt: at, endedBy: by, updatedAt: at }, { merge: true });
        return res.status(200).json({ ok: true, fundraiser: adminFundraiser(id, next, today) });
      }
      if (op === "saveSettings") {
        const charity = cleanCharity(req.body?.settings?.charity);
        if ("problem" in charity) return fail(res, 400, charity.problem, charity.field);
        const settings = cleanGivingSettings(req.body?.settings);
        await settingsRef().set({ ...settings, updatedAt: new Date(nowMs).toISOString(), updatedBy: by });
        await tellWebsite();
        return res.status(200).json({ ok: true, settings });
      }
      if (op === "rewardSent") {
        // The owner marks a gift's reward sent (or not yet, with `sent: false`).
        const id = String(req.body?.giftId || "");
        const snap = ID.test(id) ? await gifts().doc(id).get() : null;
        if (!snap?.exists || snap.data().status !== "paid" || !snap.data().reward) return fail(res, 404, "That gift has no reward to send.");
        const at = new Date(nowMs).toISOString();
        const sentAt = req.body?.sent === false ? "" : at;
        await gifts().doc(id).set({ reward: { ...snap.data().reward, sentAt, sentBy: sentAt ? by : "" }, updatedAt: at }, { merge: true });
        return res.status(200).json({ ok: true, gift: adminGift(id, { ...snap.data(), reward: { ...snap.data().reward, sentAt } }) });
      }
      if (op === "reissueReceipt") {
        // Correct the giver's name or address on a receipt: the old one is cancelled (kept in `receiptHistory`) and a
        // new number is issued that names the one it replaces. Then the giver gets the new receipt by email.
        const id = String(req.body?.giftId || "");
        const name = String(req.body?.name ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
        if (!name) return fail(res, 400, "Enter the giver's name as it should read on the receipt.", "name");
        const { charity } = await readSettings();
        if (!charity) return fail(res, 409, "Tax receipts are off. Turn them on in Amounts & choices first.", "off");
        const address = cleanReceiptAddress(req.body?.address);
        if (charity.kind === "ca" && !address) return fail(res, 400, "Fill in the giver's full address for the receipt.", "address");
        const today = shopToday(nowMs);
        const at = new Date(nowMs).toISOString();
        const answer = await db.runTransaction(async (tx) => {
          const snap = ID.test(id) ? await tx.get(gifts().doc(id)) : null;
          const g = snap?.exists ? snap.data() : null;
          if (!g || g.status !== "paid" || g.receipt?.status !== "issued") return { error: "Only a paid gift with a receipt can have it corrected." };
          const counter = await tx.get(receiptCounter(Number(today.slice(0, 4)), g.mode === "test"));
          const old = g.receipt;
          const next = newReceipt(counter, { ...g, customer: { ...g.customer, name }, receiptAddress: address }, old.eligibleMinor, today, old.receivedOn, old.number);
          tx.set(counter.ref, { next: next.n + 1, updatedAt: at }, { merge: true });
          delete next.n;
          const history = [...(Array.isArray(g.receiptHistory) ? g.receiptHistory : []), { ...old, status: "cancelled", cancelledOn: today }].slice(-10);
          tx.set(gifts().doc(id), { receipt: next, receiptHistory: history, receiptAddress: address, updatedAt: at }, { merge: true });
          return { gift: { ...g, receipt: next, receiptHistory: history, receiptAddress: address } };
        });
        if (answer.error) return fail(res, 409, answer.error);
        const key = randomKey();
        await gifts().doc(id).set({ keyHashes: [...(answer.gift.keyHashes || []), hash(key)].slice(-5) }, { merge: true });
        await tellThanks(id, answer.gift, key, { toOwner: false });
        return res.status(200).json({ ok: true, gift: adminGift(id, answer.gift) });
      }
      if (op === "resendThanks") {
        const id = String(req.body?.giftId || "");
        const snap = ID.test(id) ? await gifts().doc(id).get() : null;
        if (!snap?.exists || snap.data().status !== "paid") return fail(res, 404, "That gift has no thank-you to send.");
        // A fresh link for this email; the last five keys keep working.
        const key = randomKey();
        await gifts().doc(id).set({ keyHashes: [...(snap.data().keyHashes || []), hash(key)].slice(-5), updatedAt: new Date(nowMs).toISOString() }, { merge: true });
        const sent = await tellThanks(id, snap.data(), key, { toOwner: false });
        if (!sent) return fail(res, 502, "The email didn't go out. Check Settings › Notifications and try again.");
        return res.status(200).json({ ok: true });
      }
      if (op === "refund") {
        // The whole gift goes back. Money first (one key per gift, so a second tap is the same refund), then the record.
        const id = String(req.body?.giftId || "");
        const snap = ID.test(id) ? await gifts().doc(id).get() : null;
        if (!snap?.exists) return fail(res, 404, "Unknown gift.");
        const g = snap.data();
        if (g.status === "refunded") return res.status(200).json({ ok: true, already: true, gift: adminGift(id, g) });
        if (g.status !== "paid") return fail(res, 409, "Only a paid gift can be refunded.");
        if (!g.paymentIntent) return fail(res, 409, "This gift has no card payment on record to refund. Refund it from your payment account.", "no_payment");
        try {
          await payments.refund({ mode: g.mode === "test" ? "test" : "live", paymentIntentId: g.paymentIntent, amountMinor: g.chargedMinor, metadata: { gift: id }, idempotencyKey: `gift-refund-${id}` });
        } catch (err) {
          console.error("giving: a refund was refused:", err?.message || err);
          return fail(res, 502, "The refund didn't go through, so nothing was changed. Try again in a moment.", "refund_failed");
        }
        const at = new Date(nowMs).toISOString();
        const changed = await db.runTransaction(async (tx) => {
          const fresh = await tx.get(gifts().doc(id));
          if (!fresh.exists || fresh.data()?.status !== "paid") return false;
          const fundId = fresh.data().fundraiserId;
          const fund = fundId ? await tx.get(fundraisers().doc(fundId)) : null;
          const giveBack = fresh.data().rewardHeld === true && fresh.data().reward?.id;
          // A refund cancels the tax receipt; its number is never given again.
          const receipt = fresh.data().receipt?.status === "issued" ? { ...fresh.data().receipt, status: "cancelled", cancelledOn: shopToday(nowMs) } : null;
          tx.set(gifts().doc(id), { status: "refunded", refundedAt: at, refundedBy: by, refundedMinor: g.chargedMinor, updatedAt: at, ...(giveBack ? { rewardHeld: false } : {}), ...(receipt ? { receipt } : {}) }, { merge: true });
          // A refunded gift no longer counts toward its fundraiser, and leaves the wall.
          if (fund?.exists) {
            const f = fund.data();
            tx.set(fundraisers().doc(fundId), {
              raisedMinor: Math.max(0, (Number(f.raisedMinor) || 0) - (Number(fresh.data().amountMinor) || 0)), supporters: Math.max(0, (Number(f.supporters) || 0) - 1),
              wallEntries: wallWithout(Array.isArray(f.wallEntries) ? f.wallEntries : [], id),
              ...(giveBack ? { rewards: rewardsWithTaken(f.rewards, fresh.data().reward.id, -1) } : {}), updatedAt: at,
            }, { merge: true });
          }
          return true;
        });
        const after = { ...g, ...((await gifts().doc(id).get()).data() || {}) };
        if (changed) await tellRefund(after);
        return res.status(200).json({ ok: true, already: !changed, gift: adminGift(id, after) });
      }
      return fail(res, 400, "Unknown request.");
    } catch (err) {
      console.error("giving: an owner action failed:", err?.message || err);
      return fail(res, 500, "Something went wrong on our side. Please try again in a moment.");
    }
  }

  return { handlePublic, handleAdmin, sweep, tellWebsite, featureOn, tipsTaken, onEvent };
}

module.exports = { givingActions, PUBLIC_GIVING_ACTIONS, GIFT_PAGES_PER_HOUR, GIFT_PAGES_PER_EMAIL, FORM_MIN_SECONDS };
