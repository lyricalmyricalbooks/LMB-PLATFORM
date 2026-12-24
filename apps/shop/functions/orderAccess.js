// Order IDs and email addresses are identifiers, not authentication secrets.
const crypto = require("crypto");
const { adminRole } = require("./roles");
const normEmail = v => String(v || "").trim().toLowerCase();
function sameSecret(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !a || a.length > 256) return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function canViewOrder(order, { key, identity } = {}) {
  if (!order) return false;
  if (sameSecret(key, order.trackingKey)) return true;
  if (identity?.email_verified !== true) return false;
  const email = normEmail(identity.email);
  return !!email && (email === normEmail(order.customer?.email) || !!adminRole(identity));
}
const PUBLIC_FIELDS = ["preorderReleasedAt", "orderId", "createdAt", "updatedAt", "status", "paymentStatus", "fulfillmentStatus",
  "paidAt", "shippedAt", "deliveredAt", "readyForPickupAt", "collectedAt", "readyForDeliveryAt", "outForDeliveryAt",
  "subtotal", "discount", "shipping", "tax", "tip", "total", "checkoutCurrency", "exchangeRate", "expectedAmountMinor", "expectedCurrency", "paymentMethod",
  "paymentInstructions", "shippingMethod", "shippingEstimate", "trackingNumber", "trackingCarrier", "trackingUrl",
  "downloadToken", "fulfillment", "customerRequest", "giftCardAmount", "paymentLink"];
const pick = (value, keys) => Object.fromEntries(keys.filter(k => value && Object.hasOwn(value, k)).map(k => [k, value[k]]));
// Only publish item indexes and outstanding quantities. Stock adjustments stay private.
function outstandingParcel(order, parts) {
  const states = [order.status, order.fulfillmentStatus, order.paymentStatus].map(s => String(s || "").toLowerCase());
  if (order.shippedAt || states.some(s => ["shipped", "out_for_delivery", "delivered", "completed", "cancelled", "refunded", "refund_pending"].includes(s))) return [];
  const sent = new Map();
  function count(index, value) {
    const quantity = Number(value);
    if (Number.isSafeInteger(quantity) && quantity > 0) sent.set(index, (sent.get(index) || 0) + quantity);
  }
  for (const part of parts) for (const line of part.lines) count(line.line, line.quantity);
  for (const row of Array.isArray(order.partialRestockedItems) ? order.partialRestockedItems : []) count(Number(row?.index), row?.quantity);
  return (order.items || []).flatMap((item, index) => {
    if (!item || item.digital || item.isDigital || item.giftCard || item.productType === "giftCard" ||
        /digital|e-book|ebook|epub|pdf|audiobook/i.test(item.format || "")) return [];
    const quantity = Number(item.quantity) - (sent.get(index) || 0);
    return Number.isSafeInteger(quantity) && quantity > 0 ? [{ index, quantity }] : [];
  });
}

function publicOrderView(id, order) {
  const out = { id, ...pick(order, PUBLIC_FIELDS) };
  if (Array.isArray(order.partShipments)) {
    out.partShipments = order.partShipments.filter(part => Array.isArray(part?.lines)).map(part => ({
      ...pick(part, ["id", "trackingCarrier", "trackingNumber", "trackingUrl", "shippedAt"]),
      lines: part.lines.filter(Boolean).map(line => pick(line, ["line", "title", "quantity"])),
    }));
    if (out.partShipments.length) out.outstandingParcel = outstandingParcel(order, out.partShipments);
  }
  if (order.returnProgress) out.returnProgress = pick(order.returnProgress, ["state", "instructions", "approvedAt", "receivedAt", "inspectedAt", "rejectedAt", "closedAt", "updatedAt"]);
  if (order.returnProgress?.label) out.returnProgress.label = pick(order.returnProgress.label, ["addedAt"]);
  // An exchange completes the return without a refund. Never forward staff identity or inventory data.
  if (out.returnProgress?.state === "completed" && Array.isArray(order.exchanges) && order.exchanges.length) {
    const exchange = order.exchanges.at(-1);
    out.returnProgress.exchanged = true;
    out.returnProgress.replacements = (Array.isArray(exchange?.lines) ? exchange.lines : [])
      .filter(line => Number.isInteger(line?.index) && order.items?.[line.index] && Number.isInteger(line.quantity) && line.quantity > 0)
      .map(line => ({ index: line.index, quantity: line.quantity, name: typeof line.toName === "string" ? line.toName : "" }));
  }
  out.customer = pick(order.customer, ["name", "email", "phone"]);
  out.customer.address = pick(order.customer?.address, ["street", "unit", "city", "state", "zip", "country"]);
  out.items = (order.items || []).map(item => pick(item, ["id", "variantId", "variantName", "title", "price", "quantity", "photoUrl", "preorder", "releaseDate", "digital", "isDigital", "repeat", "format", "addOns", "bundle", "components", "giftCard", "giftCardDetails", "promoGift", "amount"]));
  // Names only: the automatic offer's title or the code, never the discount's id.
  if (order.appliedDiscount) out.appliedDiscount = pick(order.appliedDiscount, ["code", "title", "automatic", "type"]);
  // Gift cards show as their last four characters; ids and codes stay on the server.
  if (Array.isArray(order.giftCardRedemptions)) out.giftCardRedemptions = order.giftCardRedemptions.map(r => pick(r, ["last4", "minor"]));
  if (Array.isArray(order.licenceKeys)) out.licenceKeys = order.licenceKeys.map(e => ({ line: e.line, title: e.title, keys: Array.isArray(e.keys) ? e.keys : [] }));
  if (Number(order.licenceKeysShort) > 0) out.licenceKeysShort = Number(order.licenceKeysShort);
  if (Array.isArray(order.giftCardsIssued)) out.giftCardsIssued = order.giftCardsIssued.map(c => pick(c, ["last4", "minor", "recipientEmail"]));
  return out;
}
module.exports = { canViewOrder, publicOrderView, normEmail };
