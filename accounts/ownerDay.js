import { mainAddress, normalDomain } from "../services/domains/names.js";
import { savedSetup } from "../signup/onboarding.js";
// Read-only summaries for one authorized shop. Never send buyer or appointment records to the switcher.
const LIMIT = 250;
const DAY = 86400000;
export function businessDay(now, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const key = ms => fmt.format(ms);
  const middle = now.getTime();
  const today = key(middle);
  // Find the two local day boundaries independently. The day may be 23 or 25 hours long.
  function boundary(low, high, after) {
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2);
      if (after(mid)) high = mid;
      else low = mid;
    }
    return new Date(high).toISOString();
  }
  return { day: today, from: boundary(middle - 2 * DAY, middle, ms => key(ms) === today),
    until: boundary(middle, middle + 2 * DAY, ms => key(ms) !== today) };
}

// Never imply a missed scan means the inventory is healthy. Allow for daylight saving changes.
export function morningCounts(snapshot, now) {
  const time = Date.parse(snapshot?.asOf);
  if (!Number.isFinite(time) || time > now.getTime() || now.getTime() - time > 26 * 3600000) return null;
  const { stock, shipping } = snapshot;
  const counts = (...values) => values.every(n => Number.isSafeInteger(n) && n >= 0);
  return {
    asOf: new Date(time).toISOString(),
    stock: counts(stock?.low, stock?.out) ? { low: stock.low, out: stock.out } : null,
    shipping: counts(shipping?.unshipped, shipping?.delayed, shipping?.labels)
      ? { unshipped: shipping.unshipped, delayed: shipping.delayed, labels: shipping.labels, limited: shipping.limited === true } : null,
  };
}

// Return only display states. Never serialize processor IDs, DNS records or shop settings.
function operatingStatus(row, settings) {
  const address = mainAddress(row);
  const domain = Array.isArray(row.domains) && row.domains.find(d => normalDomain(d?.name) === address);
  const payments = row.payments;
  const stripe = payments?.provider === "stripe" && Boolean(payments.accountId);
  const square = payments?.provider === "square";
  const schedule = payments?.payoutSchedule?.interval;
  return {
    visibility: !settings ? "unknown" : settings.maintenance?.enabled || settings.maintenanceMode ? "paused"
      : settings.design?.showUnderConstruction ? "building" : "open",
    address: row.shared && !row.freeAddress && !domain ? null : address,
    domain: ["live", "waiting_dns", "conflict", "securing", "missing", "connecting"].includes(domain?.state)
      ? domain.state : "unknown",
    cards: square ? Boolean(payments.locationId)
      : stripe && typeof payments.chargesEnabled === "boolean" ? payments.chargesEnabled : null,
    payouts: stripe && typeof payments.payoutsEnabled === "boolean" ? payments.payoutsEnabled : null,
    schedule: stripe && payments.payoutsEnabled === true && ["manual", "daily", "weekly", "monthly"].includes(schedule)
      ? schedule : null,
  };
}

export async function ownerDay({ shopId, row, shopData, now }) {
  const timeZone = row.timeZone || "America/Toronto";
  const { day, from, until } = businessDay(now, timeZone);
  const currency = row.currency ?? (row.country === "US" ? "USD" : "CAD");
  const result = { timeZone, currency, day, asOf: now.toISOString() };
  async function load(collection, field, end, summarize) {
    try {
      const rows = await shopData.find(shopId, collection, {
        where: [[field, ">=", from], [field, "<", end]], limit: LIMIT + 1,
      });
      if (rows.length > LIMIT) return { state: "large" };
      const real = rows.map(item => item.data).filter(data => data && !data.isTest && !data.sandboxPayment && !data.practice && !data.practiceOrder && data.source !== "import");
      return { state: "ready", ...summarize(real) };
    } catch { return { state: "unavailable" }; }
  }

  const [sales, bookings, requests, setup, settings, morning] = await Promise.all([
    load("orders", "createdAt", new Date(now.getTime() + 1).toISOString(), orders => {
      const paid = orders.filter(o => o.paymentStatus === "paid");
      // Order totals are in the store's base currency. Never sum provider settlement amounts.
      const amounts = paid.map(o => typeof o.total === "number" && Number.isFinite(o.total) && o.total >= 0
        ? Math.round(o.total * 100) : null);
      const gross = amounts.reduce((sum, cents) => sum + cents, 0);
      return {
        paid: paid.length,
        grossCents: amounts.every(Number.isSafeInteger) && Number.isSafeInteger(gross) && ["CAD", "USD"].includes(currency) ? gross : null,
        latest: paid.map(o => o.createdAt).sort().at(-1) ?? null,
      };
    }),
    (async () => {
      try {
        const features = await shopData.get(shopId, "platform/features");
        if (features?.bookings !== true) return null;
      } catch { return { state: "unavailable" }; }
      const schedule = load("bookings", "start", until, rows => {
        const times = rows.filter(b => b.status === "confirmed" && !b.noShow).map(b => b.start).sort();
        return { confirmed: times.length, next: times.find(t => t >= now.toISOString()) ?? null };
      });
      // Requests can be for another day. Only send the count and earliest reply deadline.
      let approvals;
      try {
        const rows = await shopData.find(shopId, "bookings", { where: [["status", "==", "requested"]], limit: 51 });
        if (rows.length > 50) approvals = { state: "large" };
        else {
          const deadlines = rows.map(r => r.data).filter(b => b.status === "requested" && !b.isTest && !b.sandboxPayment && !b.practice && !b.practiceOrder && b.source !== "import")
            .map(b => Date.parse(b.answerBy || b.start)).filter(ms => ms > now.getTime());
          if (deadlines.length) approvals = { state: "ready", count: deadlines.length, answerBy: new Date(Math.min(...deadlines)).toISOString() };
        }
      } catch { approvals = { state: "unavailable" }; }
      return { ...await schedule, ...(approvals && { approvals }) };
    })(),
    (async () => {
      try {
        const open = await shopData.find(shopId, "orders", {
          where: [["customerRequest.status", "==", "open"]], limit: 51,
        });
        if (open.length > 50) return { state: "large" };
        const active = open.filter(({ data }) => !data.archivedAt && !data.isTest && !data.sandboxPayment && !data.practice && !data.practiceOrder && data.source !== "import");
        return { state: "ready", count: active.length, orderId: active.length === 1 ? active[0].id : null };
      } catch { return { state: "unavailable" }; }
    })(),
    (async () => {
      try { return savedSetup(await shopData.get(shopId, "firstWeek/start"), row); }
      catch { return null; }
    })(),
    (async () => {
      try { return await shopData.get(shopId, "settings/website"); }
      catch { return null; }
    })(),
    (async () => {
      try { return morningCounts(await shopData.get(shopId, "systemStatus/ownerMorning"), now); }
      catch { return null; }
    })(),
  ]);
  return { ...result, sales, bookings, requests, setup, morning, status: operatingStatus(row, settings) };
}
