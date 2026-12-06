// The full US sales tax rate for one address (Sales tax plan, step 2: "the rate for the buyer's street address"):
//
// - the 24 Streamlined states from their own free rate and boundary files, which the platform turns into one small file
//   per ZIP code and publishes on its site every month (services/tax-rates). A ZIP code split between places with no
//   street match asks the Census geocoder (free, no key) which county and city the address is in;
// - California from the state's own free address lookup (CDTFA);
// - every other state: none here, so the order keeps the statewide rate (Settings › Sales tax says which states those are).
//
// Never throws: when a lookup can't be reached the order keeps the statewide rate and the reason is logged. Files are kept
// in memory for 12 hours, answers for an address for an hour, so a busy checkout asks each source once.
const { localRate, needsPlace, localTaxPlace, usStateCode } = require("./shared/usLocalTax");

const DEFAULT_BASE = "https://lmb-platform-prod.web.app/tax-rates";
const FILE_TTL = 12 * 60 * 60 * 1000;
const ANSWER_TTL = 60 * 60 * 1000;
const TIMEOUT = 4000;

function createUsLocalRates({ fetch = globalThis.fetch, base = process.env.PLATFORM_TAX_RATES_URL || DEFAULT_BASE, now = () => Date.now(), log = console } = {}) {
  // The shop's tests run with US_LOCAL_TAX=off (vite.config.ts) unless a test passes its own fetch.
  const offInTests = process.env.US_LOCAL_TAX === "off" && fetch === globalThis.fetch;
  const files = new Map();
  const answers = new Map();
  const remembered = (map, key, ttl, make) => {
    const hit = map.get(key);
    if (hit && now() - hit.at < ttl) return hit.value;
    const value = make().catch((err) => { map.delete(key); throw err; });
    map.set(key, { at: now(), value });
    if (map.size > 2000) map.delete(map.keys().next().value);
    return value;
  };
  const getJson = async (url) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return res.json();
  };
  const file = (path) => remembered(files, path, FILE_TTL, () => getJson(`${base.replace(/\/+$/, "")}/${path}`));

  /** County and city codes from the Census geocoder, or null. */
  async function censusPlace(address, state) {
    const q = new URLSearchParams({ street: address.street || address.line1 || address.address || "", city: address.city || "", state, zip: String(address.zip || address.postalCode || "").slice(0, 5), benchmark: "Public_AR_Current", vintage: "Current_Current", layers: "Counties,Incorporated Places", format: "json" });
    const data = await getJson(`https://geocoding.geo.census.gov/geocoder/geographies/address?${q}`);
    const geo = data?.result?.addressMatches?.[0]?.geographies;
    if (!geo) return null;
    return { county: geo.Counties?.[0]?.COUNTY || undefined, city: geo["Incorporated Places"]?.[0]?.PLACE || undefined };
  }

  async function streamlined(address, state, away, at) {
    const index = await file("us/index.json");
    if (!index?.states?.[state]) return null;
    const zip5 = String(address.zip || address.postalCode || "").trim().slice(0, 5);
    if (!/^\d{5}$/.test(zip5)) return null;
    const [rates, zip] = await Promise.all([file(`us/${state}/rates.json`), file(`us/${state}/z/${zip5}.json`)]);
    if (!rates || !zip) return null;
    let place = null;
    if (needsPlace(address, zip, at)) place = await censusPlace(address, state).catch((err) => { log.warn(`Census lookup failed: ${err.message}`); return null; });
    const found = localRate(address, zip, rates, { at, away, place });
    return found && { ...found, source: "state-files", asOf: rates.asOf || null };
  }

  async function california(address) {
    const q = new URLSearchParams({ address: address.street || address.line1 || address.address || "", city: address.city || "", zip: String(address.zip || address.postalCode || "").slice(0, 5) });
    const data = await getJson(`https://services.maps.cdtfa.ca.gov/api/taxrate/GetRateByAddress?${q}`);
    const info = data?.taxRateInfo?.[0];
    const rate = Number(info?.rate);
    if (!(rate > 0)) return null;
    const title = (word) => String(word || "").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    const total = Math.round(rate * 1000000) / 10000;
    const parts = [{ key: "state", name: "CA", rate: 7.25 }];
    if (total > 7.25) parts.push({ key: info.city ? "p:ca" : "c:ca", name: title(info.city || info.county), rate: Math.round((total - 7.25) * 10000) / 10000 });
    return { rate: total, food: 0, parts, how: "street", source: "california" };
  }

  /**
   * The full rate for an order going to `buyer`, sold by a shop at `shop` (Settings › General › Location). Null when the
   * address is outside the US, or no source covers it (the order keeps the statewide rate).
   */
  async function rateFor(buyer, shop, at = new Date(now())) {
    if (offInTests) return null;
    const where = localTaxPlace(buyer || {}, shop);
    if (!where) return null;
    const { address, state, away } = where;
    const key = JSON.stringify([state, away, address.street || address.line1 || "", address.city || "", address.zip || address.postalCode || "", at.toISOString().slice(0, 10)]).toUpperCase();
    try {
      return await remembered(answers, key, ANSWER_TTL, () => (state === "CA" ? california(address) : streamlined(address, state, away, at)));
    } catch (err) {
      log.warn(`Local sales tax for ${state} unavailable, using the statewide rate: ${err.message}`);
      return null;
    }
  }

  return { rateFor, usStateCode };
}

module.exports = { createUsLocalRates, DEFAULT_BASE };
