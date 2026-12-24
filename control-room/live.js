// Live (control room, 24 December 2026): orders as they are paid, for a screen on the wall. The payment service writes
// one line for each card payment it passes on to a shop (services/payments/service.js): which shop, how much, when.
// Never who bought or what: the terms and the trust page say so (terms/terms.js "data", trust/trust.js "sales-count").
//
//   POST /api/control/live  { midnight, after? }
//     without `after`: the shops, today's orders since the owner's own midnight, and how many there were by this time a
//       week ago -> { now, shops: [{ shopId, name, website, live, down, testShop }], sales: [...], lastWeek }
//     with `after`: only the orders since then -> { now, sales: [...] }. The page asks this every few seconds, so it
//       reads nothing else: with nothing new it costs one read.
//   Each order is { id, shopId, at, cents, currency, practice? }; `practice` is a test shop's own, never in a total.
//
// Lines are kept KEEP_DAYS and then removed by the daily look at the shops (driftWatch.js); the totals for each day are
// counted from the shops' own orders (sales.js), so nothing is lost.
//
// `store`: add(sale), since(fromIso, toIso?) -> sales, oldest first; forget(beforeIso) (clients/stores.js, liveFakes.js)
import { ControlError, adminOf } from "./controlRoom.js";
import { mainAddress } from "../services/domains/names.js";
import { PLANS } from "../setup/steps.js";

const DAY = 86_400_000;
export const KEEP_DAYS = 9;
// An order can be written a moment after the page last asked; the page drops the ones it already has.
const OVERLAP = 5_000;
const CURRENCY = /^[A-Z]{3}$/;

/** The line for one paid card payment, or null when it isn't one worth showing. `intent` is Stripe's own object. */
export function saleOf({ shopId, intent, practice = false, at }) {
  const cents = intent?.amount_received ?? intent?.amount;
  const currency = String(intent?.currency ?? "").toUpperCase();
  if (!intent?.id || !Number.isInteger(cents) || cents <= 0 || !CURRENCY.test(currency)) return null;
  return { id: `${shopId}_${intent.id}`.replace(/[^0-9A-Za-z_-]/g, "_"), shopId, at, cents, currency, ...(practice ? { practice: true } : {}) };
}

// The same two signs as the shop's own page (shopStory.js): its pages don't open, or its main web address broke.
const isDown = (row) => row.health?.checks?.pages?.ok === false || (row.domains ?? []).some((d) => d?.brokeAt && d.name === mainAddress(row));

export function createLive({ admins, registry, store, now = () => new Date() }) {
  return {
    async read(claims, { midnight, after } = {}) {
      const nowMs = now().getTime();
      adminOf(claims, admins, nowMs);
      const at = new Date(nowMs).toISOString();
      const from = Date.parse(after ?? midnight ?? "");
      if (!Number.isFinite(from) || from > nowMs + OVERLAP) throw new ControlError(400, "Live needs to know when your day started.");
      // Never more than a day and a bit back, whatever is asked (a day is 25 hours when the clocks change).
      const start = Math.max(from - (after ? OVERLAP : 0), nowMs - 25 * 3_600_000);
      const sales = await store.since(new Date(start).toISOString());
      if (after) return { now: at, sales };
      const [rows, before] = await Promise.all([registry.listShops(), store.since(new Date(start - 7 * DAY).toISOString(), new Date(nowMs - 7 * DAY).toISOString())]);
      const shops = rows.filter((row) => row.status !== "deleted" && !row.closure && (PLANS[row.plan] ?? { shop: true }).shop);
      return {
        now: at, sales,
        lastWeek: before.filter((sale) => !sale.practice).length,
        shops: shops.map((row) => ({ shopId: row.shopId, name: row.pressName ?? row.shopId, website: row.website ?? null, live: row.status === "live", down: isDown(row), testShop: row.testShop === true })),
      };
    },
  };
}

export const liveRoutes = (live) => ({ "POST /api/control/live": (claims, request) => live.read(claims, request.body && typeof request.body === "object" ? request.body : {}) });
