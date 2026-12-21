// The daily paid-but-no-order check (legal plan part 6). Each shop's own 15-minute sweep (apps/shop/functions,
// unpaidPaymentSweep) already asks the card company about unpaid orders and, when one was paid there, marks the order
// `reconciliationPending` and emails the shop. This job is the platform's half: once a day it reads every live shop's
// orders marked that way in the last week and still unpaid, keeps the count on the shop's registry row (the control
// room shows it), and emails the platform owner one list, so a card charged with no finished order never waits on
// one person noticing. Only reads the shops' data; never marks anything paid (payment authority stays with the shop).
export const PAID_NO_ORDER = "paid-no-order";
export const LOOK_BACK_DAYS = 7;
export const OLDER_THAN_MINUTES = 60;


export async function checkPaymentMarkers({ registry, shopData, shopId, at }) {
  const since = new Date(at.getTime() - LOOK_BACK_DAYS * 86_400_000).toISOString();
  const settled = new Date(at.getTime() - OLDER_THAN_MINUTES * 60_000).toISOString();
  // Filtering only the first page after reading it could hide every unpaid order.
  const marked = await shopData.find(shopId, "orders", {
    where: [["reconciliationPending.checkedAt", ">=", since], ["reconciliationPending.checkedAt", "<=", settled]],
    select: ["paymentStatus", "reconciliationPending.checkedAt", "total", "currency", "isTest", "practiceOrder"],
  });
  const stuck = marked
    .filter(({ data }) => data?.paymentStatus === "unpaid" && !data.isTest && !data.practiceOrder
      && Date.parse(data.reconciliationPending?.checkedAt) >= Date.parse(since) && Date.parse(data.reconciliationPending.checkedAt) <= Date.parse(settled))
    .map(({ id, data }) => ({ orderId: id, at: data.reconciliationPending.checkedAt, amount: data.total ?? null, currency: data.currency ?? null }));
  await registry.updateShop(shopId, { paidNoOrder: { at: at.toISOString(), count: stuck.length, orders: stuck.slice(0, 10) } });
  return stuck;
}

export async function dailyPaidNoOrder({ registry, shopData, email, to, now = () => new Date() }) {
  if (!shopData) return { checked: 0, found: 0, problems: [{ shopId: "*", problem: "shop data isn't connected here" }] };
  const at = now();
  const shops = (await registry.listShops()).filter((row) => row?.status === "live" && row.plan !== "stockroom" && !row.testShop && !row.closure);
  const found = [];
  let total = 0;
  const problems = [];
  let checked = 0;
  for (const row of shops) {
    const shopId = row.shopId;
    try {
      const stuck = await checkPaymentMarkers({ registry, shopData, shopId, at });
      total += stuck.length;
      for (const order of stuck.slice(0, 100 - found.length)) found.push({ shopId, pressName: row.pressName ?? shopId, ...order });
      checked += 1;
    } catch (error) {
      // Keep the previous successful snapshot intact during an outage.
      try { await registry.updateShop(shopId, { paymentCheckFailedAt: at.toISOString() }); }
      catch { /* The job still reports this shop as unavailable. */ }
      problems.push({ shopId, problem: String(error?.message ?? error).slice(0, 200) });
    }
  }
  if (found.length && email && to) {
    await email.sendPlatform({ kind: PAID_NO_ORDER, to, idempotencyKey: `${PAID_NO_ORDER}-${at.toISOString().slice(0, 10)}`, data: { orders: found, more: total - found.length } });
  }
  return { checked, found: total, problems };
}

// Keep partial results visible, but do not mark incomplete coverage as a successful scheduled run.
export async function paymentMonitor(options) {
  const { checked, found, problems } = await dailyPaidNoOrder(options);
  if (problems.length) return { ok: false, checked, found, failed: problems.length,
    error: "Payment checks incomplete for " + problems.length + " shops. Review job access and retry." };
  if (found && (!options.email || !options.to)) return { ok: false, checked, found,
    error: "Unpaid orders need review. Configure the alert inbox and retry." };
  return { ok: true, checked, found };
}
