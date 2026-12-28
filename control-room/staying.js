// Do shops stay? (Marketing, 28 December 2026): of the shops that joined each month, how many are still here one month
// on, two months on and so forth. Read from the registry, so nothing is counted ahead of time or kept anywhere.
//
//   GET /api/control/staying  { after: { months, stayed, of, firstOn }, sold: { of, stayed }, neverSold, leaving: { month, count, of, trial } | null,
//                               ending: [shopIds on a trial], months: [{ month: "2026-07", joined, here: [3, 3, 2] }] }
//
// Here means paying, on a trial or taking a season's break (it pays a little and has a day it is back). A shop has left from the day it was paused or closed; one that pays again counts as
// never having left. Test shops, shops you closed yourself and shops that were never finished don't count.
import { adminOf } from "./controlRoom.js";
import { dayKey } from "./incomeHistory.js";

const DAY = 86_400_000;
export const AFTER = 3;
export const COLUMNS = 5;
const ROWS = 12;
/** A shop that goes within this many days of its trial's last day went because the trial ended: the pause takes a few. */
const TRIAL_SLACK = 10;
const at = (value) => { const ms = Date.parse(value ?? ""); return Number.isFinite(ms) ? ms : null; };

/** The same day `n` months later; the last day of the month where there is no such day. */
export function monthsLater(ms, n) {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}
const monthNumber = (key) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1;
const monthKey = (number) => `${Math.floor(number / 12)}-${String((number % 12) + 1).padStart(2, "0")}`;

/** When a shop left, or null while it is here. One that is gone with no date on it left when its plan last changed. */
export function leftAt(row) {
  const { closing } = row;
  const gone = ["paused", "closed", "deleted"].includes(closing?.stage) || ["paused", "closed"].includes(row.billing?.access) || row.status === "deleted";
  const resting = row.billing?.seasonPause && row.billing.access === "paused" && !["closed", "deleted"].includes(closing?.stage);
  if (!gone || resting) return null;
  return [closing?.pausedAt, closing?.closedAt, closing?.deletedAt, row.billing?.endsAt, row.billing?.currentPeriodEnd].map(at).find((ms) => ms !== null) ?? at(row.createdAt);
}

/** Everything the page shows, from the registry's rows. Pure. */
export function stayingOf(rows, now) {
  const nowMs = now.getTime();
  const shops = rows.filter((row) => row.testShop !== true && row.status !== "abandoned" && !row.closure && at(row.createdAt) !== null && (row.billing || row.status === "live" || row.status === "deleted"))
    .map((row) => {
      const joined = at(row.createdAt);
      const gone = leftAt(row);
      const sold = at(row.sales?.firstOrderOn);
      return { id: row.shopId, joined, left: gone === null ? null : Math.max(joined, Math.min(gone, nowMs)), sold, trialing: gone === null && row.billing?.status === "trialing",
        atTrialEnd: gone !== null && at(row.billing?.trialEnd) !== null && gone >= at(row.billing.trialEnd) - DAY && gone <= at(row.billing.trialEnd) + TRIAL_SLACK * DAY };
    });
  const stayedFor = (shop, months) => shop.left === null || shop.left > monthsLater(shop.joined, months);
  const old = shops.filter((shop) => monthsLater(shop.joined, AFTER) <= nowMs);
  const soldEarly = old.filter((shop) => shop.sold !== null && shop.sold - shop.joined <= 15 * DAY);
  const wentEarly = old.filter((shop) => !stayedFor(shop, AFTER));

  const gone = shops.filter((shop) => shop.left !== null);
  const nth = (shop) => { let n = 1; while (monthsLater(shop.joined, n) < shop.left) n += 1; return n; };
  const tally = new Map();
  for (const shop of gone) tally.set(nth(shop), [...(tally.get(nth(shop)) ?? []), shop]);
  const [most] = [...tally].sort((a, b) => b[1].length - a[1].length || a[0] - b[0]);

  const thisMonth = monthNumber(dayKey(now));
  const byMonth = new Map();
  for (const shop of shops) { const key = monthNumber(dayKey(new Date(shop.joined))); byMonth.set(key, [...(byMonth.get(key) ?? []), shop]); }
  // The last twelve months, from the first of them that had a shop join.
  const first = Math.min(thisMonth, ...[...byMonth.keys()].filter((m) => m > thisMonth - ROWS));
  const months = [];
  for (let m = first; m <= thisMonth; m += 1) {
    const list = byMonth.get(m) ?? [];
    months.push({ month: monthKey(m), joined: list.length, here: list.length ? Array.from({ length: Math.min(COLUMNS, thisMonth - m) }, (_, i) => list.filter((shop) => stayedFor(shop, i + 1)).length) : [] });
  }
  const next = shops.filter((shop) => shop.left === null).map((shop) => monthsLater(shop.joined, AFTER)).filter((ms) => ms > nowMs).sort((a, b) => a - b)[0];
  return {
    shops: shops.length,
    after: { months: AFTER, stayed: old.length - wentEarly.length, of: old.length, firstOn: !old.length && next ? new Date(next).toISOString() : null },
    sold: { of: soldEarly.length, stayed: soldEarly.filter((shop) => stayedFor(shop, AFTER)).length },
    went: { of: wentEarly.length, neverSold: wentEarly.filter((shop) => shop.sold === null).length },
    leaving: most ? { month: most[0], count: most[1].length, of: gone.length, trial: most[0] === 1 && most[1].filter((shop) => shop.atTrialEnd).length * 2 > gone.length } : null,
    ending: shops.filter((shop) => shop.trialing).map((shop) => shop.id),
    months,
  };
}

export function createStaying({ admins, registry, now = () => new Date() }) {
  return {
    async read(claims) {
      adminOf(claims, admins, now().getTime());
      return stayingOf(await registry.listShops(), now());
    },
  };
}
export const stayingRoutes = (staying) => ({ "GET /api/control/staying": (claims) => staying.read(claims) });
