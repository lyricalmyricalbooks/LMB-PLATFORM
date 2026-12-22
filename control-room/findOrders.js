// Finding an order by its number (the find bar, December 2026). A shopper writes to the wrong place, or a shop asks about
// "order 7F3A…": this says which shop it belongs to. Read only, and only what is needed to know it is the right one:
// the shop, the number, the day, the total and whether it was paid. Never who bought it or what.
//
//   POST /api/control/find-order { number } -> { orders: [{ shopId, name, number, at, total, currency, state }], more }
//
// Every shop keeps its orders in its own folder, so each live shop is asked in turn, a few at a time (no search ever
// runs across folders). It starts once six characters are typed, and stops at the first few it finds.
import { ControlError, adminOf, eachInTurn } from "./controlRoom.js";
import { MIN_NUMBER, orderNumber } from "./shopSearch.js";

export { orderNumber };

const MAX_FOUND = 5;
const PER_SHOP = 3;

const stateOf = (order) => (order.paymentStatus === "refunded" || order.status === "refunded" ? "refunded" : order.status === "cancelled" ? "cancelled" : order.paymentStatus === "paid" ? "paid" : "unpaid");

export function createFindOrders({ admins, registry, shopData, now = () => new Date() }) {
  return {
    async find(claims, { number } = {}) {
      adminOf(claims, admins, now().getTime());
      const wanted = orderNumber(number);
      if (!wanted) throw new ControlError(400, `Type at least ${MIN_NUMBER} characters of the order number.`);
      if (!shopData?.find) throw new ControlError(503, "The control room can't read the shops' own records yet.");
      const rows = (await registry.listShops()).filter((row) => row.status === "live");
      const orders = [];
      let missed = 0;
      await eachInTurn(rows, 8, async (row) => {
        if (orders.length >= MAX_FOUND) return;
        try {
          const found = await shopData.find(row.shopId, "orders", { where: [["orderId", ">=", wanted], ["orderId", "<=", `${wanted}\uf8ff`]], limit: PER_SHOP });
          // Older orders carry their number only in their place in the folder.
          if (!found.length && shopData.get) {
            const data = await shopData.get(row.shopId, `orders/${wanted}`);
            if (data) found.push({ id: wanted, data });
          }
          for (const { id, data } of found) orders.push({ shopId: row.shopId, name: row.pressName ?? row.shopId, number: data.orderId ?? id, at: data.createdAt ?? null, total: Number(data.total) || 0, currency: data.currency ?? row.currency ?? "CAD", state: stateOf(data), practice: data.isTest === true });
        } catch { missed += 1; }
      });
      return { orders: orders.sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, MAX_FOUND), missed };
    },
  };
}

export function findOrderRoutes(desk) {
  return { "POST /api/control/find-order": (claims, request) => desk.find(claims, request.body && typeof request.body === "object" ? request.body : {}) };
}
