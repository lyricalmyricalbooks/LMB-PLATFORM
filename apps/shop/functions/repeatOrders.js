// Repeat deliveries (24 December 2026): a shopper has a product sent every so often, and skips, moves, pauses or stops it
// from their account. src/shared/repeatDeliveries.ts holds the rules (what a product offers, prices, days).
//
// How it works. The first delivery is an ordinary order through the ordinary checkout: `priceOrder` checks the asked
// rhythm against the product and takes the saving off, and the card payment saves the card for later. When the webhook
// has marked that order paid, `begin` writes one record per rhythm in it. On each delivery day `sweep` makes the next
// ordinary order (id REP-<record>-<day>), holds its stock and charges the saved card. The same webhook marks that order
// paid, so stock, emails, refunds and the books work as for any order: nothing here ever marks an order paid.
//
// Never charged twice: an order's id comes from its day, and a payment's key from the order and the try. A try only
// counts when the bank clearly said no; when we can't tell, the next run repeats the same key and gets the same answer.
// Never charged for something that isn't there: no stock means no charge, a word to the owner, and another look tomorrow.
// Never charged more than agreed: line prices, shipping and the exchange rate are the first order's (tax follows the law).
//
// The card is charged as an ordinary payment, not through the provider's subscription service, so the shop pays only its
// usual card fee.
//
// Records, server-only: repeats/{firstOrderId-every}
//   state "active" | "paused" | "ended"; nextDay (the day of the next delivery), dueDay (when the sweep looks, null when
//   it shouldn't), noticeDay (when the "coming up" email goes), problem { kind: "card" | "stock" | "other", tries, … }.
const { catchUpDay, isRepeatEvery, isDay, monthlyMinor, nextRepeatDay, plusDays, repeatWords, repeatOfferOf, MAX_REPEAT_QUANTITY } = require("./shared/repeatDeliveries");
const { shopCalendarDay, shopTimeZone } = require("./shared/shopTimeZone");
const { orderAnswers } = require("./shared/checkoutQuestions");

const MINUTE = 60000, HOUR = 60 * MINUTE;
const PUBLIC_REPEAT_ACTIONS = Object.freeze(["repeatsMine", "repeatSkip", "repeatSooner", "repeatChange", "repeatPause", "repeatResume", "repeatStop", "repeatCard"]);
/** Days to wait after each refusal by the bank; after the last one the deliveries pause until a new card. */
const CARD_RETRY_DAYS = [2, 3, 4];
const NOTICE_DAYS = 3;
const EMAIL_NAMES = { started: "repeat-started", notice: "repeat-notice", stopped: "repeat-stopped" };
/** Deliveries go out from this hour on the shop's clock, so nobody's card is charged in the middle of the night. */
const CHARGE_HOUR = 7;
const PER_RUN = 25;
const LEASE = 10 * MINUTE;
const ID = /^[A-Za-z0-9_-]{3,90}$/;
const SESSION_ID = /^cs_[A-Za-z0-9_]+$/;
const text = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const french = (locale) => /^fr/i.test(String(locale || ""));
const lineTotal = (r) => (r.lines || []).reduce((sum, l) => sum + Math.round(l.price * 100) * l.quantity, 0);
/** One delivery before tax, in minor units of the shop's own currency. */
const beforeTaxMinor = (r) => lineTotal(r) + Math.round((r.shipping || 0) * 100);

const WORDS = {
  en: {
    startedSubject: () => "Your repeat delivery is set up",
    started: (what, every, date) => `${what}: ${every.toLowerCase()}. Your next one goes out on ${date}.`,
    startedHow: "You can skip one, change how often, pause or stop any time from your account.",
    noticeSubject: (date) => `Your next delivery goes out on ${date}`,
    notice: (what, date) => `${what} goes out on ${date}. We'll charge your saved card that day.`,
    noticeHow: "Don't need it this time? Skip it or change the day from your account before then.",
    cardSubject: () => "Your card didn't go through",
    card: (what, date) => `We tried to charge your card for ${what} and the bank said no. We'll try again on ${date}.`,
    cardLastSubject: () => "Your deliveries are paused",
    cardLast: (what) => `We couldn't charge your card for ${what}, so we've paused your deliveries. Add a new card to start them again.`,
    stoppedSubject: () => "Your repeat delivery has stopped",
    stopped: (what) => `${what} won't be sent again and your card won't be charged. You can start it again from the product page any time.`,
    button: "See your deliveries", cardButton: "Add a new card",
  },
  fr: {
    startedSubject: () => "Vos livraisons régulières sont en place",
    started: (what, every, date) => `${what} : ${every.toLowerCase()}. La prochaine part le ${date}.`,
    startedHow: "Vous pouvez en sauter une, changer la fréquence, faire une pause ou arrêter en tout temps depuis votre compte.",
    noticeSubject: (date) => `Votre prochaine livraison part le ${date}`,
    notice: (what, date) => `${what} part le ${date}. Votre carte enregistrée sera débitée ce jour-là.`,
    noticeHow: "Pas besoin cette fois? Sautez-la ou changez la date depuis votre compte d'ici là.",
    cardSubject: () => "Votre carte a été refusée",
    card: (what, date) => `Nous avons essayé de débiter votre carte pour ${what} et la banque a refusé. Nous réessaierons le ${date}.`,
    cardLastSubject: () => "Vos livraisons sont en pause",
    cardLast: (what) => `Nous n'avons pas pu débiter votre carte pour ${what}, alors vos livraisons sont en pause. Ajoutez une nouvelle carte pour les reprendre.`,
    stoppedSubject: () => "Votre livraison régulière est arrêtée",
    stopped: (what) => `${what} ne sera plus envoyé et votre carte ne sera plus débitée. Vous pouvez recommencer en tout temps depuis la page du produit.`,
    button: "Voir vos livraisons", cardButton: "Ajouter une nouvelle carte",
  },
};
const dayWords = (day, locale) => new Intl.DateTimeFormat(french(locale) ? "fr-CA" : "en-CA", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${day}T12:00:00Z`));
const whatWords = (r) => {
  const names = (r.lines || []).map((l) => `${l.quantity > 1 ? `${l.quantity} × ` : ""}${l.title}${l.variantName ? ` (${l.variantName})` : ""}`);
  const and = french(r.locale) ? " et " : " and ";
  return names.length > 1 ? `${names.slice(0, -1).join(", ")}${and}${names[names.length - 1]}` : names[0] || "";
};

/** Checkout's asked rhythm on one line, checked against the product. Returns null, `{ every, percentOff }` or a problem. */
function repeatLine(asked, product, digital) {
  if (!asked) return null;
  const every = typeof asked === "object" ? asked.every : asked;
  if (!isRepeatEvery(every)) return { problem: "Choose how often you'd like it, then try again." };
  const offer = repeatOfferOf(product, digital);
  if (!offer || !offer.every.includes(every)) return { problem: `"${product?.title || "This product"}" can't be sent on repeat that way any more. Please take it out of your bag and add it again.` };
  return { every, percentOff: offer.percentOff };
}

/** A shopper's address for the next deliveries, or null. The country can't change: shipping was agreed for that one. */
function cleanAddress(raw, before) {
  const a = raw && typeof raw === "object" ? raw : {};
  const out = { ...before, street: text(a.street, 120), unit: text(a.unit, 60), city: text(a.city, 80), state: text(a.state, 60), zip: text(a.zip, 16).toUpperCase() };
  return out.street && out.city && out.zip ? out : null;
}

function repeatActions({
  db, requireAdmin, identify, payments, hitLimit, siteLink, shopName = () => "", currency, sendEmail = async () => {}, emailBrand = async () => ({}),
  escapeHtml, risoLayout, risoButton, priceOrder, reserveCheckout, releaseStock, newKey, languageOf = (order) => (french(order.locale) ? "fr" : "en"), now = () => new Date(), zone = shopTimeZone,
}) {
  const repeats = () => db.collection("repeats");
  const orders = () => db.collection("orders");
  const iso = () => now().toISOString();
  const today = () => shopCalendarDay(now(), zone());
  const fail = (res, status, error, code) => res.status(status).json({ error, ...(code ? { code } : {}) });

  /** What one delivery comes to before tax, in the currency the card is charged. */
  const chargeBeforeTax = (r) => Math.round(beforeTaxMinor(r) * (r.exchangeRate || 1));
  const view = (id, r) => ({
    id, state: r.state, every: r.every, nextDay: r.state === "active" ? r.nextDay : "", lastDay: r.lastSentDay || "", lines: (r.lines || []).map(({ id: product, variantId, title, variantName, photoUrl, quantity, price, listPrice }) => ({ id: product, variantId: variantId || null, title, variantName: variantName || "", photoUrl: photoUrl || "", quantity, price, listPrice: listPrice ?? price })),
    shipping: r.shipping || 0, beforeTaxMinor: chargeBeforeTax(r), currency: r.currency, card: r.card ? { brand: r.card.brand || "", last4: r.card.last4 || "" } : null,
    address: r.customer?.address || null, pickup: r.fulfillment?.method === "pickup", count: r.count || 0, startedAt: r.createdAt || "", problem: r.problem ? { kind: r.problem.kind } : null, sending: r.busyUntil > iso(), test: r.mode === "test",
    upcoming: r.state === "active" ? [0, 1, 2].reduce((days) => [...days, days.length ? nextRepeatDay(days[days.length - 1], r.every, r.anchor) : r.nextDay], []) : [],
  });
  const adminView = (id, r) => ({
    ...view(id, r), name: r.customer?.name || "", email: r.customer?.email || "", firstOrderId: r.firstOrderId || "", lastOrderId: r.lastOrderId || "", lastSentDay: r.lastSentDay || "", dueDay: r.dueDay || "",
    problem: r.problem || null, endedAt: r.endedAt || "", pausedAt: r.pausedAt || "", monthlyMinor: r.state === "active" ? monthlyMinor(beforeTaxMinor(r), r.every) : 0,
  });

  async function tell(kind, r, extra = {}) {
    try {
      const say = french(r.locale) ? WORDS.fr : WORDS.en;
      const brand = await emailBrand();
      const shop = text(brand.shopName || shopName(), 120);
      const what = whatWords(r);
      const date = dayWords(extra.day || r.nextDay || today(), r.locale);
      const lines = {
        started: [say.startedSubject(), [say.started(what, repeatWords(r.every, french(r.locale)), date), say.startedHow]],
        notice: [say.noticeSubject(date), [say.notice(what, date), say.noticeHow]],
        card: [say.cardSubject(), [say.card(what, date)]],
        cardLast: [say.cardLastSubject(), [say.cardLast(what)]],
        stopped: [say.stoppedSubject(), [say.stopped(what)]],
      }[kind];
      const card = kind === "card" || kind === "cardLast";
      const html = risoLayout(`<h2 style="margin:0 0 12px;">${escapeHtml(lines[0])}</h2>${lines[1].map((t) => `<p style="margin:0 0 12px;">${escapeHtml(t)}</p>`).join("")}<div style="margin:16px 0 0;">${risoButton(escapeHtml(siteLink("/account/deliveries")), card ? say.cardButton : say.button, brand.accent, brand.theme)}</div>`, { ...brand, shopName: shop });
      await sendEmail({ to: r.customer.email, subject: r.mode === "test" ? `[TEST] ${lines[0]}` : lines[0], html, queue: card ? "repeat-card" : EMAIL_NAMES[kind] });
    } catch (err) {
      console.warn(`repeats: the ${kind} email wasn't sent:`, err?.message || err);
    }
  }

  /** The fields that move a delivery to `day`. The notice goes a few days before, when there is time for one. */
  const onDay = (day) => ({ nextDay: day, dueDay: day, noticeDay: plusDays(day, -NOTICE_DAYS) > today() ? plusDays(day, -NOTICE_DAYS) : null });

  /**
   * Shipping for the next deliveries: what the first order paid, or less when these lines alone ship for less than the
   * whole bag did (a heavy one-off in it). Never more than the shopper saw.
   */
  async function ownShipping(order, own, repeating) {
    const paid = Number(order.shipping) || 0;
    if (!paid || (own.length === repeating && repeating === order.items.length)) return paid;
    try {
      const alone = await priceOrder({ ...order, items: own, appliedDiscount: null, giftCards: [], tipMinor: null, memberId: null }, { repeatOk: true });
      return Math.min(paid, alone.shipping);
    } catch {
      return paid;
    }
  }

  // ── Starting ───────────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * Called once the webhook has marked an order paid (and safe to call again): one record for each rhythm in the order,
   * so things sent together stay together. Throws when the card can't be read, so the webhook's event is sent again.
   */
  async function begin(orderId) {
    const snap = await orders().doc(orderId).get();
    const order = snap.exists ? snap.data() : null;
    if (!order || order.paymentStatus !== "paid" || order.repeatId) return [];
    const lines = (order.items || []).filter((i) => isRepeatEvery(i?.repeat?.every));
    if (!lines.length) return [];
    const mode = order.stripeMode === "test" ? "test" : "live";
    let saved = null;
    const made = [];
    for (const every of [...new Set(lines.map((l) => l.repeat.every))]) {
      const id = `${orderId}-${every}`;
      const ref = repeats().doc(id);
      if ((await ref.get()).exists) continue;
      saved ??= await (await payments.standaloneCheckout(mode)).cardOfPayment(order.stripePaymentIntentId);
      if (!saved) {
        // Nothing to charge next time, and asking again won't change that: the owner reads it on the order.
        const at = iso();
        await orders().doc(orderId).set({ activity: [...(order.activity || []), { type: "event", message: "The card wasn't kept, so the repeat deliveries in this order didn't start. Only this delivery was paid.", createdAt: at }], updatedAt: at }, { merge: true });
        return made;
      }
      const start = shopCalendarDay(new Date(order.paidAt || iso()), zone());
      const anchor = Number(start.slice(8, 10));
      const own = lines.filter((l) => l.repeat.every === every);
      // The pick-up hour was for the first one only.
      const { pickupAt: _at, ...fulfillment } = order.fulfillment || {};
      const record = {
        state: "active", every, anchor, mode, firstOrderId: orderId, lastOrderId: orderId, lastSentDay: start, count: 1,
        customer: { ...order.customer, email: String(order.customer?.email || "").trim().toLowerCase() },
        lines: own.map((l) => ({ id: l.id, variantId: l.variantId || null, title: l.title || "", variantName: l.variantName || "", photoUrl: l.photoUrl || "", quantity: Math.min(MAX_REPEAT_QUANTITY, l.quantity), price: l.price, listPrice: l.repeat.listPrice ?? l.price, ...(l.addOns?.length ? { addOns: l.addOns } : {}) })),
        shipping: await ownShipping(order, own, lines.length), shippingMethod: order.shippingMethod || null, ...(order.fulfillment ? { fulfillment } : {}),
        currency: String(order.expectedCurrency || order.checkoutCurrency || currency()).toUpperCase(), exchangeRate: Number(order.exchangeRate) || 1,
        // A name to engrave or a way to wrap it goes for every delivery; the day they asked for was the first one's.
        ...(orderAnswers(order).some((a) => a.kind !== "date") ? { answers: orderAnswers(order).filter((a) => a.kind !== "date") } : {}),
        card: saved, cardSessions: [], locale: languageOf(order), problem: null, createdAt: iso(), updatedAt: iso(),
        ...onDay(nextRepeatDay(start, every, anchor)),
      };
      const fresh = await db.runTransaction(async (tx) => {
        if ((await tx.get(ref)).exists) return false;
        tx.set(ref, record);
        return true;
      });
      if (fresh) { made.push(id); await tell("started", record); }
    }
    return made;
  }

  // ── Each delivery ──────────────────────────────────────────────────────────────────────────────────────────────

  /** Makes the day's order (unpaid) if it isn't there yet. Throws the pricing error when it can't be sold. */
  async function makeOrder(id, r, day) {
    const orderId = `REP-${id}-${day}${r.redo ? `-${r.redo}` : ""}`;
    const ref = orders().doc(orderId);
    const existing = await ref.get();
    if (existing.exists) return { orderId, ref, order: existing.data() };
    const items = r.lines.map((l) => ({ id: l.id, ...(l.variantId ? { variantId: l.variantId } : {}), quantity: l.quantity }));
    const base = { customer: r.customer, items, trackingKey: newKey(), locale: r.locale };
    const deal = { status: "open", expiresAt: new Date(now().getTime() + 7 * 24 * HOUR).toISOString(), lines: r.lines.map((l) => ({ id: l.id, variantId: l.variantId || null, quantity: l.quantity, price: l.price })), shipping: r.shipping, ...(r.fulfillment ? { fulfillment: r.fulfillment } : {}) };
    const priced = await priceOrder(base, { orderId, paymentLink: deal });
    const extras = new Map(r.lines.filter((l) => l.addOns).map((l) => [`${l.id}/${l.variantId || ""}`, l.addOns]));
    const at = iso();
    const order = {
      ...base, ...(r.answers?.length ? { answers: r.answers } : {}), orderId, status: "pending_payment", paymentStatus: "unpaid", paymentMethod: "Stripe", source: "repeat_delivery", referralSource: "repeat delivery",
      items: priced.items.map(({ shippingProfileId, ...item }) => { const addOns = extras.get(`${item.id}/${item.variantId || ""}`); return addOns ? { ...item, addOns } : item; }),
      subtotal: priced.subtotal, discount: 0, appliedDiscount: null, shipping: priced.shipping, ...(r.shippingMethod ? { shippingMethod: r.shippingMethod } : {}),
      fulfillment: priced.fulfillment || null, tax: priced.tax, taxLines: priced.taxLines, taxWhy: priced.taxWhy || [], tip: 0, giftCardAmount: 0, giftCardRedemptions: [], total: priced.total,
      checkoutCurrency: r.currency, exchangeRate: r.exchangeRate, stripeMode: r.mode, repeatId: id, repeatDelivery: { id, day, every: r.every, number: (r.count || 1) + 1 },
      createdAt: at, updatedAt: at, activity: [{ type: "event", message: `Repeat delivery number ${(r.count || 1) + 1}, ${repeatWords(r.every).toLowerCase()}.`, createdAt: at }],
    };
    await db.runTransaction(async (tx) => { if (!(await tx.get(ref)).exists) tx.set(ref, order); });
    return { orderId, ref, order: (await ref.get()).data() };
  }

  /** The delivery went out: on to the next one. */
  async function moveOn(id, r, day, orderId) {
    const next = nextRepeatDay(day, r.every, r.anchor);
    const fields = { ...onDay(next > today() ? next : catchUpDay(next, r.every, r.anchor, plusDays(today(), 1))), count: (r.count || 1) + 1, lastOrderId: orderId, lastSentDay: day, problem: null, busyUntil: "", updatedAt: iso() };
    await repeats().doc(id).set(fields, { merge: true });
    return "sent";
  }
  async function hold(id, r, kind, message, orderId = "") {
    // Tomorrow again: nothing was charged. The owner sees it in Repeat deliveries.
    await repeats().doc(id).set({ problem: { kind, message: text(message, 300), at: r.problem?.kind === kind ? r.problem.at : iso(), tries: r.problem?.tries || 0, ...(orderId ? { orderId } : {}) }, dueDay: plusDays(today(), 1), busyUntil: "", updatedAt: iso() }, { merge: true });
    return "held";
  }

  /** The bank clearly said no: nothing was charged, and a new card may help. */
  const saidNo = (err) => ["card_error", "StripeCardError"].includes(err?.type) || err?.statusCode === 402 || (err?.statusCode === 400 && /payment_method|customer/.test(String(err?.param || "")));
  /** The card company turned the request away before any charge (payments not connected, a wrong setting). */
  const neverSent = (err) => ["not_connected", "test_only", "not_checked", "no_account"].includes(err?.code) || (err?.statusCode >= 400 && err.statusCode < 500 && ![409, 429].includes(err.statusCode));

  /** The unpaid order a refused or waiting delivery left behind is closed when the shopper goes another way. Returns the
   *  fields to save: `redo` gives the next order for the same day its own id. */
  async function closeUnpaid(r) {
    const orderId = r.problem?.orderId;
    if (!orderId) return {};
    const ref = orders().doc(orderId);
    const order = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const o = snap.exists ? snap.data() : null;
      if (!o || o.paymentStatus !== "unpaid" || o.status === "cancelled") return null;
      tx.set(ref, { status: "cancelled", updatedAt: iso(), activity: [...(o.activity || []), { type: "event", message: "Closed unpaid: the customer changed this repeat delivery.", createdAt: iso() }] }, { merge: true });
      return o;
    });
    if (order) await releaseStock(db, orderId, order.items);
    return { redo: (r.redo || 0) + 1 };
  }

  /** Sends one delivery that is due. `force` is the shopper or the owner asking for it now. */
  async function deliver(id, { force = false } = {}) {
    const ref = repeats().doc(id);
    const r = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? snap.data() : null;
      if (!data || data.state !== "active" || (!force && !(data.dueDay && data.dueDay <= today())) || String(data.busyUntil || "") > iso()) return null;
      // Another run, or a second tap, leaves this one alone until it is done.
      const busyUntil = new Date(now().getTime() + LEASE).toISOString();
      tx.set(ref, { busyUntil }, { merge: true });
      return { ...data, busyUntil };
    });
    if (!r) return "busy";
    const day = r.nextDay;
    let made;
    try {
      made = await makeOrder(id, r, day);
    } catch (err) {
      return hold(id, r, /stock|sold out/i.test(String(err?.message)) ? "stock" : "other", err?.message || "This delivery couldn't be made.");
    }
    const { orderId, order } = made;
    if (order.paymentStatus === "paid") return moveOn(id, r, day, orderId);
    // The owner cancelled this one order: the rhythm goes on without it.
    if (order.status === "cancelled" || ["refunded", "refund_pending"].includes(order.paymentStatus)) {
      await ref.set({ ...onDay(catchUpDay(nextRepeatDay(day, r.every, r.anchor), r.every, r.anchor, plusDays(today(), 1))), problem: null, busyUntil: "", updatedAt: iso() }, { merge: true });
      return "skipped";
    }
    try {
      await reserveCheckout(orderId, order.items, order, [], r.mode === "test");
    } catch (err) {
      return hold(id, r, "stock", err?.message || "Not enough in stock.", orderId);
    }
    const amountMinor = Math.round(Number(order.total) * (order.exchangeRate || 1) * 100);
    const tries = r.problem?.tries || 0;
    const cardTry = `${tries}-${String(r.card?.paymentMethod || "").slice(-8)}`;
    try {
      // Saved before the charge: the webhook can answer first, and it only accepts exactly this amount.
      await made.ref.set({ expectedAmountMinor: amountMinor, expectedCurrency: r.currency.toLowerCase(), chargedGiftCards: [], updatedAt: iso() }, { merge: true });
      const checkout = await payments.standaloneCheckout(r.mode);
      const intent = await checkout.chargeSaved({
        customer: r.card.customer, paymentMethod: r.card.paymentMethod, amountMinor, currency: r.currency.toLowerCase(), description: `Order ${orderId}`,
        metadata: { order_id: orderId, checkout: "repeat" },
      }, `repeat-${orderId}-${cardTry}`);
      if (["requires_action", "requires_payment_method", "canceled"].includes(intent?.status)) throw Object.assign(new Error("The bank wants the customer to approve this payment."), { type: "card_error" });
      await made.ref.set({ stripePaymentIntentId: intent.id, updatedAt: iso() }, { merge: true });
      return moveOn(id, r, day, orderId);
    } catch (err) {
      if (!saidNo(err) && neverSent(err)) {
        await releaseStock(db, orderId, order.items);
        return hold(id, r, "other", err?.message || "The payment couldn't be started.", orderId);
      }
      if (!saidNo(err)) {
        // It may have gone through: keep the stock, and ask again with the same key on the next run.
        console.warn(`repeats: ${orderId} wasn't answered, asking again:`, err?.message || err);
        await ref.set({ problem: { kind: "checking", message: text(err?.message, 300), at: iso(), tries, orderId }, busyUntil: "", updatedAt: iso() }, { merge: true });
        return "unsure";
      }
      await releaseStock(db, orderId, order.items);
      const last = tries >= CARD_RETRY_DAYS.length;
      const retry = plusDays(today(), CARD_RETRY_DAYS[tries] || 1);
      const problem = { kind: "card", message: text(err?.message, 300), at: r.problem?.kind === "card" ? r.problem.at : iso(), tries: tries + 1, orderId };
      await ref.set({ problem, busyUntil: "", updatedAt: iso(), ...(last ? { state: "paused", pausedAt: iso(), dueDay: null, noticeDay: null } : { dueDay: retry }) }, { merge: true });
      if (last || tries === 0) await tell(last ? "cardLast" : "card", r, { day: retry });
      return "refused";
    }
  }

  /** New cards from finished card pages. A repeat that stopped for its card starts again with the new one. */
  async function takeNewCard(id, r) {
    const open = (r.cardSessions || []).filter((c) => !c.done && SESSION_ID.test(c.id));
    if (!open.length || r.state === "ended") return r;
    const checkout = await payments.standaloneCheckout(r.mode);
    let card = null;
    const done = new Set();
    for (const c of open) {
      const saved = await checkout.savedCard(c.id).catch(() => null);
      if (saved?.paymentMethod) { card = saved; done.add(c.id); }
      else if (Date.parse(c.at || "") + 48 * HOUR < now().getTime()) done.add(c.id);
    }
    if (!done.size) return r;
    const waiting = r.problem?.kind === "card";
    const cardOpen = open.some((c) => !done.has(c.id));
    const fields = {
      cardOpen,
      cardSessions: r.cardSessions.map((c) => (done.has(c.id) ? { ...c, done: true } : c)).slice(-10), updatedAt: iso(),
      ...(card ? { card, ...(waiting ? { problem: null, state: "active", pausedAt: null, dueDay: today() } : {}) } : {}),
    };
    await repeats().doc(id).set(fields, { merge: true });
    return { ...r, ...fields };
  }

  /** Every fifteen minutes: what is due today, then the emails for what is coming. */
  async function sweep() {
    const day = today();
    // A new card added on a page the shopper then closed.
    const cards = await repeats().where("cardOpen", "==", true).limit(PER_RUN).get();
    for (const doc of cards.docs) await takeNewCard(doc.id, doc.data()).catch((err) => console.warn(`repeats: the new card for ${doc.id} wasn't read:`, err?.message || err));
    const hour = Number(new Intl.DateTimeFormat("en-CA", { timeZone: zone(), hour: "2-digit", hourCycle: "h23" }).format(now()));
    const out = { sent: 0, refused: 0, held: 0, noticed: 0 };
    if (hour < CHARGE_HOUR) return out;
    const due = await repeats().where("dueDay", "<=", day).limit(PER_RUN).get();
    for (const doc of due.docs) {
      const result = await deliver(doc.id).catch((err) => { console.warn(`repeats: ${doc.id} failed:`, err?.message || err); return ""; });
      if (result in out) out[result] += 1;
    }
    const soon = await repeats().where("noticeDay", "<=", day).limit(PER_RUN).get();
    for (const doc of soon.docs) {
      const r = await db.runTransaction(async (tx) => {
        const snap = await tx.get(doc.ref || repeats().doc(doc.id));
        const data = snap.exists ? snap.data() : null;
        if (!data?.noticeDay || data.noticeDay > day) return null;
        tx.set(repeats().doc(doc.id), { noticeDay: null }, { merge: true });
        return data;
      });
      if (r?.state === "active" && r.nextDay > day) { await tell("notice", r); out.noticed += 1; }
    }
    return out;
  }

  // ── Changes, by the shopper or the owner ───────────────────────────────────────────────────────────────────────

  /** Applies one change. Returns `{ r }` or `{ status, error, code }`. */
  async function change(id, r, action, body = {}) {
    const ref = repeats().doc(id);
    const save = async (fields) => { await ref.set({ ...fields, updatedAt: iso() }, { merge: true }); return { r: { ...r, ...fields } }; };
    const no = (error, code = "state", status = 409) => ({ status, error, code });
    if (r.state === "ended") return no("This repeat delivery has stopped. You can start it again from the product page.");
    if (String(r.busyUntil || "") > iso() || (r.problem?.kind === "checking" && action !== "stop")) return no("This delivery is being sent right now. Try again in a minute.", "busy");
    if (action === "stop") {
      await closeUnpaid(r);
      const out = await save({ state: "ended", endedAt: iso(), dueDay: null, noticeDay: null, problem: null });
      await tell("stopped", r);
      return out;
    }
    if (action === "pause") {
      if (r.state === "paused") return no("Your deliveries are already paused.");
      const redo = await closeUnpaid(r);
      return save({ ...redo, state: "paused", pausedAt: iso(), dueDay: null, noticeDay: null, problem: r.problem?.kind === "card" ? { ...r.problem, orderId: "" } : null });
    }
    if (action === "resume") {
      if (r.state !== "paused") return no("Your deliveries are already running.");
      if (r.problem?.kind === "card") return no("Add a new card first, then your deliveries start again.", "card");
      return save({ state: "active", pausedAt: null, problem: null, ...onDay(r.nextDay > today() ? r.nextDay : plusDays(today(), 1)) });
    }
    if (r.state !== "active") return no("Start your deliveries again first.");
    if (action === "skip") {
      const redo = await closeUnpaid(r);
      return save({ ...redo, ...onDay(catchUpDay(nextRepeatDay(r.nextDay, r.every, r.anchor), r.every, r.anchor, plusDays(today(), 1))), problem: null });
    }
    if (action === "sooner") {
      const result = await deliver(id, { force: true });
      const fresh = (await ref.get()).data();
      if (result === "sent") return { r: fresh };
      if (result === "refused") return no("Your card didn't go through. Add a new card and we'll send it.", "card");
      if (result === "held") return no("It's out of stock right now, so nothing was charged. We'll send it as soon as it's back.", "stock");
      return no("We're still checking your payment. Look again in a few minutes.", "busy");
    }
    if (action === "change") {
      const fields = {};
      if (body.every !== undefined) {
        const offers = await Promise.all(r.lines.map(async (l) => { const snap = await db.collection("books").doc(l.id).get(); return snap.exists ? repeatOfferOf(snap.data()) : null; }));
        if (!isRepeatEvery(body.every) || (body.every !== r.every && !offers.every((o) => o?.every.includes(body.every)))) return no("That isn't one of the choices for this product.", "every", 400);
        fields.every = body.every;
      }
      if (body.day !== undefined) {
        if (!isDay(body.day) || body.day <= today() || body.day > plusDays(today(), 366)) return no("Choose a day from tomorrow on.", "day", 400);
        Object.assign(fields, onDay(body.day), { anchor: Number(body.day.slice(8, 10)) });
      }
      if (body.quantity !== undefined) {
        const quantity = Number(body.quantity);
        if (r.lines.length !== 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_REPEAT_QUANTITY) return no(`Choose a number from 1 to ${MAX_REPEAT_QUANTITY}.`, "quantity", 400);
        fields.lines = [{ ...r.lines[0], quantity }];
      }
      if (body.address !== undefined) {
        const address = cleanAddress(body.address, r.customer.address || {});
        if (!address) return no("Enter the street, the city and the postal or ZIP code.", "address", 400);
        fields.customer = { ...r.customer, address };
      }
      if (!Object.keys(fields).length) return no("There was nothing to change.", "nothing", 400);
      // An order already made for this delivery has the old details: it is closed and made again on its day.
      if (r.problem?.orderId) { Object.assign(fields, await closeUnpaid(r)); fields.problem = null; fields.dueDay = fields.dueDay || r.nextDay; }
      return save(fields);
    }
    return no("Unknown request.", "unknown", 400);
  }

  const CHANGES = { repeatSkip: "skip", repeatSooner: "sooner", repeatChange: "change", repeatPause: "pause", repeatResume: "resume", repeatStop: "stop" };

  async function handlePublic(req, res) {
    res.set?.("Cache-Control", "no-store");
    const action = req.body?.action;
    try {
      const who = await identify(req);
      if (!who?.email) return fail(res, 401, "Please sign in to your account first.", "sign_in");
      if (action === "repeatsMine") {
        const snap = await repeats().where("customer.email", "==", who.email).limit(50).get();
        const rows = [];
        for (const doc of snap.docs) rows.push(view(doc.id, await takeNewCard(doc.id, doc.data()).catch(() => doc.data())));
        const rank = { active: 0, paused: 1, ended: 2 };
        return res.status(200).json({ deliveries: rows.sort((a, b) => rank[a.state] - rank[b.state] || a.nextDay.localeCompare(b.nextDay)), today: today() });
      }
      const id = String(req.body?.id || "");
      const snap = ID.test(id) ? await repeats().doc(id).get() : null;
      if (!snap?.exists || snap.data().customer?.email !== who.email) return fail(res, 404, "We couldn't find that delivery.", "not_found");
      if (!(await hitLimit(db, "repeatChange", req, { max: 30, windowMs: HOUR }, { key: `repeat:${who.email}` }))) return fail(res, 429, "You've made several changes in a short while. Please wait an hour and try again.", "too_many");
      const r = snap.data();
      if (action === "repeatCard") {
        if (r.state === "ended") return fail(res, 409, "This repeat delivery has stopped.", "state");
        const checkout = await payments.standaloneCheckout(r.mode);
        const n = (r.cardSessions || []).length + 1;
        const session = await checkout.open({
          mode: "setup", currency: r.currency.toLowerCase(), customer: r.card.customer, metadata: { repeat: id }, expires_at: Math.floor(now().getTime() / 1000) + 31 * 60,
          success_url: siteLink("/account/deliveries?card=1"), cancel_url: siteLink("/account/deliveries"), setup_intent_data: { description: "New card for repeat deliveries", metadata: { repeat: id } },
        }, `repeat-card-${id}-${n}-${now().getTime()}`);
        await repeats().doc(id).set({ cardSessions: [...(r.cardSessions || []), { id: session.id, at: iso(), done: false }].slice(-10), cardOpen: true, updatedAt: iso() }, { merge: true });
        return res.status(200).json({ url: session.url });
      }
      const out = await change(id, r, Object.hasOwn(CHANGES, action) ? CHANGES[action] : "", req.body);
      return out.r ? res.status(200).json({ delivery: view(id, out.r) }) : fail(res, out.status, out.error, out.code);
    } catch (err) {
      console.error("repeats: a shopper's action failed:", err?.message || err);
      return fail(res, 500, "Something went wrong on our side. Please try again in a moment.");
    }
  }

  async function handleAdmin(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return undefined;
    try {
      const op = req.body?.op;
      if (op === "list") {
        const snap = await repeats().limit(500).get();
        const rows = snap.docs.map((d) => adminView(d.id, d.data()));
        return res.status(200).json({ today: today(), currency: currency(), deliveries: rows, more: snap.docs.length >= 500 });
      }
      const id = String(req.body?.id || "");
      const snap = ID.test(id) ? await repeats().doc(id).get() : null;
      if (!snap?.exists) return fail(res, 404, "That repeat delivery isn't there any more.", "not_found");
      if (!["skip", "sooner", "change", "pause", "resume", "stop"].includes(op)) return fail(res, 400, "Unknown request.");
      const out = await change(id, snap.data(), op, req.body);
      if (!out.r) return fail(res, out.status, out.error, out.code);
      await repeats().doc(id).set({ lastChangeBy: adminUser.email || "admin" }, { merge: true });
      return res.status(200).json({ delivery: adminView(id, out.r) });
    } catch (err) {
      console.error("repeats: an owner's action failed:", err?.message || err);
      return fail(res, 500, "That didn't save just now. Please try again.");
    }
  }

  return { begin, deliver, sweep, handlePublic, handleAdmin };
}

module.exports = { repeatActions, repeatLine, PUBLIC_REPEAT_ACTIONS, CARD_RETRY_DAYS };
