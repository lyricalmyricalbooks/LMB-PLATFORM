// The daily paid-but-no-order check (legal plan part 6). Each shop's own 15-minute sweep (apps/shop/functions,
// unpaidPaymentSweep) already asks the card company about unpaid orders and, when one was paid there, marks the order
// `reconciliationPending` and emails the shop. This job is the platform's half: once a day it reads every live shop's
// orders marked that way in the last week and still unpaid, keeps the count on the shop's registry row (the control
// room shows it), and emails the platform owner one list, so a card charged with no finished order never waits on
// one person noticing. Only reads the shops' data; never marks anything paid (payment authority stays with the shop).
export const PAID_NO_ORDER = "paid-no-order";
export const LOOK_BACK_DAYS = 7;
export const OLDER_THAN_MINUTES = 60;
const READ = 50;

export async function dailyPaidNoOrder({ registry, shopData, email, to, now = () => new Date() }) {
  if (!shopData) return { checked: 0, found: 0, problems: [{ shopId: "*", problem: "shop data isn't connected here" }] };
  const at = now();
  const since = new Date(at.getTime() - LOOK_BACK_DAYS * 86_400_000).toISOString();
  const settled = new Date(at.getTime() - OLDER_THAN_MINUTES * 60_000).toISOString();
  const shops = (await registry.listShops()).filter((row) => row?.status === "live" && row.plan !== "stockroom");
  const found = [];
  const problems = [];
  let checked = 0;
  for (const row of shops) {
    const shopId = row.shopId;
    try {
      const marked = await shopData.find(shopId, "orders", { where: [["reconciliationPending.checkedAt", ">=", since]], limit: READ });
      const stuck = marked
        .filter(({ data }) => data?.paymentStatus === "unpaid" && String(data.reconciliationPending?.checkedAt ?? "") <= settled)
        .map(({ id, data }) => ({ orderId: id, at: data.reconciliationPending.checkedAt, amount: data.total ?? null, currency: data.currency ?? null }));
      await registry.updateShop(shopId, { paidNoOrder: { at: at.toISOString(), count: stuck.length, orders: stuck.slice(0, 10) } });
      for (const order of stuck) found.push({ shopId, pressName: row.pressName ?? shopId, ...order });
      checked += 1;
    } catch (error) {
      problems.push({ shopId, problem: String(error?.message ?? error).slice(0, 200) });
    }
  }
  if (found.length && email && to) {
    await email.sendPlatform({ kind: PAID_NO_ORDER, to, idempotencyKey: `${PAID_NO_ORDER}-${at.toISOString().slice(0, 10)}`, data: { orders: found.slice(0, 100), more: Math.max(0, found.length - 100) } });
  }
  return { checked, found: found.length, problems };
}
