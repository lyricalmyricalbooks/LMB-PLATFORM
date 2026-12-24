// A shopper changes the delivery address of their own paid order, until it is packed (better customer accounts, stage 3).
// Only someone signed in with the order's own, proven email can: the emailed order link alone isn't enough to send a paid
// parcel somewhere else. The rules are shared/orderChanges; delivery and tax were charged for the province and country, so
// those stay. Nothing about money, stock or payment is touched, and the shop is asked to check the address again.
const { ADDRESS_FIELDS, accountChoices, addressChangeProblem, newAddress } = require("./shared/orderChanges");
const { normEmail } = require("./orderAccess");

const lines = (a) => [[a.street, a.unit].filter(Boolean).join(", "), [a.city, a.state, a.zip].filter(Boolean).join(" "), a.country].filter(Boolean);

function orderChangeActions({ db, admin, hitLimit, LIMITS, ADMIN_TO, orderAdminUrl, claimEmailSend, sendEmail, secret, escapeHtml, orderRequestIdentity, publicOrderView }) {
  // Action "orderAddress": { orderId, address }
  async function handleOrderAddress(req, res) {
    const { orderId, address } = req.body || {};
    if (typeof orderId !== "string" || !orderId || orderId.length > 64 || orderId.includes("/")) return res.status(400).json({ error: "not_found" });
    if (!(await hitLimit(db, "track", req, LIMITS.track))) return res.status(429).json({ error: "too_many" });
    try {
      const who = await orderRequestIdentity(req);
      const email = who?.email_verified === true ? normEmail(who.email) : "";
      if (!email) return res.status(403).json({ error: "sign_in" });
      const allowed = accountChoices((await db.collection("settings").doc("website").get()).data()?.accountChoices).changeAddress;
      const orderRef = db.collection("orders").doc(orderId);
      const opsRef = db.collection("order-operations").doc(orderId);
      let problem = null, order = null, before = null;
      const now = new Date().toISOString();
      await db.runTransaction(async tx => {
        const [snap, ops] = await Promise.all([tx.get(orderRef), tx.get(opsRef)]);
        order = snap.exists ? snap.data() : null;
        problem = !order || normEmail(order.customer?.email) !== email ? "not_found" : addressChangeProblem(order, { allowed, operations: ops.exists ? ops.data() : null });
        if (problem) return;
        const next = newAddress(order, address);
        if (next.problem) { problem = next.problem; return; }
        before = order.customer.address;
        if (ADDRESS_FIELDS.every(key => String(before[key] || "") === next.address[key])) { before = null; return; }
        const activity = [...(order.activity || []), { type: "event", message: `Customer changed the delivery address. It was: ${lines(before).join(", ")}`, createdAt: now }];
        const gone = admin.firestore.FieldValue.delete();
        // The old address check says nothing about the new address, so the order asks the shop to look at it again.
        tx.update(orderRef, { "customer.address": { ...before, ...next.address }, addressVerified: gone, addressError: gone, updatedAt: now, activity });
        order = { ...order, customer: { ...order.customer, address: { ...before, ...next.address } }, updatedAt: now };
      });
      if (problem) return res.status(problem === "not_found" ? 404 : 409).json({ error: problem });
      if (before && await claimEmailSend(db, "orderRequestNotify", orderId, { failOpen: true })) {
        const block = a => lines(a).map(escapeHtml).join("<br>");
        await sendEmail({
          queue: "orderRequest", secret: secret(), to: ADMIN_TO(),
          subject: `New delivery address · order ${order.orderId || orderId}`,
          html: `<p>${escapeHtml(order.customer?.name || "A customer")} changed the delivery address of order <strong>${escapeHtml(order.orderId || orderId)}</strong>, which isn't packed yet.</p><p><strong>Send it to</strong><br>${block(order.customer.address)}</p><p><strong>It was</strong><br>${block(before)}</p><p><a href="${escapeHtml(orderAdminUrl(orderId))}">Open the order</a></p>`,
        }).catch(err => console.warn("address change email failed:", err.message));
      }
      return res.status(200).json({ order: publicOrderView(orderId, order) });
    } catch (err) {
      console.error("Address change failed:", err);
      return res.status(500).json({ error: "failed" });
    }
  }
  return { handleOrderAddress };
}

module.exports = { orderChangeActions };
