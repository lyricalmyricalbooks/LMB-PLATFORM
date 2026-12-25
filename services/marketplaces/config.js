// The marketplaces service's settings. **Off unless a place is named in MARKETPLACE_PLACES.** A named place also needs its
// own connection switched on (its keys, services/social/config.js; docs/marketplaces.md has the steps).
//
//   MARKETPLACE_PLACES        names from PLACES with commas between, e.g. "ebay,amazon". Empty: no shop can list anywhere
//   EBAY_NOTICE_TOKEN         32 to 80 letters, digits, _ or -, typed the same into eBay's developer page: proves to eBay
//                             that this address is ours when it tells us a member closed their account (notices.js)
export const PLACES = Object.freeze(["ebay", "amazon"]);
export const PLACE_NAMES = Object.freeze({ ebay: "eBay", amazon: "Amazon" });

/** The secret the platform's server reads (server/deploy.js); the server starts without it. */
export const MARKETPLACE_SECRETS = Object.freeze([{ env: "EBAY_NOTICE_TOKEN", secret: "ebay-notice-token", api: true, jobs: false }]);

export function readMarketplacesConfig(env = {}) {
  const named = String(env.MARKETPLACE_PLACES ?? "").split(",").map((p) => p.trim().toLowerCase()).filter(Boolean);
  const unknown = named.filter((p) => !PLACES.includes(p));
  if (unknown.length) throw new Error(`MARKETPLACE_PLACES has a place that isn't known: ${unknown.join(", ")}`);
  const noticeToken = String(env.EBAY_NOTICE_TOKEN ?? "").trim();
  if (noticeToken && !/^[A-Za-z0-9_-]{32,80}$/.test(noticeToken)) throw new Error("EBAY_NOTICE_TOKEN must be 32 to 80 letters, digits, _ or -");
  const base = String(env.PLATFORM_URL ?? "").trim().replace(/\/+$/, "");
  return Object.freeze({
    places: Object.freeze(PLACES.filter((p) => named.includes(p))),
    noticeToken: noticeToken || null,
    noticeUrl: /^https:\/\//.test(base) ? `${base}/api/marketplaces/ebay/closed-accounts` : null,
  });
}
