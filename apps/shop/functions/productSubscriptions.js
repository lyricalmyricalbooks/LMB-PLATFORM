// Per-product Subscribe & Save server helper (WordPress parity Phase 5):
// Handles recurring renewal orders from Stripe `invoice.paid` events, decrements stock safely,
// and flags out-of-stock renewals for the shop owner instead of overselling silently.
const { STRIPE_INTERVALS, subscriptionUnitPrice } = require("./shared/productSubscriptions");

function stripeRecurringFor(interval) {
  return STRIPE_INTERVALS[interval] || STRIPE_INTERVALS["1m"];
}

async function handleSubscriptionRenewal({ db, subscriptionId, invoiceId, customerEmail, items, nowIso = new Date().toISOString() }) {
  if (!subscriptionId || !invoiceId || !Array.isArray(items) || !items.length) {
    return { created: false, reason: "invalid_payload" };
  }
  const existing = await db.collection("orders").where("subscriptionInvoiceId", "==", invoiceId).limit(1).get();
  if (!existing.empty) return { created: false, reason: "duplicate_invoice" };

  const orderItems = [];
  const shortItems = [];
  await db.runTransaction(async (tx) => {
    for (const item of items) {
      const ref = db.collection("books").doc(item.productId);
      const snap = await tx.get(ref);
      const book = snap.exists ? snap.data() : null;
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const stock = Math.max(0, Math.floor(Number(book?.stockLevel) || 0));
      if (!book || stock < qty) {
        shortItems.push({ productId: item.productId, title: book?.title || item.productId, needed: qty, available: stock });
      } else {
        tx.update(ref, { stockLevel: stock - qty, updatedAt: nowIso });
      }
      const unitPrice = subscriptionUnitPrice(book?.retailPrice ?? item.unitPrice ?? 0, book?.subscription);
      orderItems.push({
        id: item.productId,
        title: book?.title || item.title || "Subscription item",
        quantity: qty,
        price: Number.isFinite(unitPrice) ? unitPrice : 0,
        subscriptionInterval: item.interval || "1m",
      });
    }
  });

  const total = Math.round(orderItems.reduce((sum, it) => sum + it.price * it.quantity, 0) * 100) / 100;
  const orderRef = await db.collection("orders").add({
    source: "product_subscription",
    subscriptionId,
    subscriptionInvoiceId: invoiceId,
    customer: { email: String(customerEmail || "").toLowerCase(), name: "" },
    items: orderItems,
    total,
    paymentStatus: "paid",
    status: shortItems.length ? "on_hold" : "processing",
    fulfillmentStatus: "unfulfilled",
    ...(shortItems.length ? { stockShortfall: shortItems } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  return { created: true, orderId: orderRef.id, shortItems };
}

module.exports = { stripeRecurringFor, handleSubscriptionRenewal };
