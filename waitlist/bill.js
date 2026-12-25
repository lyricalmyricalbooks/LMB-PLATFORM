// What a month of a shop costs, worked out from things an owner knows (visits, orders, things for sale, newsletters).
// One formula for everything that quotes a price: the pricing page's calculator, the example shops and the posts
// (services/billing/runningCost.js reads the prices from here). Real bills never use it: they split Google's own invoice.
// Plain ES module with no imports, so the page loads it as is.
//
// Google's list prices, read 25 December 2026 (cloud.google.com/firestore/pricing, /run/pricing, /storage/pricing and
// firebase.google.com/pricing), in US dollars, for Montréal, where every shop's data and server are (setup/steps.js REGION):
//   records looked up $0.033 per 100,000, saved $0.099, deleted $0.011, kept $0.165 a GB a month
//   files kept $0.023 a GB a month; pages and photos sent $0.15 a GB; $0.40 per million server calls
//   server time $0.0000336 a processor-second and $0.0000035 a GB-second. A shop's server has one processor and a quarter
//   of a GB (services/usage/meters.js MEMORY_GB), so a GB-second of ours carries four processor-seconds.
// `emails` isn't Google's: it is a share of the mailbox that sends them, in Canadian dollars.

/** Canadian dollars to one US dollar: Bank of Canada, 24 December 2026. */
export const CAD_PER_USD = 1.4339;
const USD = Object.freeze({
  reads: 0.033 / 1e5, writes: 0.099 / 1e5, deletes: 0.011 / 1e5, firestoreGb: 0.165, storageGb: 0.023, egressGb: 0.15,
  invocations: 0.4 / 1e6, computeGbSeconds: 4 * 0.0000336 + 0.0000035, emails: 0.0006 / CAD_PER_USD,
});
const priced = (rate) => Object.freeze(Object.fromEntries(Object.entries(USD).map(([kind, dollars]) => [kind, dollars * rate * 1e6])));

/** What one of each costs, in millionths of a dollar, in each currency a shop is billed in. */
export const MICROS = Object.freeze({ CAD: priced(CAD_PER_USD), USD: priced(1) });

const whole = (n) => (Number.isFinite(n) && n > 0 ? n : 0);

/**
 * A month's use for a shop like this. Sizes are on the careful side: four pages of our test shops sent 1 to 1.7 MB
 * (measured 25 December 2026, nothing kept from an earlier visit), and a visit counts as 3 MB for shops with bigger photos.
 */
export function monthUse({ visits = 0, orders = 0, products = 0, newsletters = 0 } = {}) {
  const [v, o, p, n] = [visits, orders, products, newsletters].map(whole);
  return {
    reads: v * 300 + o * 200, writes: v * 25 + o * 150, deletes: v * 2, firestoreGb: v * 1e-4, storageGb: p * 0.0075, egressGb: v * 0.003,
    // A shop's own housekeeping runs every five minutes, visited or not.
    invocations: 8_640 + v * 10 + o * 20, computeGbSeconds: 200 + v * 0.5 + o * 2, emails: o * 4 + n,
  };
}

/** The bill's rows and the uses each one adds up, in the order they are shown. */
export const PARTS = Object.freeze([
  ["visitors", ["egressGb"]], ["records", ["reads", "writes", "deletes", "firestoreGb"]], ["upkeep", ["invocations", "computeGbSeconds"]],
  ["emails", ["emails"]], ["photos", ["storageGb"]],
]);

/** A month's use as cents: { cents, parts: { visitors, records, upkeep, emails, photos } }. The parts add up to `cents` exactly. */
export function useCost(use, currency = "CAD") {
  const prices = MICROS[currency];
  const exact = PARTS.map(([id, kinds]) => [id, kinds.reduce((sum, kind) => sum + whole(use?.[kind]) * prices[kind], 0) / 10_000]);
  const cents = Math.round(exact.reduce((sum, [, c]) => sum + c, 0));
  const parts = Object.fromEntries(exact.map(([id, c]) => [id, Math.floor(c)]));
  let left = cents - Object.values(parts).reduce((sum, c) => sum + c, 0);
  for (const [id] of [...exact].sort((a, b) => (b[1] % 1) - (a[1] % 1))) if (left-- > 0) parts[id] += 1;
  return { cents, parts };
}

/** The three example months: what they are, never a real shop's. */
export const MONTHS = Object.freeze({
  quiet: Object.freeze({ visits: 500, orders: 10, products: 30, newsletters: 0 }),
  typical: Object.freeze({ visits: 2_000, orders: 40, products: 100, newsletters: 300 }),
  busy: Object.freeze({ visits: 15_000, orders: 300, products: 300, newsletters: 1_800 }),
});
