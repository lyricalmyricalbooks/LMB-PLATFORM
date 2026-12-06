// The US sales tax rate for one address, from the states' own free files (Sales tax plan, step 2: "the rate for the
// buyer's street address"). The platform turns the Streamlined states' rate and boundary files into one small file per
// ZIP code and one rate file per state (services/tax-rates); this reads them. Pure: the server (functions/usLocalRates.js)
// and the till fetch the files and pass them in.
//
// Matching follows the files' own order: an address range on the right street, then a ZIP+4 range, then the ZIP code's
// own line. A ZIP code split between places with no street match asks `place` (the county and city the Census
// geocoder put the address in) to choose; with no answer it takes the highest rate of the places the ZIP code covers and
// says it guessed, so a shop never charges too little.
import { regionsFor } from "./postalRegion";
import { US_ORIGIN_STATES } from "./salesTaxSetup";

/**
 * One ZIP code's lines (services/tax-rates/sst.js `boundaryReader`). `u`: every address in it is in these places.
 * Otherwise `sets` lists the groups of places and each line points at one: `z` [set, first?, last?] for the whole ZIP code,
 * `p` [low, high, set, first?, last?] for ZIP+4 ranges, `a` street -> [low, high, parity, set, first?, last?] for house
 * numbers. A missing or 0 first day means already in force, a missing or 0 last day means no end.
 */
export type ZipFile = {
  u?: string[];
  sets?: string[][];
  z?: number[][];
  p?: number[][];
  a?: Record<string, Array<Array<number | string>>>;
};
/** One state's rates: key -> [[first day, last day, rate, rate from away, food, food from away]] (YYYYMMDD, fractions). */
export type StateRates = { state: string; asOf?: string; rates: Record<string, Array<[number, number, number, number, number, number]>>; names?: Record<string, string> };
export type UsAddress = { street?: string; line1?: string; address?: string; city?: string; state?: string; zip?: string; postalCode?: string };
export type LocalPart = { key: string; name: string; rate: number };
/** `rate` and each part's rate are percents (7.25 for 7.25%). `how`: what the match rested on. */
export type LocalRate = { rate: number; food: number; parts: LocalPart[]; how: "street" | "zip4" | "zip" | "place" | "highest" };

const SUFFIX: Record<string, string> = {
  STREET: "ST", STR: "ST", AVENUE: "AVE", AV: "AVE", AVEN: "AVE", ROAD: "RD", DRIVE: "DR", DRV: "DR", BOULEVARD: "BLVD", BOUL: "BLVD",
  LANE: "LN", COURT: "CT", PLACE: "PL", CIRCLE: "CIR", HIGHWAY: "HWY", HIWAY: "HWY", PARKWAY: "PKWY", PKY: "PKWY", TERRACE: "TER",
  TRAIL: "TRL", WAY: "WAY", SQUARE: "SQ", PIKE: "PIKE", ALLEY: "ALY", CROSSING: "XING", EXPRESSWAY: "EXPY", FREEWAY: "FWY",
  POINT: "PT", RIDGE: "RDG", ROUTE: "RTE", RUN: "RUN", LOOP: "LOOP", PLAZA: "PLZ", PATH: "PATH", COVE: "CV", GROVE: "GRV",
  HILL: "HL", HOLLOW: "HOLW", MEADOW: "MDW", MEADOWS: "MDWS", PARK: "PARK", TURNPIKE: "TPKE", VIEW: "VW", WALK: "WALK",
};
const DIRECTION: Record<string, string> = { NORTH: "N", SOUTH: "S", EAST: "E", WEST: "W", NORTHEAST: "NE", NORTHWEST: "NW", SOUTHEAST: "SE", SOUTHWEST: "SW" };
const DIRS = new Set(Object.values(DIRECTION));
const SUFFIXES = new Set(Object.values(SUFFIX));
const UNIT = /\b(APT|APARTMENT|UNIT|STE|SUITE|FL|FLOOR|RM|ROOM|BLDG|LOT|#)\b.*$|#.*$/;

/** The house number and the street in the files' spelling: "123 North Main Street, Apt 4" -> { number: 123, street: "N MAIN ST" }. */
export function streetKey(line: string | undefined): { number: number | null; street: string } {
  const text = String(line || "").toUpperCase().replace(/\./g, "").replace(/,/g, " ").replace(UNIT, "").replace(/\s+/g, " ").trim();
  const m = /^(\d+)[A-Z]?(?:-\d+)?\s+(.*)$/.exec(text);
  const words = (m ? m[2] : text).split(" ").filter(Boolean)
    .map((w, i, all) => (DIRECTION[w] && (i === 0 || i === all.length - 1) ? DIRECTION[w] : i > 0 && SUFFIX[w] ? SUFFIX[w] : w));
  return { number: m ? Number(m[1]) : null, street: words.join(" ") };
}

/** The street without its directions and type ("N MAIN ST" -> "MAIN"), for a second, looser match. */
const coreOf = (street: string) => {
  const words = street.split(" ").filter(Boolean);
  while (words.length > 1 && DIRS.has(words[0])) words.shift();
  while (words.length > 1 && (DIRS.has(words[words.length - 1]) || SUFFIXES.has(words[words.length - 1]))) words.pop();
  return words.join(" ");
};

const today = (at: Date) => Number(at.toISOString().slice(0, 10).replace(/-/g, ""));
const live = (first: unknown, last: unknown, d: number) => (Number(first) || 0) <= d && (!Number(last) || d <= Number(last));
const parityOk = (parity: string, n: number) => parity === "B" || (parity === "O" ? n % 2 === 1 : parity === "E" ? n % 2 === 0 : true);

/** The rate line in force on day `d` for one key, or null. */
function rateAt(rates: StateRates["rates"], key: string, d: number) {
  return (rates[key] || []).find((r) => live(r[0], r[1], d)) || null;
}

const NAME_OF: Record<string, string> = { c: "County", p: "City", s: "Local district" };

/** A set of places as rate parts, state first, with the rate a shop in another state (`away`) or the same state charges. */
export function partsOf(keys: string[], file: StateRates, at: Date, away: boolean): { rate: number; food: number; parts: LocalPart[] } {
  const d = today(at);
  const parts: LocalPart[] = [];
  let food = 0;
  for (const key of ["state", ...keys]) {
    const line = rateAt(file.rates, key, d);
    if (!line) continue;
    const rate = away ? line[3] : line[2];
    food += away ? line[5] : line[4];
    if (!rate) continue;
    parts.push({ key, name: file.names?.[key] || (key === "state" ? file.state : `${NAME_OF[key[0]] || "Local"} ${key.slice(2)}`), rate: round(rate * 100) });
  }
  return { rate: round(parts.reduce((s, p) => s + p.rate, 0)), food: round(food * 100), parts };
}

const round = (n: number) => Math.round(n * 10000) / 10000;

/** The places of every line in a ZIP code that is in force on day `d`. */
function setsLive(zip: ZipFile, d: number): number[] {
  const ids = new Set<number>();
  for (const r of zip.z || []) if (live(r[1], r[2], d)) ids.add(r[0]);
  for (const r of zip.p || []) if (live(r[3], r[4], d)) ids.add(r[2]);
  for (const rows of Object.values(zip.a || {})) for (const r of rows) if (live(r[4], r[5], d)) ids.add(Number(r[3]));
  return [...ids];
}

/**
 * The rate for `address` from its ZIP code's file and the state's rates. `place`: the county (3-digit) and city (5-digit)
 * codes from the Census geocoder, only needed when the ZIP code is split and no street matched. `away`: the shop is in
 * another state (some states charge those sales a different rate).
 */
export function localRate(address: UsAddress, zip: ZipFile, file: StateRates, { at = new Date(), away = true, place = null }: { at?: Date; away?: boolean; place?: { county?: string; city?: string } | null } = {}): LocalRate | null {
  if (zip.u) return { ...partsOf(zip.u, file, at, away), how: "zip" };
  const sets = zip.sets || [];
  const d = today(at);
  const pick = (set: number, how: LocalRate["how"]): LocalRate => ({ ...partsOf(sets[set] || [], file, at, away), how });
  const { number, street } = streetKey(address.street ?? address.line1 ?? address.address);
  if (number != null && street) {
    const fits = (rows: Array<Array<number | string>> = []) => rows.find((r) => live(r[4], r[5], d) && number >= Number(r[0]) && number <= Number(r[1]) && parityOk(String(r[2]), number));
    const streets = zip.a || {};
    let hit = fits(streets[street]);
    if (!hit) {
      const core = coreOf(street);
      for (const name of Object.keys(streets)) if (coreOf(name) === core && (hit = fits(streets[name]))) break;
    }
    if (hit) return pick(Number(hit[3]), "street");
  }
  const plus4 = /^\d{5}-?(\d{4})$/.exec(String(address.zip ?? address.postalCode ?? "").trim())?.[1];
  if (plus4) {
    const ext = Number(plus4);
    const hit = (zip.p || []).find((r) => live(r[3], r[4], d) && ext >= r[0] && ext <= r[1]);
    if (hit) return pick(hit[2], "zip4");
  }
  const candidates = setsLive(zip, d);
  if (!candidates.length) return null;
  if (candidates.length === 1) return pick(candidates[0], "zip");
  if (place?.county || place?.city) {
    const fits = candidates.filter((id) => {
      const keys = sets[id] || [];
      const county = keys.find((k) => k.startsWith("c:"));
      const city = keys.find((k) => k.startsWith("p:"));
      return (!place.county || !county || county === `c:${place.county}`) && (place.city ? city === `p:${place.city}` : !city);
    });
    if (fits.length) return highest(fits.map((id) => pick(id, "place")));
  }
  return highest(candidates.map((id) => pick(id, "highest")));
}

const highest = (list: LocalRate[]) => list.reduce((a, b) => (b.rate > a.rate ? b : a));

/** True when the ZIP code's places differ and the street didn't settle it, so the Census geocoder can help. */
export function needsPlace(address: UsAddress, zip: ZipFile, at = new Date()): boolean {
  if (zip.u) return false;
  const first = localRate(address, zip, { state: "", rates: {} }, { at });
  return !first || first.how === "highest";
}

/** States whose full rate checkout finds for each address: the Streamlined states' files and California's lookup. */
export const US_LOCAL_COVERED = new Set(["AR", "GA", "IA", "KS", "MN", "NE", "NV", "NC", "ND", "OH", "OK", "SD", "TN", "UT", "VT", "WA", "WV", "WI", "WY", "CA"]);
/** States with one rate everywhere (no city or county sales tax), so the state rate is the full rate. */
export const US_NO_LOCAL = new Set(["CT", "DC", "DE", "IN", "KY", "ME", "MD", "MA", "MI", "MT", "NH", "NJ", "OR", "RI"]);

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
const isUs = (c: unknown) => ["us", "usa", "united states", "united states of america"].includes(norm(c));

/** "Washington" or "wa" -> "WA"; "" when it isn't a state. */
export function usStateCode(state: unknown): string {
  const text = String(state ?? "").trim();
  const list = regionsFor("United States") || [];
  if (/^[A-Za-z]{2}$/.test(text)) return list.some(([code]) => code === text.toUpperCase()) ? text.toUpperCase() : "";
  return list.find(([, name]) => norm(name) === norm(text))?.[0] || "";
}

/**
 * Where an order's local tax is worked out (plan step 2): the buyer's address, except in the states that tax a sale at the
 * seller's address when both are in the state (`US_ORIGIN_STATES`). `away`: the shop is in another state. Null for an
 * address outside the US.
 */
export function localTaxPlace(buyer: UsAddress & { country?: string }, shop: (UsAddress & { country?: string }) | null | undefined): { address: UsAddress; state: string; away: boolean } | null {
  if (!isUs(buyer?.country)) return null;
  const state = usStateCode(buyer.state);
  if (!state) return null;
  const shopState = shop && isUs(shop.country) ? usStateCode(shop.state) : "";
  const away = shopState !== state;
  if (!away && US_ORIGIN_STATES.has(state) && (shop?.zip || shop?.postalCode)) return { address: shop as UsAddress, state, away };
  return { address: buyer, state, away };
}

type RateRow = { country?: string; region?: string; rate?: string | number; kinds?: string[]; auto?: boolean; place?: string; localParts?: LocalPart[] };

/**
 * The shop's rates with the state's own rate made up to the address's full rate (state, county, city and districts), so
 * the order's tax, its lines in the books ("Sales tax Washington") and the returns by state all stay as they were. Only
 * rates the Sales tax questions made (`auto`) change: a rate the owner set by hand stays theirs. `place` names the city
 * or county for "Why this tax?".
 */
export function ratesWithLocal<R extends RateRow>(rates: R[], state: string, local: LocalRate | null): R[] {
  if (!local || !(local.rate > 0)) return rates;
  const city = local.parts.find((p) => p.key.startsWith("p:"))?.name;
  const county = local.parts.find((p) => p.key.startsWith("c:"))?.name;
  return rates.map((r) => {
    if (!r.auto || !isUs(r.country) || usStateCode(r.region) !== state || (Array.isArray(r.kinds) && r.kinds.length)) return r;
    return { ...r, rate: String(local.rate), place: [city || county, r.region].filter(Boolean).join(", "), localParts: local.parts };
  });
}
