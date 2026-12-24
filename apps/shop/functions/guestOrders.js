"use strict";

const defaultCrypto = require("node:crypto");

const { checkoutRefusal } = require("./paymentGuards");
const { giftOf } = require("./giftNote");
const { answersOf } = require("./checkoutAnswers");
const { cleanPoNumber } = require("./shared/tradeRules");
const { shopCalendarDay, shopTimeZone } = require("./shared/shopTimeZone");

// How long the same bag, typed by the same shopper, is read as one attempt being retried (the browser keeps a card
// attempt 25 minutes). After that it is a new purchase: without a limit, anyone buying the same things twice was handed
// their old order back and told it was already paid.
const CLAIM_REUSE_MS = 30 * 60 * 1000;

const ORDER_ID_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function randomCode(crypto, length) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) out += ORDER_ID_CHARS[bytes[i] % ORDER_ID_CHARS.length];
  return out;
}

function makeOrderId(crypto) {
  const prefix = randomCode(crypto, 4);
  const suffix = String(100000 + (crypto.randomBytes(4).readUInt32BE(0) % 900000));
  const extra = randomCode(crypto, 4);
  return `${prefix}-${suffix}-${extra}`;
}

function cleanAddress(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return {
    ...(typeof value.name === "string" ? { name: value.name.trim().slice(0, 200) } : {}),
    street: typeof value.street === "string" ? value.street.trim().slice(0, 300) : "",
    unit: typeof value.unit === "string" ? value.unit.trim().slice(0, 100) : "",
    city: typeof value.city === "string" ? value.city.trim().slice(0, 120) : "",
    state: typeof value.state === "string" ? value.state.trim().slice(0, 120) : "",
    zip: typeof value.zip === "string" ? value.zip.trim().slice(0, 40) : "",
    country: typeof value.country === "string" ? value.country.trim().slice(0, 80) : "",
  };
}

function cleanBillingAddress(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return {
    state: typeof value.state === "string" ? value.state.trim().slice(0, 120) : "",
    country: typeof value.country === "string" ? value.country.trim().slice(0, 80) : "",
  };
}

function moneyValue(v) {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000) return null;
  return n;
}

const shortText = (value, max) => (typeof value === "string" ? value.slice(0, max) : null);
const smallMap = (value, max) => (value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length <= max ? value : null);
const PAYMENT_METHODS = ["Stripe", "PayPal", "Free"];

/**
 * What a shopper's own page may say about its order: checkout's fields and nothing else (the same list as the rules'
 * `match /orders` create). The server writes this order with full rights, so anything passed on unread (paymentStatus
 * "paid", a downloadToken, a refund or stock marker) would be believed by every page and job that reads orders.
 */
function draftFields(draft) {
  const out = {
    items: draft.items,
    subtotal: moneyValue(draft.subtotal), discount: moneyValue(draft.discount), shipping: moneyValue(draft.shipping),
    tax: moneyValue(draft.tax), total: moneyValue(draft.total),
    shippingMethod: shortText(draft.shippingMethod, 200),
    paymentMethod: PAYMENT_METHODS.includes(draft.paymentMethod) ? draft.paymentMethod : "Stripe",
    paymentInstructions: "",
    customerId: shortText(draft.customerId, 128),
    referralSource: shortText(draft.referralSource, 200) || "direct",
    addressVerified: draft.addressVerified === true,
    addressError: shortText(draft.addressError, 2000) || "",
    testMode: draft.testMode === true,
    appliedDiscount: smallMap(draft.appliedDiscount, 10),
  };
  if (typeof draft.cartId === "string" && draft.cartId.length <= 64) out.cartId = draft.cartId;
  if (typeof draft.referralCode === "string" && draft.referralCode.length <= 12) out.referralCode = draft.referralCode;
  if (typeof draft.acquisition === "string" && draft.acquisition.length <= 2000) out.acquisition = draft.acquisition;
  if (typeof draft.orderNote === "string") out.orderNote = draft.orderNote.slice(0, 500);
  if (cleanPoNumber(draft.poNumber)) out.poNumber = cleanPoNumber(draft.poNumber);
  if (typeof draft.locale === "string") out.locale = draft.locale.slice(0, 20);
  if (Array.isArray(draft.giftCards)) out.giftCards = draft.giftCards.slice(0, 5);
  if (smallMap(draft.fulfillmentSelection, 12)) out.fulfillmentSelection = draft.fulfillmentSelection;
  // priceOrder checks a tip against the shop's switch and bounds.
  if (Number.isInteger(draft.tipMinor) && draft.tipMinor >= 0 && draft.tipMinor <= 100000) out.tipMinor = draft.tipMinor;
  if (smallMap(draft.metadata, 4)) out.metadata = { userAgent: shortText(draft.metadata.userAgent, 1000) || "", platform: shortText(draft.metadata.platform, 40) || "" };
  return out;
}

function isAlreadyExists(err) {
  return err?.code === 6
    || err?.code === "already-exists"
    || err?.code === "ALREADY_EXISTS"
    || /ALREADY_EXISTS/i.test(String(err?.message || ""));
}

// True while a retry of this attempt should get the same order back.
async function stillSameAttempt(db, claim, now) {
  if (!claim?.orderId || !(Date.parse(now) - Date.parse(claim.createdAt) < CLAIM_REUSE_MS)) return false;
  const snap = await db.collection("orders").doc(claim.orderId).get();
  // No order yet: the first request is still writing it.
  if (!snap?.exists) return true;
  const order = snap.data() || {};
  const refusal = checkoutRefusal(order);
  // A paid order stays the answer (a lost reply must not charge twice), except a test one, which can't be paid again.
  return refusal !== "closed" && !(refusal === "paid" && order.isTest === true);
}

/** Takes the claim for this attempt. Returns the earlier claim when this request is a retry of it, else null. */
async function claimOrder(db, claimRef, claim) {
  try {
    if (typeof claimRef.create === "function") {
      await claimRef.create(claim);
      return null;
    }
  } catch (err) {
    if (!isAlreadyExists(err)) throw err;
  }
  const existing = await claimRef.get();
  const data = existing?.exists ? existing.data() || {} : null;
  if (data && await stillSameAttempt(db, data, claim.createdAt)) return data;
  await claimRef.set(claim);
  return null;
}

function createGuestOrderActions({ db, planPaused, hitLimit, LIMITS, crypto = defaultCrypto }) {
  return async function handleCreateGuestOrder(req, res) {
    try {
      if (hitLimit && LIMITS?.checkout && !(await hitLimit(db, "checkout", req, LIMITS.checkout))) {
        return res.status(429).json({ error: "Too many checkout attempts. Please wait a few minutes and try again." });
      }

      const statusSnap = await db.collection("platform").doc("status").get();
      if (planPaused && planPaused(statusSnap?.data?.())) {
        return res.status(403).json({
          error: "This shop is taking a short break, so it can't take orders right now. Please check back soon.",
          code: "shop_paused",
        });
      }

      const draft = req.body?.orderDraft;
      if (!draft || typeof draft !== "object" || Array.isArray(draft)) {
        return res.status(400).json({ error: "Order details are required." });
      }
      if (!Array.isArray(draft.items) || draft.items.length < 1 || draft.items.length > 50) {
        return res.status(400).json({ error: "Choose between 1 and 50 items." });
      }
      for (const item of draft.items) {
        if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id || item.id.length > 160) {
          return res.status(400).json({ error: "Check the selected items." });
        }
        const qty = Number(item.quantity);
        if (!Number.isFinite(qty) || qty <= 0 || qty > 999) {
          return res.status(400).json({ error: "Check the selected item quantities." });
        }
      }

      const customer = draft.customer || {};
      const email = typeof customer.email === "string" ? customer.email.trim().toLowerCase().slice(0, 254) : "";
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: "A valid email address is required." });
      }

      for (const field of ["subtotal", "discount", "shipping", "tax", "total"]) {
        if (moneyValue(draft[field]) === null) {
          return res.status(400).json({ error: "Order totals must be valid amounts." });
        }
      }

      // The shop's own questions, checked before this attempt takes a claim: a refused one can be put right and sent again.
      let answers;
      try {
        answers = answersOf(draft, (await db.collection("settings").doc("website").get())?.data?.(), shopCalendarDay(new Date(), shopTimeZone()));
      } catch (err) {
        if (err.code !== "question_answers") throw err;
        return res.status(400).json({ error: err.message, code: err.code, problems: err.problems });
      }

      const rawIdemKey = String(req.headers?.["idempotency-key"] || req.body?.idempotencyKey || "").trim().slice(0, 200);
      let claimRef = null;
      const orderId = makeOrderId(crypto);
      const trackingKey = crypto.randomBytes(32).toString("hex");
      const now = new Date().toISOString();

      if (rawIdemKey) {
        const hash = crypto.createHash("sha256").update(rawIdemKey).digest("hex").slice(0, 40);
        claimRef = db.collection("guest-order-claims").doc(hash);
        const earlier = await claimOrder(db, claimRef, { orderId, trackingKey, createdAt: now });
        if (earlier) return res.status(200).json({ ok: true, orderId: earlier.orderId, trackingKey: earlier.trackingKey || null, duplicate: true });
      }

      const notes = Array.isArray(req.body?.notes)
        ? req.body.notes.filter((n) => typeof n === "string" && n.trim()).slice(0, 2).map((n) => n.trim().slice(0, 300))
        : [];

      const safeOrder = {
        ...draftFields(draft),
        ...giftOf(draft),
        ...answers,
        customer: {
          name: typeof customer.name === "string" ? customer.name.trim().slice(0, 200) : "",
          email,
          phone: typeof customer.phone === "string" ? customer.phone.trim().slice(0, 60) : "",
          ...(cleanAddress(customer.address) ? { address: cleanAddress(customer.address) } : {}),
          ...(cleanBillingAddress(customer.billingAddress) ? { billingAddress: cleanBillingAddress(customer.billingAddress) } : {}),
        },
        orderId,
        trackingKey,
        // Always unpaid: only a verified payment ever says otherwise.
        status: "pending_payment",
        paymentStatus: "unpaid",
        createdAt: now,
        updatedAt: now,
        activity: [
          { type: "event", message: "Order created", createdAt: now },
          ...notes.map((message) => ({ type: "event", message, createdAt: now })),
        ],
      };

      const orderRef = db.collection("orders").doc(orderId);
      try {
        if (typeof orderRef.create === "function") await orderRef.create(safeOrder);
        else await orderRef.set(safeOrder);
      } catch (writeErr) {
        if (claimRef && typeof claimRef.delete === "function") await claimRef.delete().catch(() => {});
        throw writeErr;
      }

      return res.status(200).json({ ok: true, orderId, trackingKey });
    } catch (err) {
      return res.status(500).json({ error: "We could not start your order. Please try again." });
    }
  };
}

module.exports = { createGuestOrderActions };
