// Colophon's first-party Klaviyo app (WordPress parity Phase 4), built on the same App Store plumbing.
import { createKlaviyoClient } from "./client.js";

export function createKlaviyoService({ store, client = createKlaviyoClient(), seal, unseal }) {
  async function connectShop({ shopId, accessToken, listId }) {
    if (!shopId || !accessToken) throw new Error("shopId and accessToken are required.");
    const sealedToken = seal ? seal(accessToken) : accessToken;
    await store.put(shopId, { sealedToken, listId: listId || null, connectedAt: new Date().toISOString() });
    return { ok: true, shopId, listId: listId || null };
  }

  async function disconnectShop(shopId) {
    await store.delete(shopId);
    return { ok: true };
  }

  async function onOrderPaid({ shopId, order }) {
    const rec = await store.get(shopId);
    if (!rec?.sealedToken || !order?.customer?.email) return { skipped: true };
    const token = unseal ? unseal(rec.sealedToken) : rec.sealedToken;
    await client.trackOrderEvent(token, {
      email: order.customer.email,
      orderId: order.id,
      total: order.total ?? 0,
      currency: order.currency || "CAD",
      items: (order.items || []).map((i) => ({ title: i.title, quantity: i.quantity || 1 })),
    });
    return { tracked: true };
  }

  async function syncSubscriber({ shopId, email, subscribed = true }) {
    const rec = await store.get(shopId);
    if (!rec?.sealedToken || !rec?.listId || !email) return { skipped: true };
    const token = unseal ? unseal(rec.sealedToken) : rec.sealedToken;
    if (subscribed) await client.subscribeEmail(token, rec.listId, email);
    else await client.unsubscribeEmail(token, rec.listId, email);
    return { synced: true };
  }

  return { connectShop, disconnectShop, onOrderPaid, syncSubscriber };
}
