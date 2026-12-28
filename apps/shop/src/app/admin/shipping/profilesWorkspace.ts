// The Shipping › Profiles workspace (Julian's "Shipping Profiles v2" mockup), pure parts: each zone's one price,
// what stops Save, the "Try it" answer and the list of writes Save makes. The workspace keeps every edit as a draft.
import { settleCommas } from "../typedAmount";
import { MONEY_SIGN } from "../moneySign";
import { computeShippingCost, findCountry, matchShippingZone, regionList } from "../../features/site/shippingZones";
import { daysOnly, quoteShipping } from "../../../shared/shippingEngine";
import { isEmpty, picksOf } from "./zonePlaces";

export const GENERAL = "general-profile";
export const isNewId = (id: string) => id.startsWith("new-");

const blank = (v: unknown) => v === null || v === undefined || String(v).trim() === "";
const num = (v: unknown) => Number(settleCommas(String(v ?? "").replace(/[$\s]/g, "")));

/** The zone's price the workspace edits: its first rate. */
export const zoneRate = (zone: any) => (Array.isArray(zone?.rates) && zone.rates[0]) || null;

/** The zone with its first rate changed (a flat rate is made when it has none). */
export function withRate(zone: any, patch: Record<string, unknown>, newId: () => string) {
  const rates = Array.isArray(zone.rates) ? [...zone.rates] : [];
  const first = rates[0] || { id: newId(), name: "Standard shipping", type: "flat", enabled: true, base: "", additional: 0, deliveryDays: "", minPrice: null, maxPrice: null };
  rates[0] = { ...first, ...patch };
  return { ...zone, rates };
}

export type ZoneProblem = "places" | "price";
export function zoneProblems(zone: any): ZoneProblem[] {
  const out: ZoneProblem[] = [];
  if (isEmpty(picksOf(zone)) && !String(zone?.region || "").trim()) out.push("places");
  const r = zoneRate(zone);
  if (!r || ((r.type || "flat") === "flat" && (blank(r.base) || !(num(r.base) >= 0)))) out.push("price");
  return out;
}
export const profileHasProblems = (p: any) => (p?.zones || []).some((z: any) => zoneProblems(z).length > 0);

/** Prices typed as words become numbers before saving. */
export function cleanProfile(p: any) {
  return {
    ...p,
    freeShippingOver: blank(p.freeShippingOver) ? null : num(p.freeShippingOver),
    ...("handlingFee" in p ? { handlingFee: blank(p.handlingFee) ? null : num(p.handlingFee) } : {}),
    ...("defaultItemWeightG" in p ? { defaultItemWeightG: blank(p.defaultItemWeightG) ? null : num(p.defaultItemWeightG) } : {}),
    zones: (p.zones || []).map((z: any) => ({
      ...z,
      rates: (z.rates || []).map((r: any) => ({ ...r, base: blank(r.base) ? 0 : num(r.base), additional: blank(r.additional) ? 0 : num(r.additional) })),
    })),
  };
}

export type TryResult =
  | { ok: false }
  | { ok: true; zone: string; days: string; price: number; free: boolean; line: string; more: number };

const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;

/** What a customer in `dest` ("CA" or "CA-YT") pays for `count` items of `unit` each, using the unsaved zones. */
export function tryIt(profile: any, dest: string, count: number, unit: number): TryResult {
  const [cc, rc] = dest.split("-");
  const zones = (profile?.zones || []).map((z: any) => {
    const r = zoneRate(z) || {};
    return { ...z, base: num(r.base) || 0, additional: num(r.additional) || 0, days: daysOnly(r.deliveryDays) };
  });
  const country = findCountry(cc);
  const zone: any = matchShippingZone(country?.name || cc, zones, rc ? regionList(cc).find(([c]) => c === rc)?.[1] || rc : undefined);
  if (!zone) return { ok: false };
  const subtotal = unit * count;
  const freeOver = blank(profile?.freeShippingOver) ? 0 : num(profile.freeShippingOver);
  const price = computeShippingCost({ ...zone, freeOver }, count, subtotal);
  const free = freeOver > 0 && subtotal >= freeOver;
  const extra = count - 1;
  const line = free ? `Free: cart of ${money(subtotal)} is over ${money(freeOver)}`
    : `${money(zone.base)} first${extra > 0 ? ` + ${money(zone.additional)} × ${extra} extra` : ""}`;
  // Other rates this zone offers (Express, a free-over rate…): checkout shows them too.
  const more = Math.max(0, (zone.rates || []).filter((r: any) => r?.enabled !== false && (r?.type || "flat") !== "pickup").length - 1);
  return { ok: true, zone: String(zone.name || "Zone"), days: zone.days, price, free, line, more };
}

/** Name problems for a new profile: required, and not one the shop already has. */
export function nameProblem(name: string, existing: string[]): string | null {
  const n = name.trim();
  if (!n) return "Give the profile a name.";
  if (existing.some((x) => String(x || "").trim().toLowerCase() === n.toLowerCase())) return `You already have “${n}”.`;
  return null;
}

export type Plan = {
  create: any[];
  remove: string[];
  update: any[];
  /** Per profile (temp ids for new ones): books that move here, books that go back to General. */
  assign: { profileId: string; add: string[]; removed: string[] }[];
};

/** Every write Save makes, from the loaded profiles/books to the draft. */
export function savePlan(saved: any[], draft: any[], savedBooks: Record<string, string>, draftBooks: Record<string, string>): Plan {
  const savedById = new Map(saved.map((p) => [p.id, p]));
  const draftIds = new Set(draft.map((p) => p.id));
  const create = draft.filter((p) => isNewId(p.id));
  const remove = saved.filter((p) => !draftIds.has(p.id) && p.id !== GENERAL).map((p) => p.id);
  const update = draft.filter((p) => !isNewId(p.id) && JSON.stringify(savedById.get(p.id)) !== JSON.stringify(p));
  const assign: Plan["assign"] = [];
  for (const p of draft) {
    if (p.id === GENERAL) continue;
    const add = Object.keys(draftBooks).filter((b) => draftBooks[b] === p.id && savedBooks[b] !== p.id);
    const removed = Object.keys(draftBooks).filter((b) => savedBooks[b] === p.id && draftBooks[b] !== p.id);
    if (add.length || removed.length) assign.push({ profileId: p.id, add, removed });
  }
  // Books moved to General from a profile that is being deleted need nothing: deleting moves them.
  return { create, remove, update, assign };
}

const numOrNull = (v: unknown) => (blank(v) || !Number.isFinite(num(v)) ? null : Math.max(0, num(v)));

/** A rate as checkout reads it: numbers for prices, null for an empty condition, fields of other price types zeroed. */
export function normalizeRate(r: any) {
  const type = r.type || "flat";
  return {
    ...r,
    name: String(r.name || "").trim(),
    type,
    enabled: r.enabled !== false,
    base: type === "free" || type === "pickup" ? 0 : Math.max(0, num(r.base) || 0),
    additional: type === "flat" ? Math.max(0, num(r.additional) || 0) : 0,
    perKg: type === "weight" ? Math.max(0, num(r.perKg) || 0) : 0,
    percent: type === "percent" ? Math.max(0, num(r.percent) || 0) : 0,
    handlingFee: numOrNull(r.handlingFee) ?? 0,
    freeOver: numOrNull(r.freeOver),
    minPrice: numOrNull(r.minPrice),
    maxPrice: numOrNull(r.maxPrice),
    minWeight: numOrNull(r.minWeight),
    maxWeight: numOrNull(r.maxWeight),
    minItems: numOrNull(r.minItems),
    maxItems: numOrNull(r.maxItems),
    note: String(r.note || "").trim(),
  };
}

/** How many "Only offer when…" conditions a rate has (shown on the collapsed row). */
export function conditionCount(r: any): number {
  return ["minPrice", "maxPrice", "minWeight", "maxWeight", "minItems", "maxItems", "freeOver", "handlingFee"]
    .filter((k) => !blank(r?.[k]) && num(r[k]) > 0).length + (String(r?.note || "").trim() ? 1 : 0);
}

/**
 * The rate editor's live line: what a customer with `count` items (at `unit` each, `gramsEach` each) pays for this one
 * rate, worked out by checkout's own engine; null when the rate's conditions leave it out for that cart.
 */
export function ratePreview(rate: any, count: number, unit = 24, gramsEach = 350): number | null {
  const zone = { id: "preview", name: "Preview", region: "", base: 0, additional: 0, restOfWorld: true, countries: [], regions: [], continents: [], rates: [{ ...normalizeRate(rate), id: "preview", name: "Preview" }] };
  const items = [{ price: unit, quantity: count, shippingProfileId: GENERAL, weightGrams: gramsEach }];
  const quote = quoteShipping(items, { country: "Canada" }, [{ id: GENERAL, zones: [zone] }]).find((q) => q.type !== "pickup" || rate.type === "pickup");
  return quote ? quote.price : null;
}
