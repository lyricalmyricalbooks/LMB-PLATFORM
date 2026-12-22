"use strict";

const defaultCrypto = require("node:crypto");

const { checkoutRefusal } = require("./paymentGuards");
const { giftOf } = require("./giftNote");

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

      const { gift: _gift, giftMessage: _giftMessage, ...rest } = draft;
      const safeOrder = {
        ...rest,
        ...giftOf(draft),
        customer: {
          name: typeof customer.name === "string" ? customer.name.trim().slice(0, 200) : "",
          email,
          phone: typeof customer.phone === "string" ? customer.phone.trim().slice(0, 60) : "",
          ...(cleanAddress(customer.address) ? { address: cleanAddress(customer.address) } : {}),
          ...(cleanBillingAddress(customer.billingAddress) ? { billingAddress: cleanBillingAddress(customer.billingAddress) } : {}),
        },
        orderId,
        trackingKey,
        status: draft.status || "pending_payment",
        paymentStatus: draft.paymentStatus || "unpaid",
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
