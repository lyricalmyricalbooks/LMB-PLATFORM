// Money, this month (control-room/README.md "Redesign four", step 3): what each shop pays beside what it costs to run,
// what that leaves, and every shop's bills in one list. Read only.
//
//   GET /api/control/money-month   the month's figures: kept, running costs, billed, not paid yet, each paying shop,
//                                  and the founding places
//   GET /api/control/bills         every shop's bills over the last 12 months, newest first, from Stripe
//
// What a shop pays is its plan's price less its own discount, plus last month's running cost passed on at cost
// (today.js monthlyCents), so what it leaves is the price alone. Another currency is never added to the home one: those
// shops have their own total. Test shops never count.
import { ControlError, adminOf } from "./controlRoom.js";
import { PAYING, PAYMENT_PROBLEM, billingCurrency, monthlyCents } from "./today.js";
import { summarizePricingAudit } from "./pricingAudit.js";

const DAY = 86_400_000;
/** How far back the Bills tab reads. */
export const BILL_DAYS = 366;

const runningOf = (row) => (Number.isInteger(row.billing?.lastRunningCost?.cents) ? Math.max(0, row.billing.lastRunningCost.cents) : 0);

/** The month's money from the registry rows. All cents are in `currency`, except each entry of `others` and a shop's own. */
export function moneyMonth({ rows = [], settings, now = new Date() }) {
  const home = String(settings.currency ?? "CAD").toUpperCase();
  const mine = rows.filter((row) => row.testShop !== true && row.closing?.stage !== "deleted");
  const shops = mine.filter((row) => PAYING.has(row.billing?.status)).map((row) => {
    const pays = monthlyCents(row, settings);
    const costs = Math.min(runningOf(row), pays);
    return {
      shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null, currency: billingCurrency(row, settings),
      pays, costs, keeps: pays - costs, unpaid: PAYMENT_PROBLEM.has(row.billing.status),
      percentOff: Number(row.billing.percentOff) > 0 ? Number(row.billing.percentOff) : 0,
    };
  }).sort((a, b) => b.pays - a.pays || a.name.localeCompare(b.name));
  const total = (list) => list.reduce((t, s) => ({ billed: t.billed + s.pays, running: t.running + s.costs, kept: t.kept + s.keeps, unpaid: t.unpaid + (s.unpaid ? s.pays : 0), shops: t.shops + 1 }), { billed: 0, running: 0, kept: 0, unpaid: 0, shops: 0 });
  const others = {};
  for (const code of new Set(shops.map((s) => s.currency))) if (code !== home) others[code] = total(shops.filter((s) => s.currency === code));
  const { founding } = summarizePricingAudit({ rows: mine, settings, now });
  return {
    currency: home, ...total(shops.filter((s) => s.currency === home)), others, shops,
    trials: mine.filter((row) => row.billing?.status === "trialing").length,
    founding: { active: founding.active, percentOff: founding.percentOff, limit: founding.limit, taken: founding.claimed },
  };
}

/** One bill's state in the list: paid, waiting to be paid, or closed without being paid. */
export const billState = (bill) => (bill.status === "paid" ? "paid" : bill.status === "open" ? "unpaid" : "closed");

export function createMoneyMonth({ admins, registry, settings, bills = null, now = () => new Date() }) {
  const live = async () => (typeof settings === "function" ? settings() : settings);
  return {
    async month(claims) {
      adminOf(claims, admins, now().getTime());
      const [rows, current] = await Promise.all([registry.listShops(), live()]);
      return moneyMonth({ rows, settings: current, now: now() });
    },
    async bills(claims) {
      adminOf(claims, admins, now().getTime());
      if (!bills) throw new ControlError(503, "The bills can’t be read right now.");
      const rows = (await registry.listShops()).filter((row) => row.testShop !== true);
      let found;
      try {
        found = await bills({ since: new Date(now().getTime() - BILL_DAYS * DAY) });
      } catch (failure) {
        throw new ControlError(502, `Stripe didn’t answer, so the bills can’t be shown: ${failure.message}`);
      }
      const byId = new Map(rows.map((row) => [row.shopId, row]));
      const bySubscription = new Map(rows.filter((row) => row.billing?.subscriptionId).map((row) => [row.billing.subscriptionId, row]));
      return {
        more: found.more,
        bills: found.bills.map(({ shopId, subscriptionId, ...bill }) => {
          const row = byId.get(shopId) ?? bySubscription.get(subscriptionId) ?? null;
          return { ...bill, shopId: row?.shopId ?? shopId ?? null, name: row?.pressName ?? shopId ?? "A shop that has gone", website: row?.website ?? null, state: billState(bill) };
        }),
      };
    },
  };
}

export function moneyMonthRoutes(desk) {
  return {
    "GET /api/control/money-month": (claims) => desk.month(claims),
    "GET /api/control/bills": (claims) => desk.bills(claims),
  };
}
