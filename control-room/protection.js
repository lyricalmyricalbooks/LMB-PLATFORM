// Protection (legal protection plan, part 7, 8 December 2026): one tile on Today with four counts, each opening its
// list. Shops on older terms, shops whose website doesn't say who sells, products to look at (the weekly can't-be-sold
// check) and open problems (incidents still open, and cards paid with the order still unpaid). Pure, except
// `protectionSummary`, which only reads what it is given.

import { termsStanding } from "../terms/agreeing.js";
import { shopEnded } from "./closure.js";

/** What a shop's website needs so shoppers know who they buy from: the words the control room shows for each gap. */
export const SELLER_PARTS = Object.freeze([
  { key: "name", words: "business name", has: (s) => clean(s?.info?.legalName) || clean(s?.info?.name) },
  { key: "address", words: "street address", has: (s) => clean(s?.location?.street) && clean(s?.location?.city) },
  { key: "contact", words: "email or phone", has: (s) => clean(s?.info?.email) || clean(s?.location?.phone) },
]);

/** A paid-but-no-order list older than this is last week's news, not an open problem. */
export const PAID_NO_ORDER_DAYS = 2;

const clean = (v) => (typeof v === "string" ? v.trim() : "");
const DAY = 24 * 60 * 60 * 1000;

/** The seller details a shop's settings are missing (keys of SELLER_PARTS), in order; [] when all are there. */
export function sellerGaps(settings) {
  return SELLER_PARTS.filter((p) => !p.has(settings ?? {})).map((p) => p.key);
}

/** The words for a list of gaps: "street address and email or phone". */
export function gapWords(keys = []) {
  const words = keys.map((k) => SELLER_PARTS.find((p) => p.key === k)?.words ?? k);
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0] ?? "";
}

/** The shops that count: open to shoppers, not a test shop, not closing. */
export const counted = (row) => row?.status === "live" && row.testShop !== true && !row.closure;

/**
 * The four lists behind the tile. `signupOf(shopId)` reads a shop's sign-up row (terms agreed at sign-up);
 * `incidents` is readIncidents' answer. Each list holds only what its row in the control room shows.
 */
export async function protectionSummary({ rows = [], signupOf = async () => null, incidents = { active: [] }, now = () => new Date() }) {
  const shops = rows.filter(counted);
  // A shop whose plan ended sells nothing, so there is nothing to fix on it. A card it took before that still counts.
  const selling = shops.filter((row) => !shopEnded(row));
  const nowMs = now().getTime();
  const name = (row) => row.pressName ?? row.shopId;
  const olderTerms = [];
  for (const row of selling) {
    const standing = termsStanding({ signup: await signupOf(row.shopId).catch(() => null), shop: row });
    if (!standing.agreed) olderTerms.push({ shopId: row.shopId, pressName: name(row), agreed: standing.earlier });
  }
  const sellerMissing = selling
    .filter((row) => Array.isArray(row.sellerCheck?.missing) && row.sellerCheck.missing.length)
    .map((row) => ({ shopId: row.shopId, pressName: name(row), missing: row.sellerCheck.missing, words: gapWords(row.sellerCheck.missing), at: row.sellerCheck.at ?? null }));
  const products = selling
    .filter((row) => (row.bannedScan?.flags ?? []).length)
    .map((row) => ({ shopId: row.shopId, pressName: name(row), count: row.bannedScan.flags.length, titles: row.bannedScan.flags.slice(0, 3).map((f) => f.title) }));
  const failedChecks = shops.filter(row => row.plan !== "stockroom" && row.paymentCheckFailedAt &&
    (!row.paidNoOrder?.at || Date.parse(row.paymentCheckFailedAt) > Date.parse(row.paidNoOrder.at)))
    .map(row => ({ kind: "payment-check", shopId: row.shopId, pressName: name(row), at: row.paymentCheckFailedAt }));
  const paidNoOrder = shops
    .filter((row) => row.paidNoOrder?.count > 0 && nowMs - Date.parse(row.paidNoOrder.at ?? "") <= PAID_NO_ORDER_DAYS * DAY)
    .map((row) => ({ kind: "paid", shopId: row.shopId, pressName: name(row), count: row.paidNoOrder.count, at: row.paidNoOrder.at }));
  const open = (incidents?.active ?? []).map((i) => ({ kind: "incident", id: i.id, title: i.title, severity: i.severity, state: i.state, at: i.openedAt ?? null }));
  const byName = (a, b) => String(a.pressName).localeCompare(String(b.pressName));
  return {
    olderTerms: olderTerms.sort(byName),
    sellerMissing: sellerMissing.sort(byName),
    products: products.sort((a, b) => b.count - a.count || byName(a, b)),
    problems: [...open, ...failedChecks.sort(byName), ...paidNoOrder.sort(byName)],
    // How many products wait, across shops (the tile's figure; the list is by shop).
    productCount: products.reduce((sum, p) => sum + p.count, 0),
  };
}
