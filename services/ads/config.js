// The ads service's one setting of its own: which places a shop may make ads in. **Off unless a place is named in
// ADS_PLACES** (each company says yes to Colophon making ads separately from its product lists: docs/social-approvals.md).
//
//   ADS_PLACES   names from PLACES with commas between, e.g. "google,reddit". Empty: no shop can make an ad
//
// A named place also needs its own connection switched on: Google its Ads tick box (google/config.js GOOGLE_ADS_ACCESS),
// every other place its keys (services/social/config.js).
export const PLACES = Object.freeze(["google", "meta", "tiktok", "pinterest", "snapchat", "reddit"]);
export const PLACE_NAMES = Object.freeze({ google: "Google", meta: "Facebook & Instagram", tiktok: "TikTok", pinterest: "Pinterest", snapchat: "Snapchat", reddit: "Reddit" });

export function readAdsConfig(env = {}) {
  const named = String(env.ADS_PLACES ?? "").split(",").map((p) => p.trim().toLowerCase()).filter(Boolean);
  const unknown = named.filter((p) => !PLACES.includes(p));
  if (unknown.length) throw new Error(`ADS_PLACES has a place that isn't known: ${unknown.join(", ")}`);
  return Object.freeze({ places: Object.freeze(PLACES.filter((p) => named.includes(p))) });
}
