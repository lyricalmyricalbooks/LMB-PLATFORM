// Memberships & subscriptions (beta; LMB-PLATFORM tasks/todo/2026-11-18-memberships-m1.md). The owner makes plans
// (monthly or yearly, an optional free trial); a signed-in customer joins on the shop's own card page in subscription
// mode, and the card provider charges them every period. The member ends it from their account (perks last to the end of
// the paid period), takes that back, or gives a new card. The owner can end one at once.
//
// On only while both switches are: the platform's (`platform/features` › `ways.memberships`, the control room) and the
// owner's (`firstWeek/start` › `ways.memberships`). Square shops wait for M4: the payments module has no subscriptions
// there, and joining says so.
//
// Records, all server-only (no rule opens them; the admin reads through `membershipsAdmin`):
//   membershipPlans/{id}   a plan (shared/membershipRules `cleanPlan`) with createdAt/updatedAt
//   memberships/{id}       one membership: `customer { email, name, uid }`, the plan as it was when they joined, `state`
//                          (shared/membershipRules MemberState), `mode` (test or live, the account its subscription lives in),
//                          `sessions` (its card pages), `subscription`, `stripeCustomer`, `periodEnd`, `trialEnd`, `card`,
//                          `cardSessions` (pages that save a new card), `checkAfter` (when the sweep reads it again) and
//                          the emails it was sent (`welcomedAt`, `failedEmailedFor`, `endingEmailedFor`, `endedEmailedAt`)
//
// The provider decides: every change of state comes from reading the subscription again (memberSubscription), whether a
// subscription event arrived (`onEvent`), the member opened their account, or the sweep found `checkAfter` passed. The
// sweep reads each live membership at least once a day and soon after its paid period ends, so a missed event only makes
// a change slower, never wrong.
//
// Public actions (through validateDiscountCode, rate limited): membershipInfo (no sign-in), membershipJoin,
// membershipMine, membershipCancel, membershipResume, membershipCard (signed in with a verified email). Owner ops go
// through createStripeCheckoutSession `action: "membershipsAdmin"`. `sweep()` runs every 5 minutes (bookingSweep).
"use strict";

const { shopTimeZone } = require("./shared/shopTimeZone");
const { markPagesChanged } = require("./catalogVersion");
const { noSuchPage, watchReads, worthWaiting } = require("./cardPages");
const crypto = require("crypto");
const { ownerMessages, readMessage } = require("./ownerMessage");
const {
  cleanPlan, memberState, mayJoin, planPriceWords, hasPerks, cleanBoxAddress, MAX_PLANS, MAX_MEMBER_PERCENT, BOX_COUNTRIES,
  boxMonth, shopDayOfMonth, shopHour, dayOrdinal, getsBox, paidByCutoff, inStockWarning, boxShortfall, nextBoxMonth, mayPause,
  GIFT_MONTHS, giftPriceMinor, cleanGift, giftEnd, cleanPost, postFor, MAX_POSTS,
} = require("./shared/membershipRules");
const { waysOn } = require("./shared/waysToSell");
const { closedToNew } = require("./shared/featureSwitches");

const PUBLIC_MEMBERSHIP_ACTIONS = Object.freeze(["membershipInfo", "membershipJoin", "membershipMine", "membershipCancel", "membershipResume", "membershipCard", "membershipPage", "membershipAddress", "membershipSkip", "membershipUnskip", "membershipPause", "membershipUnpause", "membershipGift", "membershipGiftStatus", "membershipPosts"]);
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;
/** How long a card page stays open. */
const PAGE_MINUTES = 60;
/** Skips and pauses one member may ask for in an hour (M3c). */
const CHANGES_PER_HOUR = 10;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Card pages one person may open in an hour (join or new card). */
const PAGES_PER_HOUR = 6;
const MAX_LISTED = 500;
const ID = /^[A-Za-z0-9_-]{6,40}$/;
// A Stripe page, or a Square payment link (M4).
const SESSION_ID = /^(cs_[A-Za-z0-9_]+|sqlink_[A-Za-z0-9_-]{1,192})$/;
const LIVE = ["trial", "active", "ending", "pastDue"];
/** How often a membership's invoices are read again without an invoice event (the daily check against the provider). */
const PAYMENTS_EVERY = 20 * HOUR;
/** Payments kept on one membership (ten years of monthly payments). */
const MAX_PAYMENTS = 120;

/**
 * The sales tax inside one payment: a gift keeps its own, a plan's is the share its price was sold with (`plan.taxMinor` on
 * top of `priceMinor`), so a part payment holds a part of it. None for members who joined before tax was charged.
 */
function taxInPayment(m, p) {
  if (p.taxMinor > 0) return { taxMinor: p.taxMinor, taxLines: p.taxLines || [] };
  const tax = Number(m.plan?.taxMinor) || 0, full = (Number(m.plan?.priceMinor) || 0) + tax;
  const taxMinor = tax > 0 && !m.gift ? Math.round((tax * Math.min(p.amountMinor, full)) / full) : 0;
  return taxMinor > 0 ? { taxMinor, taxLines: m.plan.taxLines || [] } : {};
}

/**
 * The membership's saved payments with the provider's invoices folded in: only paid invoices with money and a paid time,
 * one per invoice id (the provider's copy wins), oldest first, the newest MAX_PAYMENTS. Pure.
 */
function mergePayments(saved, invoices) {
  const byId = new Map();
  for (const p of Array.isArray(saved) ? saved : []) if (p && p.id) byId.set(p.id, p);
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || !inv.id || inv.status !== "paid" || !inv.paidAt) continue;
    const amountMinor = Math.round(Number(inv.amountMinor) || 0);
    if (amountMinor <= 0) continue;
    byId.set(inv.id, { id: String(inv.id), amountMinor, currency: String(inv.currency || "").toUpperCase(), paidAt: inv.paidAt, periodEnd: inv.periodEnd || "" });
  }
  return [...byId.values()].sort((a, b) => String(a.paidAt).localeCompare(String(b.paidAt))).slice(-MAX_PAYMENTS);
}

const fail = (res, status, error, code) => res.status(status).json({ error, ...(code ? { code } : {}) });
const french = (locale) => /^fr\b/i.test(String(locale || ""));
const dateWords = (iso, locale) => (iso ? new Intl.DateTimeFormat(french(locale) ? "fr-CA" : "en-CA", { dateStyle: "long" }).format(new Date(iso)) : "");

const WORDS = {
  en: {
    welcomeSubject: (shop) => `Welcome to ${shop}'s membership`,
    welcome: (plan, shop) => `You're now a member of ${shop}: ${plan}.`,
    trial: (date) => `Your free trial runs until ${date}. Your first payment is taken then.`,
    next: (date) => `Your next payment is on ${date}.`,
    failedSubject: (shop) => `Your ${shop} membership payment didn't go through`,
    failed: "We couldn't take this period's payment from your card. We'll try again over the next few days; you keep your membership meanwhile. To avoid losing it, add a new card.",
    endingSubject: (shop) => `Your ${shop} membership is ending`,
    ending: (date) => `Your membership won't renew. You keep everything it gives you until ${date}. Changed your mind? You can keep it from your account before then.`,
    endedSubject: (shop) => `Your ${shop} membership has ended`,
    ended: "Your membership has ended and no more payments will be taken. Thank you for being a member.",
    button: "Open your membership",
    cardButton: "Add a new card",
    giftSubject: (shop) => `You've been given a ${shop} membership`,
    gift: (from, plan, months, date) => `${from} has given you ${months} months of ${plan}. Your membership starts today and runs until ${date}. Nothing more will be charged.`,
    giftNote: "Their message:",
    giftHow: "Sign in to the shop with this email address to use your membership.",
    giftSentSubject: (shop) => `Your ${shop} gift membership is on its way`,
    giftSent: (to, months, plan) => `Thank you. We've emailed ${to} to say you've given them ${months} months of ${plan}.`,
    giftShopButton: "Visit the shop",
    giftEndedSubject: (shop) => `Your gift membership to ${shop} has ended`,
    giftEnded: "Your gift membership has ended. Nothing will be charged. You can join from the membership page any time.",
    giftJoinButton: "See membership plans",
    postSubject: (shop, title) => `${shop}: ${title}`,
    postIntro: (shop) => `A new post for ${shop} members:`,
    postButton: "Read it in your account",
  },
  fr: {
    welcomeSubject: (shop) => `Bienvenue parmi les membres de ${shop}`,
    welcome: (plan, shop) => `Vous êtes maintenant membre de ${shop} : ${plan}.`,
    trial: (date) => `Votre essai gratuit dure jusqu'au ${date}. Le premier paiement sera pris à cette date.`,
    next: (date) => `Votre prochain paiement est le ${date}.`,
    failedSubject: (shop) => `Le paiement de votre abonnement à ${shop} n'a pas fonctionné`,
    failed: "Nous n'avons pas pu prélever le paiement de cette période sur votre carte. Nous réessaierons dans les prochains jours; vous gardez votre abonnement d'ici là. Pour ne pas le perdre, ajoutez une nouvelle carte.",
    endingSubject: (shop) => `Votre abonnement à ${shop} prend fin`,
    ending: (date) => `Votre abonnement ne sera pas renouvelé. Vous gardez tous ses avantages jusqu'au ${date}. Vous avez changé d'idée? Vous pouvez le garder depuis votre compte d'ici là.`,
    endedSubject: (shop) => `Votre abonnement à ${shop} est terminé`,
    ended: "Votre abonnement est terminé et aucun autre paiement ne sera pris. Merci d'avoir été membre.",
    button: "Ouvrir votre abonnement",
    cardButton: "Ajouter une nouvelle carte",
    giftSubject: (shop) => `On vous offre un abonnement à ${shop}`,
    gift: (from, plan, months, date) => `${from} vous offre ${months} mois de ${plan}. Votre abonnement commence aujourd'hui et dure jusqu'au ${date}. Rien d'autre ne sera facturé.`,
    giftNote: "Son message :",
    giftHow: "Connectez-vous à la boutique avec cette adresse courriel pour profiter de votre abonnement.",
    giftSentSubject: (shop) => `Votre abonnement-cadeau à ${shop} est en route`,
    giftSent: (to, months, plan) => `Merci. Nous avons écrit à ${to} pour lui annoncer vos ${months} mois de ${plan}.`,
    giftShopButton: "Visiter la boutique",
    giftEndedSubject: (shop) => `Votre abonnement-cadeau à ${shop} est terminé`,
    giftEnded: "Votre abonnement-cadeau est terminé. Rien ne sera facturé. Vous pouvez devenir membre depuis la page d'abonnement en tout temps.",
    giftJoinButton: "Voir les formules",
    postSubject: (shop, title) => `${shop} : ${title}`,
    postIntro: (shop) => `Une nouvelle publication pour les membres de ${shop} :`,
    postButton: "La lire dans votre compte",
  },
};

/** A plan as anyone sees it. */
const publicPlan = (id, p, currency) => ({
  id, name: p.name, description: p.description || "", perks: p.perks || [], interval: p.interval, priceMinor: p.priceMinor, trialDays: p.trialDays || 0, memberPercent: percentOf(p), currency,
  ...(p.bookingPercent > 0 ? { bookingPercent: p.bookingPercent } : {}),
  ...(p.includedVisits > 0 ? { includedVisits: p.includedVisits } : {}),
  ...(Array.isArray(p.includedServiceIds) && p.includedServiceIds.length ? { includedServiceIds: p.includedServiceIds } : {}),
  ...(p.box ? { box: p.box } : p.gifts === true ? { gifts: GIFT_MONTHS.map((months) => ({ months, priceMinor: giftPriceMinor(p, months) })) } : {}),
});
/** The address the card page took (Stripe's older and newer places for it), cleaned; null when there is none (M3a). */
function sessionAddress(session) {
  const ship = session?.collected_information?.shipping_details || session?.shipping_details || null;
  if (!ship?.address) return null;
  return cleanBoxAddress({ name: ship.name, ...ship.address });
}
/** A plan's member price percent (M2a), 0 when it has none or it isn't a whole 1 to 50. */
const percentOf = (p) => (Number.isInteger(p?.memberPercent) && p.memberPercent > 0 && p.memberPercent <= MAX_MEMBER_PERCENT ? p.memberPercent : 0);
/** A membership as its member sees it (never ids of the provider or keys). */
const memberView = (id, m) => ({
  id, state: m.state || "pending", plan: m.plan || null, periodEnd: m.periodEnd || "", trialEnd: m.trialEnd || "", card: m.card || null,
  startedAt: m.startedAt || "", endedAt: m.endedAt || "", test: m.mode === "test", cardPending: (m.cardSessions || []).some((c) => !c.done),
  ...(m.gift ? { gift: { months: m.gift.months || 0, from: m.gift.from || "" } } : {}),
  ...(m.box ? { box: true, address: m.address || null, skipMonth: m.skipMonth || "" } : {}),
  ...(m.state === "paused" ? { pausedAt: m.pausedAt || "" } : {}),
});
/** A membership as the owner sees it. */
const adminMember = (id, m) => ({
  ...memberView(id, m), name: m.customer?.name || "", email: m.customer?.email || "", planId: m.planId || "", createdAt: m.createdAt || "", checkedAt: m.checkedAt || "",
  ...(m.box ? { lastBoxMonth: m.lastBoxMonth || "", lastBoxOrder: m.lastBoxOrder || "", boxProblem: m.boxProblem || null } : {}),
});

/** When the sweep should read a membership again: soon after its paid period ends, and at least daily. Pure. */
function nextCheck(state, periodEnd, nowMs) {
  if (state === "ended") return null;
  if (state === "pending") return new Date(nowMs + PAGE_MINUTES * MINUTE).toISOString();
  if (state === "pastDue") return new Date(nowMs + 6 * HOUR).toISOString();
  const end = Date.parse(periodEnd || "");
  const soonAfterEnd = Number.isFinite(end) ? end + HOUR : Infinity;
  return new Date(Math.max(nowMs + 15 * MINUTE, Math.min(soonAfterEnd, nowMs + DAY))).toISOString();
}

function membershipActions({
  db, requireAdmin, identify, payments, shopTestMode, hitLimit, LIMITS, siteLink, shopName = () => "", currency,
  sendEmail = async () => {}, emailBrand = async () => ({}), ownerEmail = () => "",
  escapeHtml, risoLayout, risoButton, now = () => new Date(),
  // Box plans (M3b): the shop's clock, and index.js's maker of one paid box order (returns its id; safe to call again).
  zone = shopTimeZone, makeBoxOrder = null,
  // Sales tax (Sales tax + Tax centre plan, step 3): index.js's serviceTax, the shop's rate for where it is, or null when
  // it collects none. A member pays the plan plus that tax each time, in one line the card provider repeats.
  shopTax = async () => null,
  randomId = () => crypto.randomBytes(12).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 16).padEnd(8, "0"),
}) {
  const messages = ownerMessages({ db, sendEmail, emailBrand, shopName, escapeHtml, risoLayout, now });
  const plans = () => db.collection("membershipPlans");
  const members = () => db.collection("memberships");
  const accountUrl = (query = "") => siteLink(`/account/membership${query}`);
  /** The tax on one payment of `amountMinor`: what to add, the fields to keep on the record and words for the card page. */
  async function taxOn(amountMinor) {
    const tax = await Promise.resolve().then(shopTax).catch(() => null);
    const out = tax ? tax(amountMinor) : null;
    if (!out || !(out.taxMinor > 0)) return { taxMinor: 0, fields: {}, words: "" };
    return { taxMinor: out.taxMinor, fields: { taxMinor: out.taxMinor, taxLines: out.taxLines }, words: " (includes sales tax)" };
  }

  async function featureOn({ forNew = false } = {}) {
    const [features, start] = await Promise.all([
      db.collection("platform").doc("features").get().catch(() => null),
      db.collection("firstWeek").doc("start").get().catch(() => null),
    ]);
    const platform = features?.exists ? features.data() : null;
    // `forNew`: may somebody new start? Not once the control room closed it, though what was already sold is looked after.
    if (forNew && closedToNew(platform, "memberships")) return false;
    return waysOn(platform, start?.exists ? start.data() : null).includes("memberships");
  }
  /** The card account of one mode, and its subscriptions (null on a provider that has none yet). */
  async function account(mode) {
    const checkout = await payments.standaloneCheckout(mode === "test" ? "test" : "live");
    return { checkout, subscriptions: checkout?.subscriptions || null };
  }
  async function currentMode() { return (await shopTestMode()) ? "test" : "live"; }

  // The website shows its Membership link from `settings/website.membershipsLive` (a hint only; every action checks).
  async function tellWebsite() {
    try {
      // The Membership link shows only while there is a plan to join (8 December 2026): before, it showed as soon as
      // the switch was on and led to "We aren't taking new members right now".
      const live = (await featureOn()) && (await listPlans()).length > 0;
      const ref = db.collection("settings").doc("website");
      const snap = await ref.get();
      if (snap.exists && (snap.data().membershipsLive === true) !== live) await ref.set({ membershipsLive: live }, { merge: true });
      if (live) await markPagesChanged(db);
      return live;
    } catch (err) {
      console.warn("memberships: the website link wasn't updated:", err?.message || err);
      return null;
    }
  }

  async function listPlans({ hidden = false } = {}) {
    const snap = await plans().limit(50).get();
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }))
      .filter((p) => hidden || p.data.hidden !== true)
      .sort((a, b) => (a.data.priceMinor - b.data.priceMinor) || String(a.data.createdAt || "").localeCompare(String(b.data.createdAt || "")));
  }

  // ── Emails ─────────────────────────────────────────────────────────────────────────────────────────────────────

  async function tellMember(kind, m) {
    try {
      const say = french(m.locale) ? WORDS.fr : WORDS.en;
      const brand = await emailBrand();
      const shop = String(brand.shopName || shopName() || "").trim() || "the shop";
      const planLine = m.plan ? `${m.plan.name} (${planPriceWords(m.plan.priceMinor, m.plan.interval, m.plan.currency, french(m.locale) ? "fr-CA" : "en-CA")})` : "";
      const p = (t) => `<p style="margin:0 0 12px;">${escapeHtml(t)}</p>`;
      let subject, body, button = say.button, link = accountUrl();
      if (kind === "welcome") {
        subject = say.welcomeSubject(shop);
        body = p(say.welcome(planLine, shop)) + (m.state === "trial" && m.trialEnd ? p(say.trial(dateWords(m.trialEnd, m.locale))) : m.periodEnd ? p(say.next(dateWords(m.periodEnd, m.locale))) : "");
      } else if (kind === "failed") {
        subject = say.failedSubject(shop); body = p(say.failed); button = say.cardButton; link = accountUrl();
      } else if (kind === "ending") {
        subject = say.endingSubject(shop); body = p(say.ending(dateWords(m.periodEnd, m.locale)));
      } else {
        subject = say.endedSubject(shop); body = p(say.ended);
      }
      const html = risoLayout(`<h2 style="margin:0 0 12px;">${escapeHtml(subject)}</h2>${body}<div style="margin:16px 0 0;">${risoButton(escapeHtml(link), button, brand.accent, brand.theme)}</div>`, { ...brand, shopName: shop });
      await sendEmail({ to: m.customer.email, subject: m.mode === "test" ? `[TEST] ${subject}` : subject, html, queue: `membership-${kind}` });
    } catch (err) {
      console.warn(`memberships: the ${kind} email wasn't sent:`, err?.message || err);
    }
  }
  async function tellOwner(m) {
    const to = ownerEmail();
    if (!to) return;
    const line = `${m.customer.name || m.customer.email} joined ${m.plan?.name || "a plan"}.`;
    await sendEmail({ to, kind: "new-member", subject: `${m.mode === "test" ? "[TEST] " : ""}[MEMBER] New member: ${m.plan?.name || ""}`.trim(), html: risoLayout(`<p>${escapeHtml(line)}</p><p>${risoButton(escapeHtml(siteLink("/admin#memberships")), "Open Members")}</p>`, {}) }).catch(() => {});
  }

  // ── Reading the provider ───────────────────────────────────────────────────────────────────────────────────────

  /**
   * Writes what the provider says about a membership's subscription and sends the email the change calls for, once.
   * Returns the membership as saved.
   */
  async function apply(id, sub) {
    const nowMs = now().getTime();
    const at = new Date(nowMs).toISOString();
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(members().doc(id));
      if (!snap.exists) return null;
      const before = snap.data();
      const state = memberState(sub.status, sub.cancelAtPeriodEnd, sub.paused === true && !sub.pausedUntil);
      const fields = {
        state, subscription: sub.id, stripeCustomer: sub.customer || before.stripeCustomer || "", periodEnd: sub.periodEnd || before.periodEnd || "",
        trialEnd: sub.trialEnd || "", card: sub.card || before.card || null, checkedAt: at, checkAfter: nextCheck(state, sub.periodEnd, nowMs), updatedAt: at,
        ...(state !== "pending" && !before.startedAt ? { startedAt: at } : {}),
        ...(state === "ended" && !before.endedAt ? { endedAt: sub.endedAt || at } : {}),
        // Paused (M3c): when it started; cleared when it isn't any more.
        ...(state === "paused" ? (before.pausedAt ? {} : { pausedAt: at }) : (before.pausedAt ? { pausedAt: null } : {})),
      };
      // Each email once: welcome on starting, failed once per period, ending once per period, ended once.
      const emails = [];
      if (state !== "pending" && state !== "ended" && !before.welcomedAt) { emails.push("welcome"); fields.welcomedAt = at; }
      if (state === "pastDue" && before.failedEmailedFor !== fields.periodEnd) { emails.push("failed"); fields.failedEmailedFor = fields.periodEnd; }
      if (state === "ending" && before.endingEmailedFor !== fields.periodEnd) { emails.push("ending"); fields.endingEmailedFor = fields.periodEnd; }
      if (state === "ended" && before.startedAt && !before.endedEmailedAt) { emails.push("ended"); fields.endedEmailedAt = at; }
      tx.set(members().doc(id), fields, { merge: true });
      return { m: { ...before, ...fields }, emails, joined: !before.startedAt && state !== "pending" && state !== "ended" };
    });
    if (!result) return null;
    for (const kind of result.emails) await tellMember(kind, result.m);
    if (result.joined) await tellOwner(result.m);
    return result.m;
  }

  /** A pending membership whose card page was finished: its subscription. */
  async function fromSessions(id, m, acc) {
    for (const sid of (m.sessions || []).slice(-5)) {
      if (!SESSION_ID.test(sid)) continue;
      const session = await acc.checkout.read(sid).catch(() => null);
      if (!session || (session.metadata?.membership && session.metadata.membership !== id) || session.status !== "complete") continue;
      const subId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      if (!subId) continue;
      const sub = await acc.subscriptions.read(subId);
      if (sub && sub.metadata?.membership && sub.metadata.membership !== id) continue;
      if (!sub) continue;
      // A box plan's card page took the address the boxes go to (M3a); the member can change it later.
      const address = m.box && !m.address ? sessionAddress(session) : null;
      if (address) await members().doc(id).set({ address, updatedAt: now().toISOString() }, { merge: true });
      return apply(id, sub);
    }
    return null;
  }

  // A page that couldn't be read may hold the member's new card, so it is asked about again for this long (cardPages.js).
  const CARD_WAIT = 7 * 24 * HOUR;

  /** New cards from finished card pages go onto the subscription. */
  async function takeNewCards(id, m, acc) {
    const open = (m.cardSessions || []).filter((c) => !c.done && SESSION_ID.test(c.id));
    if (!open.length || !m.subscription) return m;
    let card = null;
    const done = new Set();
    for (const c of open) {
      let unread = false;
      const saved = await acc.checkout.savedCard(c.id).catch((err) => { unread = !noSuchPage(err); return null; });
      if (saved?.paymentMethod) {
        await acc.subscriptions.setCard(m.subscription, saved.paymentMethod);
        card = { brand: saved.brand, last4: saved.last4 };
        done.add(c.id);
      } else if (Date.parse(c.at || "") + (unread ? CARD_WAIT : PAGE_MINUTES * MINUTE) < now().getTime()) done.add(c.id);
    }
    if (!done.size) return m;
    const cardSessions = (m.cardSessions || []).map((c) => (done.has(c.id) ? { ...c, done: true } : c)).slice(-10);
    await members().doc(id).set({ cardSessions, ...(card ? { card } : {}), updatedAt: now().toISOString() }, { merge: true });
    return { ...m, cardSessions, ...(card ? { card } : {}) };
  }

  /**
   * The membership's paid invoices, kept on it for the money pages (`payments`). Read when an invoice event arrived
   * (`force`), else at most every PAYMENTS_EVERY, so the daily sweep checks each live membership against the provider.
   * Never throws: a failed read keeps what was saved.
   */
  async function recordPayments(id, m, acc, force) {
    if (!acc.subscriptions?.invoices || !m.subscription) return m;
    const nowMs = now().getTime();
    if (!force && Date.parse(m.paymentsReadAt || "") + PAYMENTS_EVERY > nowMs) return m;
    try {
      const invoices = await acc.subscriptions.invoices(m.subscription, 24);
      const fields = { payments: mergePayments(m.payments, invoices), paymentsReadAt: new Date(nowMs).toISOString() };
      await members().doc(id).set(fields, { merge: true });
      return { ...m, ...fields };
    } catch (err) {
      console.warn(`memberships: couldn't read the payments of ${id}:`, err?.message || err);
      return m;
    }
  }

  /** Reads one membership again from the provider. Never throws: a failed read keeps what was saved. */
  async function refresh(id, m, { invoices = false } = {}) {
    if (m.gift) return giftTick(id, m);
    try {
      const acc = await account(m.mode);
      if (!acc.subscriptions) return m;
      if (m.state === "pending" && !m.subscription) {
        const started = await fromSessions(id, m, acc);
        return started ? recordPayments(id, started, acc, true) : m;
      }
      if (!m.subscription) return m;
      const withCard = await takeNewCards(id, m, acc);
      const sub = await acc.subscriptions.read(m.subscription);
      const saved = sub ? (await apply(id, sub)) || withCard : withCard;
      return recordPayments(id, saved, acc, invoices);
    } catch (err) {
      console.warn(`memberships: couldn't read ${id}:`, err?.message || err);
      // Tried again in an hour, so members the provider can't answer for never fill the sweep and hold up everyone else.
      const nowMs = now().getTime();
      if (Date.parse(m.checkAfter || "") <= nowMs) await members().doc(id).set({ checkAfter: new Date(nowMs + HOUR).toISOString() }, { merge: true }).catch(() => {});
      return m;
    }
  }

  /** A subscription or invoice event (stripeWebhook): reads that membership again. Ignores anything else. */
  async function onEvent(event) {
    const type = String(event?.type || "");
    if (!/^(customer\.subscription\.|invoice\.)/.test(type)) return false;
    const object = event.data?.object || {};
    const subId = type.startsWith("invoice.")
      ? (typeof object.subscription === "string" ? object.subscription : object.subscription?.id || object.parent?.subscription_details?.subscription || "")
      : object.id;
    if (!/^sub_[A-Za-z0-9_]+$/.test(String(subId || ""))) return false;
    const snap = await members().where("subscription", "==", subId).limit(1).get();
    if (snap.empty) return false;
    await refresh(snap.docs[0].id, snap.docs[0].data(), { invoices: type.startsWith("invoice.") });
    return true;
  }

  /** Pending pages nobody finished are closed; live memberships due a read are read. Runs whatever the switches say. */
  async function sweep() {
    const nowMs = now().getTime();
    const snap = await members().where("checkAfter", "<=", new Date(nowMs).toISOString()).limit(50).get();
    let read = 0, closed = 0;
    for (const doc of snap.docs) {
      let m = doc.data();
      m = await refresh(doc.id, m);
      read += 1;
      if (m.state === "pending" && Date.parse(m.createdAt || "") + PAGE_MINUTES * MINUTE <= nowMs) {
        const reached = await account(m.mode).catch(() => null);
        const reads = watchReads(reached?.checkout);
        const acc = reached && { ...reached, checkout: reads.checkout };
        for (const sid of m.sessions || []) if (SESSION_ID.test(sid)) await acc?.checkout?.close(sid).catch(() => {});
        let unread = !reached;
        if (acc?.subscriptions && (await fromSessions(doc.id, m, acc).catch(() => { unread = true; return null; }))) continue;
        // The page or its subscription couldn't be read, so they may be paying already: read it again soon (cardPages.js).
        if ((unread || reads.unread()) && worthWaiting(m.createdAt, nowMs)) {
          await members().doc(doc.id).set({ checkAfter: new Date(nowMs + 15 * MINUTE).toISOString() }, { merge: true });
          continue;
        }
        await members().doc(doc.id).set({ state: "ended", neverStarted: true, checkAfter: null, endedAt: new Date(nowMs).toISOString(), updatedAt: new Date(nowMs).toISOString() }, { merge: true });
        closed += 1;
      }
    }
    const boxes = await sweepBoxes().catch((err) => { console.warn("memberships: box orders failed:", err?.message || err); return { made: 0 }; });
    const giftsSettled = await sweepGifts().catch((err) => { console.warn("memberships: gifts failed:", err?.message || err); return 0; });
    return { read, closed, boxes: boxes.made, gifts: giftsSettled };
  }

  // ── Boxes (M3b) ────────────────────────────────────────────────────────────────────────────────────────────────

  const BOX_RETRY = HOUR;
  const BOXES_PER_RUN = 40;

  /** Plans that send a box, with the members who get one this mode (paid, or in a trial that may turn paid). */
  async function boxPlans() {
    return (await listPlans({ hidden: true })).filter((p) => Array.isArray(p.data.box?.items) && p.data.box.items.length);
  }
  async function readBook(id) {
    if (typeof id !== "string" || !id || id.includes("/")) return null;
    const snap = await db.collection("books").doc(id).get().catch(() => null);
    return snap?.exists ? snap.data() : null;
  }

  /**
   * What this month's boxes are short of, plan by plan, during the three days before each cut-off (else an empty list).
   * Members counted: box memberships in the shop's current mode that are paid or in a trial.
   */
  async function boxWarnings(nowMs = now().getTime()) {
    const z = zone();
    const day = shopDayOfMonth(nowMs, z);
    const mode = await currentMode();
    const out = [];
    for (const plan of await boxPlans()) {
      const { items, cutoffDay } = plan.data.box;
      if (!inStockWarning(day, cutoffDay)) continue;
      const snap = await members().where("planId", "==", plan.id).limit(MAX_LISTED).get();
      const count = snap.docs.map((d) => d.data()).filter((m) => m.box && (m.mode || "live") === mode && (getsBox(m.state) || m.state === "trial") && m.skipMonth !== boxMonth(nowMs, z)).length;
      const books = new Map();
      for (const item of items) if (!books.has(item.bookId)) books.set(item.bookId, await readBook(item.bookId));
      const short = boxShortfall(items, count, (id) => books.get(id) || null);
      if (short.length) out.push({ planId: plan.id, planName: String(plan.data.name || ""), cutoffDay, members: count, month: boxMonth(nowMs, z), short });
    }
    return out;
  }

  /** The owner's morning note about short stock: once per plan and month, from 8 a.m. shop time. */
  async function warnOwner(nowMs) {
    const to = ownerEmail();
    if (!to || shopHour(nowMs, zone()) < 8) return;
    for (const w of await boxWarnings(nowMs)) {
      const ref = plans().doc(w.planId);
      const fresh = await ref.get();
      if (!fresh.exists || fresh.data().boxWarnedFor === w.month) continue;
      await ref.set({ boxWarnedFor: w.month }, { merge: true });
      const rows = w.short.map((l) => `<li>${escapeHtml(l.title)}: ${l.need} needed, ${l.have} on the shelf</li>`).join("");
      const html = `<p>Not enough stock for this month's boxes for ${escapeHtml(w.planName)}. The orders are made on the ${dayOrdinal(w.cutoffDay)} for ${w.members} member${w.members === 1 ? "" : "s"}.</p><ul>${rows}</ul><p>${risoButton(escapeHtml(siteLink("/admin#memberships")), "Open Members")}</p>`;
      await sendEmail({ to, kind: "boxes-short", subject: `[STOCK] Not enough for this month's ${w.planName} boxes`, html: risoLayout(html, {}) }).catch(() => {});
    }
  }

  /**
   * On or after each box plan's cut-off day (shop time), one paid order per member for the month: box memberships that
   * are active or ending, have an address and were paid up by the cut-off. `makeBoxOrder` makes the order at a fixed id
   * for the membership and month, so a second run (or two at once) never makes two. A refusal (a product removed, say) is
   * kept on the membership and tried again after an hour.
   */
  async function sweepBoxes() {
    if (!makeBoxOrder || !(await featureOn())) return { made: 0 };
    const nowMs = now().getTime();
    const z = zone();
    const month = boxMonth(nowMs, z);
    const day = shopDayOfMonth(nowMs, z);
    await warnOwner(nowMs).catch((err) => console.warn("memberships: the stock note failed:", err?.message || err));
    let made = 0, tried = 0;
    for (const plan of await boxPlans()) {
      const { cutoffDay } = plan.data.box;
      if (day < cutoffDay) continue;
      const snap = await members().where("planId", "==", plan.id).limit(MAX_LISTED).get();
      for (const doc of snap.docs) {
        if (tried >= BOXES_PER_RUN) return { made };
        const m = doc.data();
        if (!m.box || !getsBox(m.state) || !m.address || m.lastBoxMonth === month || m.skipMonth === month) continue;
        if (!paidByCutoff(m, month, cutoffDay, z)) continue;
        if (m.boxProblem?.month === month && nowMs - Date.parse(m.boxProblem.at || "") < BOX_RETRY) continue;
        tried += 1;
        const at = new Date(nowMs).toISOString();
        try {
          const orderId = await makeBoxOrder({ membershipId: doc.id, member: m, plan: { id: plan.id, ...plan.data }, month });
          await members().doc(doc.id).set({ lastBoxMonth: month, lastBoxOrder: orderId, boxProblem: null, updatedAt: at }, { merge: true });
          made += 1;
        } catch (err) {
          const text = String(err?.message || "The box order couldn't be made.").slice(0, 300);
          await members().doc(doc.id).set({ boxProblem: { month, text, at }, updatedAt: at }, { merge: true });
        }
      }
    }
    return { made };
  }

  // ── Members (validateDiscountCode actions) ─────────────────────────────────────────────────────────────────────

  // ── Gift memberships (M5) ──────────────────────────────────────────────────────────────────────────────────────
  // A signed-in buyer pays once for 3, 6 or 12 months of a plan that allows gifts (never a box plan). The gift is kept in
  // membershipGifts/{id} (server-only); once its card page reads paid, the person it is for gets an ordinary membership
  // (`memberships/g<giftId>`, `gift: {id, months, from}`, no subscription) that ends by itself at `periodEnd`. Nothing
  // repeats, so the member has nothing to cancel or pay; they join a plan of their own after it ends.
  const gifts = () => db.collection("membershipGifts");
  const giftMemberId = (giftId) => `g${giftId}`.slice(0, 40);

  /** A gift membership: ends by itself once its months are over. */
  async function giftTick(id, m) {
    const nowMs = now().getTime();
    if (m.state === "ended") return m;
    const end = Date.parse(m.periodEnd || "");
    if (Number.isFinite(end) && end <= nowMs) {
      const at = new Date(nowMs).toISOString();
      const ended = { ...m, state: "ended", endedAt: at, checkAfter: null, updatedAt: at };
      await members().doc(id).set({ state: "ended", endedAt: at, checkAfter: null, updatedAt: at }, { merge: true });
      if (!m.endedEmailedAt) {
        await tellGift("ended", ended);
        await members().doc(id).set({ endedEmailedAt: at }, { merge: true });
      }
      return ended;
    }
    const due = Number.isFinite(end) ? new Date(end + MINUTE).toISOString() : null;
    if (due && m.checkAfter !== due) await members().doc(id).set({ checkAfter: due }, { merge: true });
    return m;
  }

  async function tellGift(kind, m, g = null) {
    try {
      const fr = french(m.locale);
      const say = fr ? WORDS.fr : WORDS.en;
      const brand = await emailBrand();
      const shop = String(brand.shopName || shopName() || "").trim() || "the shop";
      const p = (t) => `<p style="margin:0 0 12px;">${escapeHtml(t)}</p>`;
      const planName = m.plan?.name || "";
      let to, subject, body, button, link;
      if (kind === "given") {
        to = m.customer.email; subject = say.giftSubject(shop); button = say.button; link = accountUrl();
        body = p(say.gift(m.gift.from || shop, planName, m.gift.months, dateWords(m.periodEnd, m.locale)))
          + (g?.message ? p(say.giftNote) + `<blockquote style="margin:0 0 12px;padding:0 0 0 12px;border-left:3px solid currentColor;">${escapeHtml(g.message).replace(/\n/g, "<br>")}</blockquote>` : "")
          + p(say.giftHow);
      } else if (kind === "sent") {
        to = g.buyer.email; subject = say.giftSentSubject(shop); button = say.giftShopButton; link = siteLink("/");
        body = p(say.giftSent(g.to.name || g.to.email, g.months, planName));
      } else {
        to = m.customer.email; subject = say.giftEndedSubject(shop); button = say.giftJoinButton; link = siteLink("/membership");
        body = p(say.giftEnded);
      }
      const html = risoLayout(`<h2 style="margin:0 0 12px;">${escapeHtml(subject)}</h2>${body}<div style="margin:16px 0 0;">${risoButton(escapeHtml(link), button, brand.accent, brand.theme)}</div>`, { ...brand, shopName: shop });
      await sendEmail({ to, subject: m.mode === "test" ? `[TEST] ${subject}` : subject, html, queue: `membership-gift-${kind}` });
    } catch (err) {
      console.warn(`memberships: the gift ${kind} email wasn't sent:`, err?.message || err);
    }
  }

  /** Reads a pending gift's card page; once paid, makes the membership (safe to run twice) and sends both emails. */
  async function settleGift(id, g) {
    if (g.state !== "pending") return g;
    const nowMs = now().getTime();
    const acc = await account(g.mode);
    const reads = watchReads(acc.checkout);
    let paid = null, open = false;
    for (const sid of g.sessions || []) {
      const session = await reads.checkout?.read(sid).catch(() => null);
      if (!session) continue;
      if (session.payment_status === "paid") { paid = session; break; }
      if (session.status === "open") open = true;
    }
    const at = new Date(nowMs).toISOString();
    if (!paid) {
      const unread = reads.unread() && worthWaiting(g.createdAt, nowMs);
      if (!open && !unread && Date.parse(g.createdAt || "") + PAGE_MINUTES * MINUTE <= nowMs) {
        await gifts().doc(id).set({ state: "ended", checkAfter: null, updatedAt: at }, { merge: true });
        return { ...g, state: "ended" };
      }
      return g;
    }
    const memberId = giftMemberId(id);
    const existing = await members().doc(memberId).get();
    let m = existing.exists ? existing.data() : null;
    if (!m) {
      const periodEnd = giftEnd(at, g.months);
      m = {
        planId: g.planId, plan: g.plan, customer: { email: g.to.email, name: g.to.name || "", uid: "" }, state: "active", mode: g.mode,
        gift: { id, months: g.months, from: g.buyer.name || "" }, sessions: [], cardSessions: [], locale: g.locale || "en",
        // The one payment, so Bookkeeping counts it with the other membership payments (test ones are left out there).
        payments: [{ id: `gift-${id}`, amountMinor: g.priceMinor + (Number(g.taxMinor) || 0), currency: String(g.currency || "").toUpperCase(), paidAt: at, periodEnd,
          ...(g.taxMinor > 0 ? { taxMinor: g.taxMinor, taxLines: g.taxLines || [] } : {}) }],
        startedAt: at, periodEnd, createdAt: at, updatedAt: at, checkAfter: new Date(Date.parse(periodEnd) + MINUTE).toISOString(),
      };
      await members().doc(memberId).set(m);
    }
    const paymentIntent = typeof paid.payment_intent === "string" ? paid.payment_intent : paid.payment_intent?.id || "";
    await gifts().doc(id).set({ state: "paid", membershipId: memberId, paidAt: g.paidAt || at, checkAfter: null, updatedAt: at, ...(paymentIntent ? { paymentIntent } : {}) }, { merge: true });
    if (!g.emailedAt) {
      await tellGift("given", m, g);
      await tellGift("sent", m, g);
      await gifts().doc(id).set({ emailedAt: at }, { merge: true });
    }
    return { ...g, state: "paid", membershipId: memberId };
  }

  async function sweepGifts() {
    const snap = await gifts().where("checkAfter", "<=", now().toISOString()).limit(30).get();
    let settled = 0;
    for (const doc of snap.docs) {
      const before = doc.data();
      const after = await settleGift(doc.id, before).catch((err) => { console.warn(`memberships: gift ${doc.id}:`, err?.message || err); return before; });
      if (after.state === "pending") await gifts().doc(doc.id).set({ checkAfter: new Date(now().getTime() + 5 * MINUTE).toISOString() }, { merge: true });
      else settled += 1;
    }
    return settled;
  }

  /** A gift as its buyer sees it on the thank-you. */
  const giftView = (id, g) => ({ id, state: g.state === "paid" ? "paid" : g.state === "ended" ? "ended" : "pending", months: g.months, plan: g.plan?.name || "", to: g.to?.name || g.to?.email || "" });

  // ── Members' posts (M5b) ───────────────────────────────────────────────────────────────────────────────────────
  // memberPosts/{id} (server-only): `title`, `body`, `planIds` (empty: every plan), `publishedAt`, and once emailed
  // `emailedAt`/`emailedTo`. Members with perks read the ones for their plan in their account (`membershipPosts`).
  const posts = () => db.collection("memberPosts");
  const POST_EMAILS = 500;
  const postView = (id, p) => ({ id, title: p.title || "", body: p.body || "", planIds: p.planIds || [], publishedAt: p.publishedAt || "", updatedAt: p.updatedAt || "", emailedTo: p.emailedTo || 0, emailedAt: p.emailedAt || "" });
  async function listPosts() {
    const snap = await posts().limit(MAX_POSTS).get();
    return snap.docs.map((d) => ({ id: d.id, data: d.data() })).sort((a, b) => String(b.data.publishedAt).localeCompare(String(a.data.publishedAt)));
  }
  /** Emails a post to the members it is for (paid up, this mode), once each. Returns how many it went to. */
  async function emailPost(id, p, mode) {
    const brand = await emailBrand();
    const shop = String(brand.shopName || shopName() || "").trim() || "the shop";
    const rows = await members().where("state", "in", LIVE).limit(MAX_LISTED).get();
    const seen = new Set();
    let sent = 0;
    for (const d of rows.docs) {
      const m = d.data();
      const to = String(m.customer?.email || "").toLowerCase();
      if (!to || seen.has(to) || (m.mode === "test") !== (mode === "test") || !postFor(p.planIds, String(m.planId || ""))) continue;
      seen.add(to);
      if (sent >= POST_EMAILS) break;
      const say = french(m.locale) ? WORDS.fr : WORDS.en;
      const subject = say.postSubject(shop, p.title);
      const body = `<p style="margin:0 0 12px;">${escapeHtml(say.postIntro(shop))}</p><h2 style="margin:0 0 12px;">${escapeHtml(p.title)}</h2>`
        + p.body.split(/\n{2,}/).map((para) => `<p style="margin:0 0 12px;">${escapeHtml(para).replace(/\n/g, "<br>")}</p>`).join("");
      const html = risoLayout(`${body}<div style="margin:16px 0 0;">${risoButton(escapeHtml(accountUrl("?posts=1")), say.postButton, brand.accent, brand.theme)}</div>`, { ...brand, shopName: shop });
      try {
        await sendEmail({ to, subject: mode === "test" ? `[TEST] ${subject}` : subject, html, queue: "membership-post" });
        sent += 1;
      } catch (err) {
        console.warn(`memberships: post ${id} wasn't emailed to one member:`, err?.message || err);
      }
    }
    return sent;
  }

  async function mine(email) {
    const snap = await members().where("customer.email", "==", email).limit(20).get();
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  }

  async function handlePublic(req, res) {
    const action = req.body?.action;
    res.set("Cache-Control", "private, no-store");
    if (!(await hitLimit(db, "membership", req, LIMITS.membership))) return fail(res, 429, "Too many tries. Please wait a few minutes and try again.");
    try {
      const nowMs = now().getTime();
      if (action === "membershipInfo") {
        if (!(await featureOn({ forNew: true }))) return res.status(200).json({ on: false });
        const acc = await account(await currentMode());
        // plusTax: the shop collects sales tax, so the card page adds it to every payment (tax plan step 3).
        const plusTax = (await taxOn(10000)).taxMinor > 0;
        return res.status(200).json({ on: true, currency: currency(), ready: !!acc.subscriptions, ...(plusTax ? { plusTax } : {}), plans: (await listPlans()).map((p) => publicPlan(p.id, p.data, currency())) });
      }
      if (action === "membershipPage") {
        // A members-only page (M2b): status "members", which no rule lets a shopper read. Anyone learns its title (for
        // the "for members" box); only a signed-in member with perks in this mode gets its words.
        const slug = String(req.body?.slug || "").toLowerCase();
        if (!SLUG.test(slug) || !(await featureOn())) return fail(res, 404, "There's no page here.", "not_found");
        const found = await db.collection("pages").where("slug", "==", slug).where("status", "==", "members").limit(1).get();
        const doc = found.docs[0];
        if (!doc) return fail(res, 404, "There's no page here.", "not_found");
        const p = doc.data();
        const viewer = await identify(req);
        const member = viewer?.email ? await hasMembership(viewer.email, (await currentMode()) === "test") : false;
        const shown = { id: doc.id, slug, title: String(p.title || "") };
        if (!member) return res.status(200).json({ locked: true, signedIn: !!viewer?.email, page: shown });
        return res.status(200).json({ locked: false, page: { ...shown, body: String(p.body || ""), seoTitle: p.seoTitle || "", metaDescription: p.metaDescription || "", updatedAt: p.updatedAt || "" } });
      }
      const who = await identify(req);
      if (!who?.email) return fail(res, 401, "Please sign in to your account first.", "sign_in");

      if (action === "membershipMine") {
        // A member's own account works even after the shop stops taking new members.
        const rows = await mine(who.email);
        const out = [];
        for (const r of rows) {
          // Never read yet (no checkedAt) counts as stale: a page just finished must show at once.
          const stale = r.data.state !== "ended" && !(Date.parse(r.data.checkedAt || "") + 5 * MINUTE >= nowMs);
          const m = stale || (r.data.cardSessions || []).some((c) => !c.done) ? await refresh(r.id, r.data) : r.data;
          if (!m.neverStarted) out.push(memberView(r.id, m));
        }
        out.sort((a, b) => (a.state === "ended") - (b.state === "ended") || String(b.startedAt).localeCompare(String(a.startedAt)));
        // Square can't take a new card for a repeating payment here (M4): the account hides New card rather than fail.
        const noNewCard = out.length ? await currentMode().then(account).then((acc) => acc?.subscriptions?.cardChange === false).catch(() => false) : false;
        return res.status(200).json({ memberships: noNewCard ? out.map((m) => ({ ...m, noNewCard: true })) : out, currency: currency() });
      }

      if (action === "membershipJoin") {
        if (!(await featureOn({ forNew: true }))) return fail(res, 409, "This shop isn't taking new members right now.", "off");
        const planId = String(req.body?.planId || "");
        const planSnap = ID.test(planId) ? await plans().doc(planId).get() : null;
        if (!planSnap?.exists || planSnap.data().hidden === true) return fail(res, 404, "That plan isn't available any more. Reload the page to see the plans.", "plan");
        const plan = planSnap.data();
        // One membership at a time: refresh what they have first, so a lapsed one doesn't block them.
        const existing = [];
        for (const r of await mine(who.email)) existing.push((await refresh(r.id, r.data)).state || "pending");
        if (!mayJoin(existing)) return fail(res, 409, "You're already a member. You can see your membership in your account.", "member");
        if (!(await hitLimit(db, "membershipPage", req, { max: PAGES_PER_HOUR, windowMs: HOUR }, { key: `member:${who.email}` }))) {
          return fail(res, 429, "You've tried several times in a short while. Please wait an hour and try again.", "too_many");
        }
        const mode = await currentMode();
        const acc = await account(mode);
        if (!acc.subscriptions) return fail(res, 409, "This shop can't take membership payments yet. Please contact the shop.", "not_available");
        const id = randomId();
        const at = new Date(nowMs).toISOString();
        const taxed = await taxOn(plan.priceMinor);
        const record = {
          planId, plan: { name: plan.name, interval: plan.interval, priceMinor: plan.priceMinor, trialDays: plan.trialDays || 0, currency: currency(), ...taxed.fields },
          customer: { email: who.email, name: String(who.name || "").slice(0, 100), uid: who.uid || "" }, state: "pending", mode, sessions: [], cardSessions: [],
          locale: french(req.body?.locale) ? "fr" : "en", createdAt: at, updatedAt: at, checkAfter: nextCheck("pending", "", nowMs),
          ...(plan.box ? { box: true } : {}),
        };
        await members().doc(id).set(record);
        const shop = shopName();
        const name = `${shop ? `${shop}: ` : ""}${plan.name}${taxed.words}`.slice(0, 250);
        const metadata = { membership: id };
        let session;
        try {
          session = await acc.checkout.open({
            // No client_reference_id: that names an order, and the webhook's order path must never see this page.
            mode: "subscription", customer_email: who.email, metadata,
            expires_at: Math.floor(nowMs / 1000) + PAGE_MINUTES * 60,
            success_url: accountUrl(`?joined=${encodeURIComponent(id)}`), cancel_url: siteLink("/membership"),
            line_items: [{ quantity: 1, price_data: { currency: currency().toLowerCase(), unit_amount: plan.priceMinor + taxed.taxMinor, recurring: { interval: plan.interval }, product_data: { name } } }],
            subscription_data: { description: name, metadata, ...(plan.trialDays ? { trial_period_days: plan.trialDays } : {}) },
            // A plan that ships a box asks where to send it, on the provider's own page (M3a).
            ...(plan.box ? { shipping_address_collection: { allowed_countries: [...BOX_COUNTRIES] } } : {}),
          }, `membership-${id}`);
        } catch (err) {
          await members().doc(id).set({ state: "ended", neverStarted: true, checkAfter: null, updatedAt: now().toISOString() }, { merge: true });
          if (err?.code === "monthly_plan_only" || err?.code === "reconnect") return fail(res, 409, "This shop can't take repeating payments yet. Please contact the shop.", "not_available");
          if (["test_only", "not_connected", "not_available"].includes(err?.code)) return fail(res, 409, "This shop can't take membership payments yet. Please contact the shop.", "not_available");
          throw err;
        }
        await members().doc(id).set({ sessions: [session.id] }, { merge: true });
        return res.status(200).json({ url: session.url, id });
      }

      if (action === "membershipPosts") {
        // Posts for the plans this person has perks on, in this mode; nobody else learns anything about them.
        const mode = await currentMode();
        const planIds = new Set();
        for (const r of await mine(who.email)) if (hasPerks(r.data.state) && (r.data.mode === "test") === (mode === "test") && r.data.planId) planIds.add(String(r.data.planId));
        if (!planIds.size || !(await featureOn())) return res.status(200).json({ member: false, posts: [] });
        const shown = (await listPosts()).filter((x) => [...planIds].some((id) => postFor(x.data.planIds, id))).slice(0, 30)
          .map((x) => ({ id: x.id, title: x.data.title || "", body: x.data.body || "", publishedAt: x.data.publishedAt || "" }));
        return res.status(200).json({ member: true, posts: shown });
      }

      if (action === "membershipGift") {
        if (!(await featureOn({ forNew: true }))) return fail(res, 409, "This shop isn't taking new members right now.", "off");
        const planId = String(req.body?.planId || "");
        const planSnap = ID.test(planId) ? await plans().doc(planId).get() : null;
        const plan = planSnap?.exists ? planSnap.data() : null;
        if (!plan || plan.hidden === true || plan.gifts !== true || plan.box) return fail(res, 404, "That plan can't be given as a gift. Reload the page to see the plans.", "plan");
        const cleaned = cleanGift(req.body?.gift, who.email);
        if ("problem" in cleaned) return fail(res, 400, cleaned.problem, cleaned.field);
        const { months, to, message } = cleaned.gift;
        const priceMinor = giftPriceMinor(plan, months);
        if (!priceMinor) return fail(res, 404, "That plan can't be given as a gift. Reload the page to see the plans.", "plan");
        if (!(await hitLimit(db, "membershipPage", req, { max: PAGES_PER_HOUR, windowMs: HOUR }, { key: `member:${who.email}` }))) {
          return fail(res, 429, "You've tried several times in a short while. Please wait an hour and try again.", "too_many");
        }
        const mode = await currentMode();
        const acc = await account(mode);
        if (!acc.checkout) return fail(res, 409, "This shop can't take card payments for gifts yet. Please contact the shop.", "not_available");
        const id = randomId();
        const at = new Date(nowMs).toISOString();
        const taxed = await taxOn(priceMinor);
        await gifts().doc(id).set({
          planId, plan: { name: plan.name, interval: plan.interval, priceMinor: plan.priceMinor, trialDays: 0, currency: currency() }, months, priceMinor, currency: currency(), ...taxed.fields,
          buyer: { email: who.email, name: String(who.name || "").slice(0, 100), uid: who.uid || "" }, to, message, state: "pending", mode, sessions: [],
          locale: french(req.body?.locale) ? "fr" : "en", createdAt: at, updatedAt: at, checkAfter: new Date(nowMs + 5 * MINUTE).toISOString(),
        });
        const shop = shopName();
        const name = `${shop ? `${shop}: ` : ""}Gift membership, ${plan.name} (${months} months)${taxed.words}`.slice(0, 250);
        const metadata = { gift_membership: id };
        let session;
        try {
          session = await acc.checkout.open({
            mode: "payment", customer_email: who.email, metadata, expires_at: Math.floor(nowMs / 1000) + PAGE_MINUTES * 60,
            success_url: siteLink(`/membership?gift=${encodeURIComponent(id)}`), cancel_url: siteLink("/membership"),
            line_items: [{ quantity: 1, price_data: { currency: currency().toLowerCase(), unit_amount: priceMinor + taxed.taxMinor, product_data: { name } } }],
            payment_intent_data: { description: name, metadata },
          }, `membership-gift-${id}`);
        } catch (err) {
          await gifts().doc(id).set({ state: "ended", checkAfter: null, updatedAt: now().toISOString() }, { merge: true });
          if (err?.code === "currency_mismatch") return fail(res, 409, err.message, "currency_mismatch");
          if (["test_only", "not_connected", "not_available"].includes(err?.code)) return fail(res, 409, "This shop can't take card payments for gifts yet. Please contact the shop.", "not_available");
          throw err;
        }
        await gifts().doc(id).set({ sessions: [session.id] }, { merge: true });
        return res.status(200).json({ url: session.url, id });
      }

      if (action === "membershipGiftStatus") {
        const id = String(req.body?.id || "");
        const snap = ID.test(id) ? await gifts().doc(id).get() : null;
        if (!snap?.exists || snap.data().buyer?.email !== who.email) return fail(res, 404, "We couldn't find that gift.", "not_found");
        const g = await settleGift(id, snap.data()).catch(() => snap.data());
        return res.status(200).json({ gift: giftView(id, g) });
      }

      // The member's own membership: cancel, resume, new card.
      const id = String(req.body?.id || "");
      const snap = ID.test(id) ? await members().doc(id).get() : null;
      if (!snap?.exists || snap.data().customer?.email !== who.email) return fail(res, 404, "We couldn't find that membership.", "not_found");
      const m = snap.data();
      // A gift (M5) repeats nothing and ends by itself: there is nothing to cancel, pause or pay.
      if (m.gift) return fail(res, 409, "A gift membership ends by itself, so there's nothing to change.", "gift");
      if (action === "membershipAddress") {
        // Where the boxes go (M3a): only on a box membership that hasn't ended.
        if (!m.box || m.state === "ended") return fail(res, 409, "That membership doesn't send boxes.", "state");
        const address = cleanBoxAddress(req.body?.address);
        if (!address) return fail(res, 400, "Enter a full address in Canada or the United States.", "address");
        await members().doc(id).set({ address, updatedAt: now().toISOString() }, { merge: true });
        return res.status(200).json({ membership: memberView(id, { ...m, address }) });
      }
      const acc = await account(m.mode);
      if (!acc.subscriptions || !m.subscription) return fail(res, 409, "That membership can't be changed right now. Please contact the shop.", "not_available");
      if (["membershipSkip", "membershipUnskip", "membershipPause", "membershipUnpause"].includes(action)
        && !(await hitLimit(db, "membershipChange", req, { max: CHANGES_PER_HOUR, windowMs: HOUR }, { key: `member:${who.email}` }))) {
        return fail(res, 429, "You've made several changes in a short while. Please wait an hour and try again.", "too_many");
      }
      if (action === "membershipSkip" || action === "membershipUnskip") {
        // Skip next box (M3c): no box that month, and on a monthly plan the next payment is held (voided, never taken
        // later) until a day after the paid period ends. Only before that month's cut-off.
        if (!m.box) return fail(res, 409, "That membership doesn't send boxes.", "state");
        if (!mayPause(m.state)) return fail(res, 409, "Only a paid-up membership can skip a box.", "state");
        const planSnap = await plans().doc(String(m.planId || "")).get();
        const box = planSnap.exists ? planSnap.data().box : null;
        if (!box) return fail(res, 409, "That membership doesn't send boxes.", "state");
        const month = nextBoxMonth(nowMs, box.cutoffDay, zone());
        const monthly = (m.plan?.interval || planSnap.data().interval) === "month";
        if (action === "membershipSkip") {
          if (m.skipMonth === month) return fail(res, 409, "You've already skipped that box.", "state");
          if (monthly && m.periodEnd) await apply(id, await acc.subscriptions.pause(m.subscription, new Date(Date.parse(m.periodEnd) + DAY).toISOString()));
          await members().doc(id).set({ skipMonth: month, updatedAt: now().toISOString() }, { merge: true });
        } else {
          if (!m.skipMonth || m.skipMonth < boxMonth(nowMs, zone()) || m.lastBoxMonth === m.skipMonth) return fail(res, 409, "There's no skipped box to bring back.", "state");
          if (monthly) await apply(id, await acc.subscriptions.unpause(m.subscription));
          await members().doc(id).set({ skipMonth: null, updatedAt: now().toISOString() }, { merge: true });
        }
        const fresh = (await members().doc(id).get()).data();
        return res.status(200).json({ membership: memberView(id, fresh) });
      }
      if (action === "membershipPause") {
        // Pause (M3c): payments held with no end date, perks and boxes stop until the member resumes.
        if (!mayPause(m.state)) return fail(res, 409, m.state === "paused" ? "Your membership is already paused." : "Only a paid-up membership can be paused.", "state");
        const saved = await apply(id, await acc.subscriptions.pause(m.subscription));
        return res.status(200).json({ membership: memberView(id, saved || m) });
      }
      if (action === "membershipUnpause") {
        if (m.state !== "paused") return fail(res, 409, "Your membership isn't paused.", "state");
        const saved = await apply(id, await acc.subscriptions.unpause(m.subscription));
        await members().doc(id).set({ skipMonth: null }, { merge: true });
        return res.status(200).json({ membership: memberView(id, { ...(saved || m), skipMonth: null }) });
      }
      if (action === "membershipCancel") {
        if (!["trial", "active", "pastDue"].includes(m.state)) return fail(res, 409, m.state === "ending" ? "Your membership is already set to end." : "That membership has ended.", "state");
        const saved = await apply(id, await acc.subscriptions.cancelAtEnd(m.subscription));
        return res.status(200).json({ membership: memberView(id, saved || m) });
      }
      if (action === "membershipResume") {
        if (m.state !== "ending") return fail(res, 409, "That membership isn't set to end.", "state");
        const saved = await apply(id, await acc.subscriptions.resume(m.subscription));
        return res.status(200).json({ membership: memberView(id, saved || m) });
      }
      if (action === "membershipCard") {
        if (m.state === "ended" || !m.stripeCustomer) return fail(res, 409, "That membership has ended.", "state");
        // Square can't take a new card here (M4): the member asks the shop.
        if (acc.subscriptions?.cardChange === false) return fail(res, 409, "A new card can't be added here. Please contact the shop.", "not_available");
        if (!(await hitLimit(db, "membershipPage", req, { max: PAGES_PER_HOUR, windowMs: HOUR }, { key: `member:${who.email}` }))) {
          return fail(res, 429, "You've tried several times in a short while. Please wait an hour and try again.", "too_many");
        }
        const n = (m.cardSessions || []).length + 1;
        const session = await acc.checkout.open({
          mode: "setup", currency: currency().toLowerCase(), customer: m.stripeCustomer, metadata: { membership: id },
          expires_at: Math.floor(nowMs / 1000) + PAGE_MINUTES * 60,
          success_url: accountUrl(`?card=${encodeURIComponent(id)}`), cancel_url: accountUrl(),
          setup_intent_data: { description: "New card for your membership", metadata: { membership: id } },
        }, `membership-card-${id}-${n}`);
        const cardSessions = [...(m.cardSessions || []), { id: session.id, at: new Date(nowMs).toISOString(), done: false }].slice(-10);
        await members().doc(id).set({ cardSessions, updatedAt: new Date(nowMs).toISOString() }, { merge: true });
        return res.status(200).json({ url: session.url });
      }
      return fail(res, 400, "Unknown request.");
    } catch (err) {
      console.error("memberships: a member's action failed:", err?.message || err);
      return fail(res, 500, "Something went wrong on our side. Please try again in a moment.");
    }
  }

  // ── The owner (createStripeCheckoutSession action "membershipsAdmin") ──────────────────────────────────────────

  async function handleAdmin(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    const op = req.body?.op;
    try {
      if (op === "hint") return res.status(200).json({ ok: true, membershipsLive: (await tellWebsite()) === true });
      // The books read past sales whether the way is on or off: money that came in stays in the reports and tax returns.
      if (op !== "payments" && !(await featureOn())) return fail(res, 403, "Memberships aren't turned on for this shop.", "off");
      const at = now().toISOString();
      if (op === "list") {
        const [allPlans, rows] = await Promise.all([listPlans({ hidden: true }), members().limit(MAX_LISTED).get()]);
        const list = rows.docs.filter((d) => !d.data().neverStarted).map((d) => adminMember(d.id, d.data()))
          .sort((a, b) => (a.state === "ended") - (b.state === "ended") || String(b.startedAt || b.createdAt).localeCompare(String(a.startedAt || a.createdAt)));
        const counted = list.filter((x) => !x.test && LIVE.includes(x.state));
        const monthly = counted.reduce((s, x) => s + (x.plan && !x.gift ? (x.plan.interval === "year" ? Math.round(x.plan.priceMinor / 12) : x.plan.priceMinor) : 0), 0);
        const perPlan = Object.fromEntries(allPlans.map((p) => [p.id, counted.filter((x) => x.planId === p.id).length]));
        const acc = await account(await currentMode());
        return res.status(200).json({
          currency: currency(), ready: !!acc.subscriptions, square: acc.subscriptions?.cardChange === false, plans: allPlans.map((p) => ({ ...publicPlan(p.id, p.data, currency()), hidden: p.data.hidden === true, members: perPlan[p.id] || 0 })),
          members: list, totals: { members: counted.length, monthlyMinor: monthly, pastDue: counted.filter((x) => x.state === "pastDue").length },
          boxWarnings: await boxWarnings().catch(() => []),
        });
      }
      if (op === "posts") {
        return res.status(200).json({ posts: (await listPosts()).map((x) => postView(x.id, x.data)) });
      }
      if (op === "savePost") {
        const clean = cleanPost(req.body?.post);
        if ("problem" in clean) return fail(res, 400, clean.problem, clean.field);
        const { title, body, planIds, email } = clean.post;
        const id = String(req.body?.id || "");
        if (id) {
          const snap = ID.test(id) ? await posts().doc(id).get() : null;
          if (!snap?.exists) return fail(res, 404, "That post was deleted. Reload to see your posts.", "not_found");
          await posts().doc(id).set({ title, body, planIds, updatedAt: at }, { merge: true });
          return res.status(200).json({ ok: true, post: postView(id, { ...snap.data(), title, body, planIds, updatedAt: at }) });
        }
        if ((await posts().limit(MAX_POSTS).get()).size >= MAX_POSTS) return fail(res, 409, `You can keep up to ${MAX_POSTS} posts. Delete an old one first.`, "too_many");
        const newId = randomId();
        const record = { title, body, planIds, publishedAt: at, updatedAt: at, by: adminUser.email || "admin" };
        await posts().doc(newId).set(record);
        let emailedTo = 0;
        if (email) {
          emailedTo = await emailPost(newId, record, await currentMode());
          await posts().doc(newId).set({ emailedTo, emailedAt: now().toISOString() }, { merge: true });
        }
        return res.status(200).json({ ok: true, post: postView(newId, { ...record, ...(email ? { emailedTo, emailedAt: now().toISOString() } : {}) }) });
      }
      if (op === "deletePost") {
        const id = String(req.body?.id || "");
        if (!ID.test(id)) return fail(res, 404, "That post was already deleted.", "not_found");
        await posts().doc(id).delete();
        return res.status(200).json({ ok: true });
      }
      if (op === "payments") {
        // Every membership payment, for Bookkeeping and the Tax centre (no names or emails: the books never need them).
        const rows = await members().limit(MAX_LISTED).get();
        const payments = [];
        for (const d of rows.docs) {
          const m = d.data();
          for (const p of Array.isArray(m.payments) ? m.payments : []) {
            payments.push({ ...taxInPayment(m, p), id: p.id, membershipId: d.id, plan: m.plan?.name || "", amountMinor: p.amountMinor, currency: p.currency || currency(), paidAt: p.paidAt, test: m.mode === "test" });
          }
        }
        return res.status(200).json({ currency: currency(), payments });
      }
      if (op === "savePlan") {
        const clean = cleanPlan(req.body?.plan);
        if ("problem" in clean) return fail(res, 400, clean.problem, clean.field);
        const asked = String(req.body?.id || "");
        if (asked) {
          if (!ID.test(asked)) return fail(res, 404, "Unknown plan.");
          const snap = await plans().doc(asked).get();
          if (!snap.exists) return fail(res, 404, "Unknown plan.");
          // A plan's price and how often it is paid are fixed once made: members joined at that price. The owner makes a
          // new plan (and hides the old one) to change them.
          const before = snap.data();
          if (before.priceMinor !== clean.plan.priceMinor || before.interval !== clean.plan.interval) {
            return fail(res, 409, "A plan's price and how often it is paid can't change after it is made, because members joined at that price. Make a new plan and hide this one.", "price");
          }
          // `box: null` takes a box off (a merge would keep the old one).
          await plans().doc(asked).set({ ...clean.plan, box: clean.plan.box || null, updatedAt: at }, { merge: true });
          // A box added to a plan people already joined: their memberships send boxes too, and each member is asked for
          // an address in their account (M3a).
          if (clean.plan.box && !before.box) {
            const joined = await members().where("planId", "==", asked).limit(MAX_LISTED).get();
            await Promise.all(joined.docs.filter((d) => d.data().state !== "ended" && !d.data().box).map((d) => members().doc(d.id).set({ box: true, updatedAt: at }, { merge: true })));
          }
          await tellWebsite();
          return res.status(200).json({ ok: true, id: asked });
        }
        if ((await plans().limit(MAX_PLANS + 1).get()).size >= MAX_PLANS) return fail(res, 409, `A shop can have up to ${MAX_PLANS} plans. Hide one you no longer need instead.`, "too_many");
        const id = randomId();
        await plans().doc(id).set({ ...clean.plan, createdAt: at, updatedAt: at });
        await tellWebsite();
        return res.status(200).json({ ok: true, id });
      }
      if (op === "endNow") {
        const id = String(req.body?.id || "");
        const snap = ID.test(id) ? await members().doc(id).get() : null;
        if (!snap?.exists) return fail(res, 404, "Unknown membership.");
        const m = snap.data();
        if (m.state === "ended") return fail(res, 409, "That membership has already ended.");
        if (m.gift) {
          // Nothing repeats: a gift ends here and now.
          const ended = { ...m, state: "ended", endedAt: at, checkAfter: null, updatedAt: at, endedBy: adminUser.email || "admin" };
          await members().doc(id).set({ state: "ended", endedAt: at, checkAfter: null, updatedAt: at, endedBy: adminUser.email || "admin" }, { merge: true });
          return res.status(200).json({ ok: true, member: adminMember(id, ended) });
        }
        const acc = await account(m.mode);
        if (!acc.subscriptions || !m.subscription) return fail(res, 409, "That membership can't be changed right now.");
        const saved = await apply(id, await acc.subscriptions.endNow(m.subscription));
        await members().doc(id).set({ endedBy: adminUser.email || "admin" }, { merge: true });
        return res.status(200).json({ ok: true, member: adminMember(id, saved || m) });
      }
      if (op === "writeMember") {
        // The owner's own words to one member (a payment that failed, a box question): ownerMessage.js.
        const message = await readMessage(db, req.body);
        if (message.problem) return fail(res, 400, message.problem);
        const id = String(req.body?.id || "");
        const snap = ID.test(id) ? await members().doc(id).get() : null;
        if (!snap?.exists || snap.data().state === "pending") return fail(res, 404, "Unknown membership.");
        const m = snap.data();
        const about = m.plan?.name || m.gift?.plan || shopName() || "your membership";
        const by = adminUser.email || "admin";
        if (req.body?.test === true) {
          await messages.test(by, message, about);
          return res.status(200).json({ ok: true });
        }
        return res.status(200).json({ ok: true, ...(await messages.write([{ ref: members().doc(id), id, to: m.customer?.email, name: m.customer?.name, about, locale: m.locale, data: m }], message, { by })) });
      }
      if (op === "refresh") {
        const id = String(req.body?.id || "");
        const snap = ID.test(id) ? await members().doc(id).get() : null;
        if (!snap?.exists) return fail(res, 404, "Unknown membership.");
        return res.status(200).json({ ok: true, member: adminMember(id, await refresh(id, snap.data())) });
      }
      return fail(res, 400, "Unknown request.");
    } catch (err) {
      console.error("memberships: an owner's action failed:", err?.message || err);
      return fail(res, 500, "That didn't save just now. Please try again.");
    }
  }

  // ── Member prices (M2a) ────────────────────────────────────────────────────────────────────────────────────────

  /**
   * The member price one membership gives right now, or null: Memberships is on, the membership has its perks (trial,
   * active, ending or a payment being retried), it lives in the same mode as the checkout (a test membership never lowers
   * a real order's prices) and its plan still exists (its percent may be 0: Free for members still counts). Read again on every pricing, so a membership that ends
   * after checkout claimed it stops counting at once.
   */
  async function priceFor(membershipId, testMode) {
    if (typeof membershipId !== "string" || !ID.test(membershipId)) return null;
    const snap = await members().doc(membershipId).get();
    const m = snap.exists ? snap.data() : null;
    if (!m || !hasPerks(m.state) || (m.mode === "test") !== (testMode === true) || !m.planId) return null;
    const plan = await plans().doc(String(m.planId)).get();
    const percent = plan.exists ? percentOf(plan.data()) : 0;
    // A plan with no percent still counts: its members get products marked Free for members (M2b).
    if (!plan.exists || !(await featureOn())) return null;
    return { membershipId, percent, plan: String(plan.data().name || "") };
  }
  /** Whether this customer has a membership with perks in this mode (members-only pages, M2b). */
  async function hasMembership(email, testMode) {
    return (await mine(email)).some((r) => hasPerks(r.data.state) && (r.data.mode === "test") === (testMode === true));
  }
  /** The signed-in customer's membership that gives the best member price in this mode, or null. */
  async function bestFor(email, testMode) {
    let best = null;
    for (const r of await mine(email)) {
      const price = await priceFor(r.id, testMode);
      if (price && (!best || price.percent > best.percent)) best = price;
    }
    return best;
  }

  return { handlePublic, handleAdmin, sweep, sweepBoxes, boxWarnings, onEvent, featureOn, tellWebsite, priceFor, bestFor, hasMembership };
}

module.exports = { membershipActions, PUBLIC_MEMBERSHIP_ACTIONS, nextCheck, mergePayments, PAGE_MINUTES };
