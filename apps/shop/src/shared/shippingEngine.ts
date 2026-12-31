// Shipping-rate engine, one copy for the shop and the Functions (src/shared/CLAUDE.md). Pure (no Firebase, no
// network). The server's run of it (functions/shared/shippingEngine.js) is authoritative and decides the charge;
// the shop runs the same code only to DISPLAY the quotes.
//
// Profiles hold zones; zones hold rates. Rate fields (all optional, defaults
// reproduce the original base + per-extra-item behaviour):
//   enabled        false hides the rate
//   type           "flat" (base + additional per extra item; default)
//                  "order"   base once per order, regardless of quantity
//                  "weight"  base + perKg × cart kg
//                  "percent" base + percent% of the profile's item subtotal
//                  "free"    always 0
//                  "pickup"  0, collect in person (needs no address)
//   base, additional, perKg, percent, handlingFee
//   freeOver       order total at/above which the rate becomes free
//   minPrice/maxPrice   order-total range the rate is offered for
//   minWeight/maxWeight cart grams range          minItems/maxItems  cart item count
// Profile fields: handlingFee (once per order), freeShippingOver, defaultItemWeightG.
import { matchShippingZone } from "./shippingZones";

/** "3–5 days" and "2 business days" as the number alone: every place that shows it adds the word itself. */
export const daysOnly = (value: unknown): string =>
  String(value ?? "").trim().replace(/(\d)\s*(?:(?:business|working)\s+)?days?\.?$/i, "$1");

export type ShippingQuote = { id: string; name: string; price: number; deliveryDays?: string; type: string };
export type ShippingItem = { price: number; quantity: number; shippingProfileId?: string | null; weightGrams?: number | null };

const num = (v: any, d = 0): number => {
  if (v === "" || v === null || v === undefined) return d;
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
const opt = (v: any): number | null => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export { parseWeightGrams } from "./weightGrams";

export function rateEligible(rate: any, cart: any): boolean {
  if (rate.enabled === false) return false;
  const lo = opt(rate.minPrice), hi = opt(rate.maxPrice);
  if (lo !== null && cart.total < lo) return false;
  if (hi !== null && cart.total > hi) return false;
  const wlo = opt(rate.minWeight), whi = opt(rate.maxWeight);
  // Whole grams, the whole parcel at once: 4.03 kg is 4030.0000000000005 g to a computer, over an "at most 4030 g" rule.
  const grams = Math.round(cart.weightG);
  if (wlo !== null && grams < wlo) return false;
  if (whi !== null && grams > whi) return false;
  const ilo = opt(rate.minItems), ihi = opt(rate.maxItems);
  if (ilo !== null && cart.count < ilo) return false;
  if (ihi !== null && cart.count > ihi) return false;
  return true;
}

// A group's price split into a fixed part (the leader's base counts once) and a
// variable part (charged for every group).
function groupCharge(rate: any, group: any, cart: any, leader: boolean) {
  const type = rate.type || "flat";
  const freeOver = opt(rate.freeOver);
  if (type === "free" || type === "pickup" || (freeOver !== null && freeOver > 0 && cart.total >= freeOver)) {
    return { fixed: 0, variable: 0 };
  }
  const base = num(rate.base);
  if (type === "order") return { fixed: base, variable: 0 };
  if (type === "weight") return { fixed: base, variable: num(rate.perKg) * (group.weightG / 1000) };
  if (type === "percent") return { fixed: base, variable: (num(rate.percent) / 100) * group.subtotal };
  const additional = num(rate.additional);
  return { fixed: base, variable: additional * (leader ? Math.max(0, group.qty - 1) : group.qty) };
}

// Keep the full range of the slowest service, regardless of cart order.
function slowestEstimate(days: string[]): string | undefined {
  const upper = (s: string) => Math.max(0, ...(s.match(/\d+/g) || []).map(Number));
  return days.sort((a, b) => upper(b) - upper(a) || a.localeCompare(b))[0];
}

function zoneFor(profile: any, country: string, region: string, postal: string) {
  const zones = profile && Array.isArray(profile.zones) ? profile.zones : [];
  return zones.length ? matchShippingZone(country, zones, region, postal) || null : null;
}

/** Where a parcel goes. `state` is checkout's field; `province`/`region` are older or carrier spellings. */
export type ShippingDestination = { country?: string; state?: string; province?: string; region?: string; zip?: string; postalCode?: string };

/**
 * items: [{ price, quantity, shippingProfileId, weightGrams? }]
 * Returns quotes sorted cheapest-first: [{ id, name, price, deliveryDays, type }]
 */
export function quoteShipping(items: ShippingItem[], address: ShippingDestination | null | undefined, profiles: any[], opts: { freeAll?: boolean } = {}): ShippingQuote[] {
  const country = (address && address.country) || "Canada";
  const region = String((address && (address.state || address.province || address.region)) || "");
  const postal = String((address && (address.zip || address.postalCode)) || "");
  const list = Array.isArray(profiles) ? profiles : [];
  const byId = new Map<string, any>(list.map((p) => [p.id, p] as [string, any]));
  const general = byId.get("general-profile") || list[0] || null;

  const groups = new Map<string, any>();
  let total = 0, count = 0, weightG = 0;
  for (const it of items) {
    const qty = Math.max(1, Math.floor(num(it.quantity, 1)));
    const price = num(it.price);
    const profile = byId.get(it.shippingProfileId as string) || general;
    const pid = profile ? profile.id : "none";
    const w = (opt(it.weightGrams) ?? opt(profile && profile.defaultItemWeightG) ?? 0) * qty;
    if (!groups.has(pid)) groups.set(pid, { profile, qty: 0, subtotal: 0, weightG: 0 });
    const g = groups.get(pid);
    g.qty += qty; g.subtotal += price * qty; g.weightG += w;
    total += price * qty; count += qty; weightG += w;
  }
  // Compare thresholds against the payable subtotal, including fractional unit prices.
  const cart = { total: round2(total), count, weightG };
  if (!groups.size) return [];

  // Eligible rates per group (matched zone -> rates), keyed by lower-case name.
  const anyZones = list.some((p: any) => Array.isArray(p && p.zones) && p.zones.length > 0);
  const perGroup: any[] = [];
  for (const g of groups.values()) {
    const zone = zoneFor(g.profile, country, region, postal);
    if (!zone) {
      // Legacy flat profile (no zones): a single synthetic rate.
      const p = g.profile || {};
      // Once any profile uses zones, a profile without a matching zone can't ship here —
      // never invent the old flat $15 + $5 rate for it.
      if ((Array.isArray(p.zones) && p.zones.length) || anyZones) { perGroup.push({ g, rates: new Map(), none: true }); continue; }
      perGroup.push({ g, rates: new Map<string, any>([["standard shipping", {
        id: "legacy", name: p.serviceName || "Standard Shipping", base: num(p.base, 15), additional: num(p.additional, 5),
        deliveryDays: daysOnly(p.deliveryDays) || undefined, freeOver: p.freeThreshold,
      }]]) });
      continue;
    }
    const rates = new Map<string, any>();
    for (const r of (zone.rates || []) as any[]) {
      if (rateEligible(r, cart)) rates.set(String(r.name || "").trim().toLowerCase(), r);
    }
    perGroup.push({ g, rates });
  }
  if (perGroup.some((x: any) => x.none)) return [];

  const names = new Map<string, string>();
  for (const { rates } of perGroup as any[]) for (const [k, r] of rates) if (!names.has(k)) names.set(k, r.name);

  const usedIds = new Set<string>();
  const uniqueId = (id: string) => { let out = String(id); let n = 2; while (usedIds.has(out)) out = `${id}-${n++}`; usedIds.add(out); return out; };
  const quotes: (ShippingQuote & { key: string; free: boolean; paidBy: string[] })[] = [];
  for (const [key, label] of names) {
    const charges = perGroup.map(({ g, rates }: any) => {
      const named = rates.has(key);
      let rate = rates.get(key);
      if (!rate) rate = [...rates.values()].filter((r: any) => r.type !== "pickup")
        .sort((a: any, b: any) => num(a.base) - num(b.base))[0];
      return { g, rate, named };
    });
    if (charges.some((c: any) => !c.rate)) continue; // a group can't ship this way
    // Pickup is only an option when every profile offers that pickup.
    const pickup = charges.every((c: any) => c.rate.type === "pickup");
    if (!pickup && charges.some((c: any) => c.rate.type === "pickup")) continue;
    // The leader's base is charged once and its first item's extra is waived. Ties go to the bigger waiver, then the
    // profile id, so the price never depends on the order things were added to the bag.
    // A group that goes free (free over an amount) has no base to lead with: leading anyway, it would waive nothing and
    // the others would pay for their first item twice over, dearer than without it.
    const lead = (c: any) => groupCharge(c.rate, c.g, cart, false);
    const base = (c: any) => lead(c).fixed;
    const waiver = (c: any) => ((c.rate.type || "flat") === "flat" && (lead(c).fixed || lead(c).variable) ? num(c.rate.additional) : 0);
    const leads = (a: any, b: any) =>
      base(a) - base(b) || waiver(a) - waiver(b) || (String(a.g.profile?.id ?? "") < String(b.g.profile?.id ?? "") ? 1 : -1);
    const leaderIdx = charges.reduce((best: number, c: any, i: number) => (leads(c, charges[best]) > 0 ? i : best), 0);
    let fixed = 0, variable = 0, handling = 0;
    const days: string[] = [];
    charges.forEach((c: any, i: number) => {
      const ch = groupCharge(c.rate, c.g, cart, i === leaderIdx);
      fixed = Math.max(fixed, ch.fixed);
      variable += ch.variable;
      if (ch.fixed || ch.variable || (c.rate.type || "flat") === "flat") handling = Math.max(handling, num(c.rate.handlingFee));
      if (daysOnly(c.rate.deliveryDays)) days.push(daysOnly(c.rate.deliveryDays));
    });
    const profileHandling = Math.max(0, ...charges.map((c: any) => num(c.g.profile && c.g.profile.handlingFee)));
    let price = fixed + variable + handling + profileHandling;
    const profFree = Math.max(0, ...charges.map((c: any) => num(c.g.profile && c.g.profile.freeShippingOver)));
    if (pickup) price = 0;
    else if (profFree > 0 && cart.total >= profFree) price = 0;
    quotes.push({
      // Unique per option: the id of the rate actually named this (not the leader's
      // fallback rate, which several options can share), else the name key.
      id: uniqueId(charges.find((c: any) => c.named)?.rate.id || key),
      name: label,
      price: round2(price),
      deliveryDays: slowestEstimate(days),
      type: pickup ? "pickup" : (charges[leaderIdx].rate.type || "flat"),
      key, free: charges.some((c: any) => c.named && c.rate.type === "free"),
      paidBy: charges.some((c: any) => c.named && c.rate.type === "free") ? charges.filter((c: any) => !c.named).map((c: any) => String(c.rate.name || "").trim().toLowerCase()) : [],
    });
  }
  // "Free delivery" is some products' own way to go; with something else in the bag that still pays, the same words would
  // stand beside a price. The way that something goes by is the one to offer, at that price when it's the lower one, with
  // the days that price came with: the lower price is the slower service's.
  // Two free ways with a packing fee on top have no such other way: both stay, or nothing could be sent at all.
  const spare = new Set<string>();
  for (const q of quotes) {
    const by = q.price > 0 ? quotes.find((o) => !o.free && q.paidBy.includes(o.key) && o.type !== "pickup") : undefined;
    if (by && q.price < by.price) { by.price = q.price; by.deliveryDays = q.deliveryDays; }
    if (by) spare.add(q.key);
  }
  const sorted: ShippingQuote[] = quotes.filter((q) => !spare.has(q.key)).map(({ key: _key, free: _free, paidBy: _paidBy, ...q }) => q).sort((a, b) => a.price - b.price);
  return opts.freeAll ? sorted.map((q) => ({ ...q, price: 0 })) : sorted;
}

// Chooses the quote the customer selected; falls back to the cheapest.
export function pickQuote(quotes: ShippingQuote[], method?: string | null): ShippingQuote | null {
  if (!quotes.length) return null;
  const want = String(method || "").trim().toLowerCase();
  return quotes.find((q) => q.name.trim().toLowerCase() === want) || quotes[0];
}
