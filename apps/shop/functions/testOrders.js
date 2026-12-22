// Clearing the decks before a shop opens: Orders › Delete test orders removes every practice and test order, and
// puts back the copies the practice ones took (settlePayment.js sandboxTakesStock). A real order is never touched.
// Each order goes in its own transaction, so running it again after a failure only does what is left.
const { readBooks, writeStock } = require("./inventory");
const { restockableItems } = require("./refundRestock");
const { sandboxStockTaken } = require("./settlePayment");

const BATCH = 500;

/** A test or practice order. A practice checkout is marked before its sandbox payment arrives, hence both flags. */
function isTestOrder(order) {
  if (!order) return false;
  if (order.isTest === true) return true;
  return order.practiceOrder === true && (order.paymentStatus === "unpaid" || order.sandboxPayment === true);
}

async function removeOne(db, ref, { testShop, now }) {
  return db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    const order = snap.exists ? snap.data() : null;
    if (!isTestOrder(order)) return null;
    const opsRef = db.collection("order-operations").doc(ref.id);
    const ops = await transaction.get(opsRef);
    let restocked = 0;
    if (order.inventoryRestockedAt == null && sandboxStockTaken(order, testShop)) {
      const items = restockableItems(order, ops.exists ? (ops.data() || {}).returnCase : null);
      if (items.length) {
        writeStock(transaction, db, items, await readBooks(transaction, db, items), 1, now);
        restocked = items.reduce((sum, item) => sum + (Math.floor(Number(item.quantity) || 0)), 0);
      }
    }
    transaction.delete(ref);
    if (ops.exists) transaction.delete(opsRef);
    return { restocked, unpaid: order.paymentStatus === "unpaid", items: order.items || [] };
  });
}

/** Deletes up to BATCH of each kind; `more` says to press again. `release` frees the stock holds of unpaid ones. */
async function clearTestOrders(db, { testShop = false, release = async () => {}, now = new Date().toISOString() } = {}) {
  const orders = db.collection("orders");
  const found = await Promise.all(["isTest", "practiceOrder"].map(field => orders.where(field, "==", true).limit(BATCH).get()));
  const refs = new Map();
  for (const snap of found) for (const d of snap.docs) refs.set(d.id, d.ref);
  let deleted = 0;
  let restocked = 0;
  for (const ref of refs.values()) {
    const out = await removeOne(db, ref, { testShop, now });
    if (!out) continue;
    deleted += 1;
    restocked += out.restocked;
    if (out.unpaid) await release(ref.id, out.items).catch(() => {});
    // The shopper's retry claim would otherwise hand the next checkout this deleted order (guestOrders.js).
    const claims = await db.collection("guest-order-claims").where("orderId", "==", ref.id).limit(BATCH).get();
    await Promise.all(claims.docs.map(claim => claim.ref.delete()));
  }
  return { deleted, restocked, more: found.some(snap => snap.docs.length === BATCH) };
}

module.exports = { clearTestOrders, isTestOrder };
