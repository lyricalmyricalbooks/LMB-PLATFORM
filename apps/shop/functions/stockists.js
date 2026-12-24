// Stockists (code plan 12.10): shops that resell the press's products and pay wholesale prices, by card.
//
//   stockists/{email}        { status: "approved" | "paused", name, createdAt }   admin-only; the owner approves an email
//   books/{id}/private/admin { wholesalePrice }                                    the product's wholesale price (private)
//   order.stockistId         the stockists/ id the order is priced for              written here (Admin SDK), never by the browser
//
// A signed-in, verified person whose email is an approved stockist asks to price their order at wholesale
// (`claimStockistPricing`); every pricing path (priceOrder) then reads `order.stockistId`, checks the registry again, and
// charges the wholesale price where the product has one lower than the shop's price. Without a stockist nothing changes.

const { extraChoice } = require("./shared/extraFeatures");
const idOf = (email) => String(email || "").trim().toLowerCase();
const validId = (id) => /^[^\s/@]+@[^\s/@]+\.[^\s/@]{2,}$/.test(String(id || "")) && String(id).length <= 254;

/** The approved stockist for an id (a lower-case email), or null. */
async function loadStockist(db, id) {
  if (!validId(id)) return null;
  const snap = await db.collection("stockists").doc(id).get();
  const data = snap.exists ? snap.data() : null;
  if (!data || data.status !== "approved") return null;
  // Switched off in Settings › Extra features: the shop is kept and pays the normal prices until it is on again.
  if (extraChoice((await db.collection("settings").doc("website").get()).data(), "trade") === false) return null;
  return { id, name: String(data.name || "").slice(0, 200), terms: invoiceDays(data.terms) };
}

/** Days to pay an invoice (net 30 = 30), or 0 when the account pays by card. Whole days, at most a year. */
function invoiceDays(value) {
  const days = Math.floor(Number(value));
  return Number.isFinite(days) && days > 0 ? Math.min(days, 365) : 0;
}

/** The invoice record on an order placed on terms: when it falls due, and that it is still open. */
function invoiceRecord(days, now = new Date()) {
  return { days, dueAt: new Date(now.getTime() + days * 86400000).toISOString(), paidAt: null };
}

/** Invoices past their due date that nobody has marked paid (the owner's "to chase" list). */
function overdueInvoices(orders, now = new Date()) {
  return (orders || []).filter(o => o && o.invoice && !o.invoice.paidAt && o.status !== "cancelled" && !["refunded", "refund_pending"].includes(o.paymentStatus) && o.invoice.dueAt && new Date(o.invoice.dueAt) < now);
}

/** A product's private wholesale price (cached per book for one pricing run). */
async function privateWholesale(db, bookId, cache = new Map()) {
  if (!cache.has(bookId)) {
    const snap = await db.collection("books").doc(bookId).collection("private").doc("admin").get();
    cache.set(bookId, snap.exists ? Number(snap.data()?.wholesalePrice) || 0 : 0);
  }
  return cache.get(bookId);
}

/** Why an order can't be priced for this person, or null. */
function claimProblem({ order, stockist, identity }) {
  if (!identity || identity.email_verified !== true) return "sign_in";
  if (!order) return "not_found";
  if (!stockist) return "not_a_stockist";
  if (String(order.paymentStatus || "").toLowerCase() === "paid" || ["cancelled", "completed"].includes(String(order.status || "").toLowerCase())) return "closed";
  return null;
}

function stockistActions({ db, LIMITS, hitLimit, canViewOrder, orderRequestIdentity, orderRequestKey, priceOrder }) {
  // The shopper signs in as the stockist's email and asks for wholesale prices on the order they are checking out.
  // Same proof of ownership as the rest of checkout (the order's key or their sign-in); the answer says whether it applies.
  async function handleStockistPricing(req, res) {
    const { orderId } = req.body || {};
    if (typeof orderId !== "string" || !orderId || orderId.length > 64 || orderId.includes("/")) return res.status(400).json({ error: "not_found" });
    if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
    try {
      const identity = await orderRequestIdentity(req);
      const orderRef = db.collection("orders").doc(orderId);
      const snap = await orderRef.get();
      const order = snap.exists ? snap.data() : null;
      if (order && !canViewOrder(order, { key: orderRequestKey(req), identity })) return res.status(403).json({ error: "access_required" });
      const stockist = identity && identity.email_verified === true ? await loadStockist(db, idOf(identity.email)) : null;
      const problem = claimProblem({ order, stockist, identity });
      if (problem) return res.status(problem === "not_found" ? 404 : problem === "sign_in" ? 401 : problem === "closed" ? 409 : 200).json(problem === "not_a_stockist" ? { wholesale: false } : { error: problem });
      // Below the smallest trade order it stays an ordinary one at the shop's prices, so a small bag can still be bought.
      const small = await priceOrder({ ...order, stockistId: stockist.id }, { orderId, repeatOk: true }).then(() => false, (err) => err?.code === "trade_minimum");
      if (small) {
        if (order.stockistId) await orderRef.update({ stockistId: null, updatedAt: new Date().toISOString() });
        return res.status(200).json({ wholesale: false, code: "trade_minimum" });
      }
      if (order.stockistId !== stockist.id) await orderRef.update({ stockistId: stockist.id, updatedAt: new Date().toISOString() });
      return res.status(200).json({ wholesale: true, name: stockist.name });
    } catch (err) {
      console.error("Stockist pricing failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }
  // Checkout asks, before an order exists, whether this shopper may pay by invoice (and on how many days).
  async function handleStockistStatus(req, res) {
    if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
    try {
      const identity = await orderRequestIdentity(req);
      const stockist = identity && identity.email_verified === true ? await loadStockist(db, idOf(identity.email)) : null;
      return res.status(200).json(stockist ? { wholesale: true, name: stockist.name, terms: stockist.terms } : { wholesale: false, terms: 0 });
    } catch (err) {
      console.error("Stockist status failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }
  return { handleStockistPricing, handleStockistStatus };
}

module.exports = { idOf, validId, loadStockist, invoiceDays, invoiceRecord, overdueInvoices, privateWholesale, claimProblem, stockistActions };
