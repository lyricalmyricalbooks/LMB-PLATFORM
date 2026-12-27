// The redesigned Settings › Shipping (control room switch `newshipping`; design approved 27 December 2026), pure parts:
// what each place costs, what stops people buying, a new profile's starting prices, and the changes a page makes before
// Save. Every price comes from checkout's own engine (shared/shippingEngine), with the page's unsaved changes in it.
import { quoteShipping, parseWeightGrams, daysOnly, type ShippingQuote } from "../../../shared/shippingEngine";
import { shipLimits } from "../../../shared/shippingLimits";
import { catalogFulfillmentItems } from "../../features/site/checkoutFulfillment";
import { bundleWeightGrams } from "../../features/site/promotions";
import { COUNTRIES, findCountry, isCatchAllZone, matchShippingZone, regionList, regionName } from "../../features/site/shippingZones";
import { MONEY_SIGN, SHOP_COUNTRY, US_SHOP } from "../moneySign";
import { unitOf } from "../priceCheck";
import { isFlatPriced, rateIssues, summarizeShipping } from "../shippingHealth";
import { copyZones, starterPrices } from "../shippingProfileStarters";
import { STARTER_PROFILE_NAME, USUAL_DAYS } from "../shippingStage";
import { settleCommas } from "../typedAmount";
import { GENERAL, normalizeRate } from "./profilesWorkspace";
import { EMPTY_TAKEN, FAR, FAR_LABEL, countriesOf, isEmpty, picksOf, pickedChips, suggestName, takenBy, zoneFromPicks, type Picks, type Taken } from "./zonePlaces";
import { cleanRegions } from "./zoneRegions";

export type Goods = { id: string; name: string; price: number; grams: number | null; on: string; book: any };
export type Draft = { p: any; picks: string[]; isNew: boolean; reason?: string; touched?: boolean; was: string; /** The id a new one was saved under, when the rest of its save failed. */ made?: string };

export const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
export const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v ?? null));
const text = (v: unknown) => String(v ?? "").trim();
export const isBlank = (v: unknown) => text(v) === "" || !Number.isFinite(amount(v));
/** "CA$8,50" and "8.5" as 8.5; NaN when it isn't an amount. */
export const amount = (v: unknown) => (text(v) === "" ? NaN : Number(settleCommas(text(v).replace(/[^\d.,-]/g, ""))));
export const num = (v: unknown) => { const n = amount(v); return Number.isFinite(n) ? Math.max(0, n) : 0; };
export const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;
export const price = (n: number) => (n === 0 ? "Free" : money(n));
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const listed = (a: string[], end = "and") => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} ${end} ${a[a.length - 1]}`);
/** "1.5 kg" or "350 g"; "3 lb 5 oz" in an American shop. */
export function weightWords(g: number | null): string {
  if (g === null || !(g > 0)) return "";
  if (!US_SHOP) return g >= 1000 ? `${Number((g / 1000).toFixed(1))} kg` : `${Math.round(g)} g`;
  const oz = Math.round(g / 28.3495), lb = Math.floor(oz / 16);
  return lb ? `${lb} lb${oz % 16 ? ` ${oz % 16} oz` : ""}` : `${Math.max(1, oz)} oz`;
}

/* ── Profiles and what is on them ──────────────────────────────────── */

/** The profile everything else uses: checkout's own rule (`general-profile`, or the first one there is). */
export const usualOf = (profiles: any[]) => profiles.find((p) => p.id === GENERAL) || profiles[0] || null;
/** The usual one first, then A to Z. */
export const inOrder = (profiles: any[]) => { const u = usualOf(profiles); return u ? [u, ...profiles.filter((p) => p !== u).sort((a, b) => text(a.name).localeCompare(text(b.name)))] : []; };
export const nameOf = (p: any) => text(p?.name) || "No name";

/** What the shop posts: files, gift cards and things that can't go by post have no delivery price to set. */
export function goodsOf(books: any[], profiles: any[]): Goods[] {
  const byId = new Map<string, any>(books.map((b) => [b.id, b]));
  const ids = new Set(profiles.map((p) => p.id)), usual = usualOf(profiles)?.id || GENERAL;
  return books.filter((b) => b?.status !== "archived").map((b) => {
    const v = (b.variants || [])[0];
    const item = catalogFulfillmentItems([{ id: b.id, ...(v?.id ? { variantId: v.id } : {}), price: 0, quantity: 1 }], byId)?.[0];
    if ((item && !item.physical && !(b.variants || []).slice(1).some((x: any) => catalogFulfillmentItems([{ id: b.id, variantId: x.id, price: 0, quantity: 1 }], byId)?.[0]?.physical)) || shipLimits([b]).perishable) return null;
    return {
      id: b.id, name: text(b.title) || "Untitled", price: unitOf(b, v?.id), book: b,
      grams: parseWeightGrams(v?.weight) ?? parseWeightGrams(b.weight) ?? bundleWeightGrams(b, byId) ?? null,
      on: ids.has(b.shippingProfileId) ? b.shippingProfileId : usual,
    } as Goods;
  }).filter((g): g is Goods => !!g).sort((a, b) => a.name.localeCompare(b.name));
}
/** Products pointing at a profile that is gone: checkout charges them the usual prices. */
export const lostGoods = (goods: Goods[], profiles: any[]) => goods.filter((g) => { const id = g.book.shippingProfileId; return id && id !== GENERAL && !profiles.some((p) => p.id === id); });

/* ── A profile as checkout would read it, typed amounts and all ────── */

const needsBase = (r: any) => !["free", "pickup", "weight", "percent"].includes(r?.type || "flat");
/** A way to deliver a shopper could be offered: on, not pickup, and with a price. */
export const isOffered = (r: any) => r?.enabled !== false && (r?.type || "flat") !== "pickup" && (!needsBase(r) || !isBlank(r?.base));
export const offeredIn = (z: any): any[] => (z?.rates || []).filter(isOffered);
const numOrNull = (v: unknown) => (isBlank(v) ? null : num(v));

/** What Save writes: numbers for amounts, null for an empty rule. */
export function readyProfile(p: any) {
  return {
    ...p, name: text(p.name),
    freeShippingOver: numOrNull(p.freeShippingOver), handlingFee: numOrNull(p.handlingFee), defaultItemWeightG: numOrNull(p.defaultItemWeightG),
    onlyThese: !(p.zones || []).some(isRest),
    zones: (p.zones || []).map((z: any) => ({ ...z, name: text(z.name), rates: (z.rates || []).map((r: any) => normalizeRate({ ...r, ...Object.fromEntries(AMOUNTS.map((k) => [k, isBlank(r[k]) ? "" : String(num(r[k]))])) })) })),
  };
}
const AMOUNTS = ["base", "additional", "perKg", "percent", "handlingFee", "freeOver", "minPrice", "maxPrice", "minWeight", "maxWeight", "minItems", "maxItems"];
/** The same, without the prices that aren't filled in yet: nobody can be offered those. */
export function pricedProfile(p: any) {
  const zones = (p.zones || []).map((z: any) => ({ ...z, rates: (z.rates || []).filter((r: any) => (r.type || "flat") === "pickup" || isOffered(r)) }));
  return readyProfile({ ...p, zones });
}

/* ── Places ────────────────────────────────────────────────────────── */

export const isRest = (z: any) => isCatchAllZone({ region: "", base: 0, additional: 0, ...z });
export const countryName = (code: string) => findCountry(code)?.name || code;
const HOME = SHOP_COUNTRY;
/** "CA" or "CA-NS" as an address checkout can match. */
export const addressOf = (dest: string) => { const [cc, rc] = dest.split("-"); return { country: cc, state: rc || "" }; };

/** Somewhere a zone really covers, among the profile's others; "" when they hold all of it. */
export function somewhereIn(zone: any, zones: any[], home: string = HOME): string {
  const try_ = (dest: string) => { const a = addressOf(dest), hit: any = matchShippingZone(a.country, zones, a.state); return hit === zone || (!!hit?.id && hit.id === zone.id); };
  if (isRest(zone)) return ["GB", "JP", "NZ", "BR", "KE", "IN", "FR", "DE", "AU", "US", "CA", ...COUNTRIES.map((c) => c.code)].find(try_) || "";
  const p = picksOf(zone), cc = home.split("-")[0];
  const first = [cc, "US", "CA", "GB"].filter((c) => p.countries.includes(c));
  for (const c of [...first, ...p.countries.filter((x) => !first.includes(x))]) {
    if (c === cc && home.includes("-") && try_(home)) return home;
    if (try_(c)) return c;
  }
  if (p.regions.includes(home)) return home;
  return p.regions.find(try_) || (p.countries.length || p.regions.length ? "" : countriesOf(zone.region)[0]?.code || "");
}
export const placeKey = (z: any) => { if (isRest(z)) return "rest"; const p = picksOf(z); return [...p.countries, ...p.regions].sort().join() || text(z.region).toLowerCase() || z.id; };
export const zoneName = (z: any) => text(z.name) || (isRest(z) ? "Everywhere else" : suggestName(picksOf(z)) || text(z.region) || "A place");
/** What a zone holds, in words, for the small line under its name. */
export function placesLine(z: any): string {
  if (isRest(z)) return "Every place not listed here";
  const p = picksOf(z);
  if (isEmpty(p)) return text(z.region) || "No places yet";
  const names = pickedChips(p).map((c) => c.label);
  const said = names.length > 4 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : listed(names);
  return said === zoneName(z) ? (p.countries.length === 1 && !p.regions.length ? "The whole country" : "") : said;
}
/** Provinces and states nobody can order from, though the rest of their country can. */
export function gapsIn(zones: any[]): string[] {
  if (zones.some(isRest)) return [];
  const held = zones.map(picksOf), out: string[] = [];
  for (const cc of new Set(held.flatMap((p) => p.regions.map((r) => r.split("-")[0])))) {
    if (held.some((p) => p.countries.includes(cc))) continue;
    const on = new Set(held.flatMap((p) => p.regions));
    out.push(...regionList(cc).filter(([rc]) => !on.has(`${cc}-${rc}`)).map(([, name]) => name));
  }
  return out;
}
export const destName = (dest: string, home = "") => { const [cc] = dest.split("-"); return dest.includes("-") && dest !== home ? `${countryName(cc)}, ${regionName(dest)}` : countryName(cc); };

/** The places to try a price for: the shop's own first, then any with a price of their own, then every country. */
export function destChoices(home: string, profiles: any[]): { label: string; options: [string, string][] }[] {
  const cc = home.split("-")[0], neighbour = cc === "US" ? "CA" : "US";
  const near: [string, string][] = [[home, countryName(cc)], [neighbour, countryName(neighbour)]];
  const seen = new Set([home, neighbour, cc]);
  for (const z of profiles.flatMap((p) => p.zones || [])) {
    const r = cleanRegions(z.regions).find((x) => x !== home);
    if (r && !seen.has(r) && near.length < 8) { seen.add(r); near.push([r, destName(r)]); }
  }
  return [{ label: "Closest", options: near }, { label: "Every country", options: COUNTRIES.filter((c) => !seen.has(c.code)).map((c) => [c.code, c.name] as [string, string]).sort((a, b) => a[1].localeCompare(b[1])) }];
}

/* ── Prices ────────────────────────────────────────────────────────── */

export type BagLine = { goods: Goods; qty: number; on?: string };
/** What checkout offers for a bag, cheapest first. Pickup isn't a delivery price, so it is left out. */
export function quoteBag(lines: BagLine[], dest: string, profiles: any[]): ShippingQuote[] {
  if (!dest) return [];
  return quoteShipping(lines.map((l) => ({ price: l.goods.price, quantity: l.qty, shippingProfileId: l.on ?? l.goods.on, weightGrams: l.goods.grams })), addressOf(dest), profiles).filter((q) => q.type !== "pickup");
}
/** The order total that makes this bag's delivery free, when it is reached. */
export function freeBecause(lines: BagLine[], profiles: any[]): number {
  const total = lines.reduce((n, l) => n + l.goods.price * l.qty, 0), usual = usualOf(profiles);
  const over = Math.max(0, ...lines.map((l) => num((profiles.find((p) => p.id === (l.on ?? l.goods.on)) || usual)?.freeShippingOver)));
  return over > 0 && Math.round(total * 100) / 100 >= over ? over : 0;
}
/** The usual price of one product on a profile, before any "free over" its own price would reach. */
export function onePrice(goods: Goods[], p: any, dest: string, profiles: any[]): ShippingQuote | null {
  const g = goods.find((x) => x.on === p.id);
  if (!g) return null;
  for (const at of [Math.min(1, g.price), g.price, 1000]) { const q = quoteBag([{ goods: { ...g, price: at }, qty: 1, on: p.id }], dest, profiles)[0]; if (q) return q; }
  return null;
}

export type PlaceRow = { key: string; name: string; rest: boolean; dest: string; days: string; lo: number | null; hi: number | null; can: number; of: number; short: boolean; by: { p: any; n: number; q: ShippingQuote | null }[] };
/** Overview's list: every place any profile names, with what one product costs to send there. */
export function placeRows(profiles: any[], goods: Goods[], home: string): PlaceRow[] {
  const rows = new Map<string, { key: string; name: string; rest: boolean; dest: string }>();
  for (const p of inOrder(profiles)) for (const z of p.zones || []) {
    const key = placeKey(z);
    if (!rows.has(key)) rows.set(key, { key, name: zoneName(z), rest: isRest(z), dest: somewhereIn(z, p.zones, home) });
  }
  const used = inOrder(profiles).map((p) => ({ p, n: goods.filter((g) => g.on === p.id).length })).filter((x) => x.n);
  return [...rows.values()].filter((r) => r.dest).sort((a, b) => Number(a.rest) - Number(b.rest)).map((r) => {
    const by = used.map((x) => ({ ...x, q: onePrice(goods, x.p, r.dest, profiles) })), can = by.filter((x) => x.q);
    const prices = can.map((x) => x.q!.price);
    return { ...r, by, days: daysOnly(can[0]?.q!.deliveryDays), can: can.reduce((n, x) => n + x.n, 0), of: goods.length,
      lo: prices.length ? Math.min(...prices) : null, hi: prices.length ? Math.max(...prices) : null, short: by.some((x) => !x.q && x.p.onlyThese !== true) };
  });
}
/** The first price a shopper sees for a place on Profiles' own list, packing fee and all; null when there isn't one. */
export function chipPrice(p: any, z: any): number | null {
  const on = offeredIn(z);
  if (!on.length) return null;
  const n = Math.min(...on.map((r) => (r.type === "free" ? 0 : num(r.base) + num(r.handlingFee))));
  return n || on.every((r) => r.type !== "free") ? n + num(p.handlingFee) : 0;
}

/** A way to deliver, in words: "CA$8.00, then CA$3.00 each". */
export function rateLine(r: any): string {
  const type = r?.type || "flat";
  if (type === "free") return "Free";
  if (type === "pickup") return "Free, they collect it";
  if (needsBase(r) && isBlank(r?.base)) return "No price yet";
  const base = money(num(r.base));
  if (type === "order") return `${base} an order`;
  if (type === "weight") return `${base} plus ${money(num(r.perKg))} a kg`;
  if (type === "percent") return `${base} plus ${num(r.percent)}% of the order`;
  return num(r.additional) ? `${base}, then ${money(num(r.additional))} each` : base;
}
/** When it shows, in words: "orders CA$20.00 and up". */
export function ruleLine(r: any): string {
  const out: string[] = [];
  const span = (lo: any, hi: any, show: (n: number) => string, what: string) => {
    if (!isBlank(lo) && !isBlank(hi)) out.push(`${what} ${show(num(lo))} to ${show(num(hi))}`);
    else if (!isBlank(lo)) out.push(`${what} ${show(num(lo))} and up`);
    else if (!isBlank(hi)) out.push(`${what} up to ${show(num(hi))}`);
  };
  span(r?.minPrice, r?.maxPrice, money, "orders");
  span(r?.minWeight, r?.maxWeight, (n) => `${n} g`, "parcels");
  span(r?.minItems, r?.maxItems, String, "items:");
  if (num(r?.freeOver) > 0) out.push(`free over ${money(num(r.freeOver))}`);
  if (num(r?.handlingFee) > 0) out.push(`${money(num(r.handlingFee))} handling`);
  return out.join(", ");
}

/* ── What stops people buying ──────────────────────────────────────── */

export type Fix = "place" | "price" | "on" | "rest" | "open" | "lost" | "new";
export type Trouble = { key: string; stop: boolean; id?: string; zone?: string; text: string; sub: string; act: string; fix: Fix };

/** What Overview lists, worst first. `things(3)` is "3 books" or "3 products". */
export function troubles(profiles: any[], goods: Goods[], things: (n: number) => string): Trouble[] {
  const out: Trouble[] = [];
  if (!profiles.length) return [{ key: "none", stop: true, text: "There are no delivery prices yet", sub: "Nothing you post can be bought.", act: "Set them up", fix: "new" }];
  // What the fuller check knows besides (a place in two lists, two ways with one name): shown in its own words.
  const deep = summarizeShipping(profiles, []).issues.filter((i) => !/:(zones|rates|offerable|regions:\w+)$/.test(i.id));
  for (const p of inOrder(profiles)) {
    const n = goods.filter((g) => g.on === p.id).length, zones: any[] = p.zones || [], name = nameOf(p);
    if (!n || isFlatPriced(p, profiles)) continue;
    const them = things(n);
    if (!zones.length) out.push({ key: `${p.id}:places`, stop: true, id: p.id, text: `${name} isn't sent anywhere yet`, sub: `${them} can't be bought.`, act: "Add a place", fix: "place" });
    for (const z of zones) if (!offeredIn(z).length) {
      const off = (z.rates || []).some((r: any) => r.enabled === false && (r.type || "flat") !== "pickup" && isOffered({ ...r, enabled: true }));
      // Checkout reads a price left empty as nothing to pay, so people can buy, for less than the owner meant.
      const given = !off && (z.rates || []).some((r: any) => r.enabled !== false && needsBase(r) && isBlank(r.base));
      out.push({ key: `${p.id}:${z.id}`, stop: !given, id: p.id, zone: z.id, text: off ? `${name} is switched off for ${zoneName(z)}` : `${name} has no price for ${zoneName(z)}`,
        sub: given ? "It goes there free until you add one." : `${them} can't be bought there.`, act: off ? "Switch it on" : "Add the price", fix: off ? "on" : "price" });
    }
    const gaps = gapsIn(zones);
    if (gaps.length && p.onlyThese !== true) out.push({ key: `${p.id}:gaps`, stop: false, id: p.id, text: `${gaps.length > 3 ? `${gaps.slice(0, 2).join(", ")} and ${gaps.length - 2} more` : listed(gaps)} can't buy ${name}`, sub: "The rest of the country can.", act: "Look at it", fix: "open" });
    else if (zones.length && !zones.some(isRest) && p.onlyThese !== true) out.push({ key: `${p.id}:rest`, stop: false, id: p.id, text: `${name} isn't sent everywhere`, sub: `Only to ${listed(zones.map(zoneName).slice(0, 4))}${zones.length > 4 ? ` and ${zones.length - 4} more` : ""}.`, act: "Add the rest", fix: "rest" });
    for (const i of deep) if (i.profileId === p.id) out.push({ key: i.id, stop: false, id: p.id, text: `${name}: ${i.label.replace(/\brates?\b/g, (x) => (x === "rate" ? "price" : "prices"))}`, sub: "Open it to put this right.", act: "Open it", fix: "open" });
  }
  const lost = lostGoods(goods, profiles);
  if (lost.length) out.push({ key: "lost", stop: false, text: `${things(lost.length)} lost ${lost.length === 1 ? "its" : "their"} profile`, sub: `${lost.length > 3 ? things(lost.length) : listed(lost.map((g) => g.name))} ${lost.length === 1 ? "uses" : "use"} your usual prices for now.`, act: "Keep usual prices", fix: "lost" });
  return out.sort((a, b) => Number(b.stop) - Number(a.stop));
}

/** Get started filled the prices in, the shop isn't open, and nobody has looked at them since. */
export function stillFilledIn(profiles: any[], shopOpen: boolean): boolean {
  const p = profiles[0];
  if (shopOpen || profiles.length !== 1 || p.looked === true || nameOf(p) !== STARTER_PROFILE_NAME || !(p.zones || []).length) return false;
  return Math.abs(Date.parse(p.updatedAt) - Date.parse(p.createdAt)) < 60_000;
}

/* ── A new profile ─────────────────────────────────────────────────── */

export type Reason = { id: string; name: string; note: string; as: string; times: number; fee?: number; only?: boolean; free?: boolean; suggest?: (g: Goods) => boolean; why?: string; sort?: "heavy" | "light" };
export const HEAVY_G = 1500;
export const LIGHT_G = 200;
/** Why a second set of prices? Each answer fills in a name, prices worked out from the usual ones, and where they go. */
export const REASONS: Reason[] = [
  { id: "heavy", name: "Heavy or large", note: "They cost more to send.", as: "Heavy and large", times: 2, suggest: (g) => (g.grams ?? 0) >= HEAVY_G, why: US_SHOP ? "3 lb or more" : "1.5 kg or more", sort: "heavy" },
  { id: "fragile", name: "Fragile", note: "They need more packing.", as: "Fragile", times: 1.5, fee: 2 },
  { id: "small", name: "Small and light", note: "They cost less to send.", as: "Small and light", times: 0.6, suggest: (g) => g.grams !== null && g.grams > 0 && g.grams <= LIGHT_G, why: US_SHOP ? "7 oz or less" : "200 g or less", sort: "light" },
  { id: "some", name: "Can't go everywhere", note: "You only send them to some places.", as: "Only some places", times: 1, only: true },
  { id: "free", name: "Free delivery", note: "You pay the postage.", as: "Free delivery", times: 1, free: true },
  { id: "other", name: "Something else", note: "Start from your usual prices.", as: "", times: 1 },
];
export const reasonOf = (id?: string) => REASONS.find((r) => r.id === id);

export const newRate = (name = "Standard", more: Record<string, unknown> = {}) => ({ id: newId(), name, type: "flat", enabled: true, base: "" as any, additional: "" as any, deliveryDays: "", minPrice: null, maxPrice: null, ...more });
/** Prices are guesses, so they land on a half: 13.5, never 13.37. */
const half = (n: number) => Math.round(n * 2) / 2;
const typed = (n: number) => n.toFixed(2);
const PRICED = ["base", "additional", "perKg"];
const timesRate = (r: any, times: number) => (times === 1 ? r : { ...r, ...Object.fromEntries(PRICED.filter((k) => !isBlank(r[k]) && num(r[k]) > 0).map((k) => [k, typed(half(num(r[k]) * times))])), ...(times > 1 ? { freeOver: null } : {}) });

/** The places and prices a shop with none starts from, for what it sells and where it is. */
export function startZones(home: string = HOME, sells?: string | null): any[] {
  const cc = home.split("-")[0], all = starterPrices("world", sells, cc === "US" ? "US" : "CA");
  // Ready-made prices are written for Canada and the United States: anywhere else keeps its own country and the rest.
  const rows = cc === "US" || cc === "CA" ? all : [{ ...all[0], zone: countryName(cc), countries: [cc] }, all[all.length - 1]];
  return rows.map((q, i) => ({
  id: newId(), name: q.restOfWorld ? "Everywhere else" : q.zone, countries: q.restOfWorld ? [] : [...q.countries], continents: [], regions: [...(q.regions || [])], restOfWorld: q.restOfWorld,
  rates: [newRate("Standard", { base: q.first, additional: q.extra, deliveryDays: i === 0 ? USUAL_DAYS.home.days : q.restOfWorld ? USUAL_DAYS.world.days : q.regions?.length ? "" : USUAL_DAYS.neighbour.days })],
  }));
}

/** A name nothing here has: "Fragile", then "Fragile 2". */
export function freeName(base: string, names: string[]): string {
  const has = (n: string) => names.some((x) => text(x).toLowerCase() === n.toLowerCase());
  if (!base || !has(base)) return base;
  let i = 2;
  while (has(`${base} ${i}`)) i += 1;
  return `${base} ${i}`;
}

export function startProfile(reason: string, profiles: any[], names: string[], home: string = HOME, sells?: string | null): Draft {
  const r = reasonOf(reason) || REASONS[REASONS.length - 1], usual = usualOf(profiles), cc = home.split("-")[0];
  let zones: any[] = usual?.zones?.length ? copyZones(usual.zones, newId) : startZones(home, sells);
  const isHome = (z: any) => { const p = picksOf(z); return p.countries.includes(cc) || (p.regions.length > 0 && p.regions.every((x) => x.startsWith(`${cc}-`))); };
  if (r.only) { const own = zones.filter((z) => picksOf(z).countries.includes(cc)); zones = (own.length ? own : zones.filter(isHome)).slice(0, own.length ? 1 : undefined); if (!zones.length) zones = startZones(home, sells).slice(0, 1); }
  zones = zones.map((z) => ({ ...z, rates: (z.rates || []).map((x: any) => timesRate(x, r.times)) }));
  if (r.free) { const z = zones.find((x) => picksOf(x).countries.includes(cc)); if (z) z.rates = [newRate("Free delivery", { type: "free", base: 0, additional: 0, deliveryDays: z.rates[0]?.deliveryDays || "" })]; }
  const p = { id: `new-${newId()}`, name: usual ? freeName(r.as, names) : "Usual prices", zones, freeShippingOver: "", handlingFee: r.fee ? typed(r.fee) : usual?.handlingFee ?? "", defaultItemWeightG: usual?.defaultItemWeightG ?? "", onlyThese: !!r.only };
  return { p, picks: [], isNew: true, reason: r.id, touched: false, was: "" };
}
export function copyDraft(from: any, names: string[]): Draft {
  const { createdAt: _c, updatedAt: _u, looked: _l, ...rest } = clone(from);
  return { p: { ...rest, id: `new-${newId()}`, name: freeName(`${nameOf(from)} copy`, names), zones: copyZones(from.zones, newId) }, picks: [], isNew: true, touched: true, was: "" };
}
const base = (d: Pick<Draft, "p" | "picks">) => JSON.stringify({ p: d.p, picks: [...d.picks].sort() });
export function editDraft(p: any, goods: Goods[]): Draft {
  const d = { p: clone(p), picks: goods.filter((g) => g.on === p.id).map((g) => g.id), isNew: false };
  return { ...d, was: base(d) };
}
export const isChanged = (d: Draft) => d.isNew || base(d) !== d.was;
/** Work worth keeping: an edited profile, or a new one someone has touched. One that was only looked at isn't. */
export const isWork = (d: Draft) => isChanged(d) && (!d.isNew || d.touched === true);
/** The saved one isn't what this page started from: someone changed it somewhere else. */
export const isStale = (d: Draft, saved: any) => !d.isNew && !!saved && JSON.stringify(JSON.parse(d.was).p) !== JSON.stringify(saved);
/** Every profile with this page's unsaved changes in it. */
export const asIf = (profiles: any[], d: Draft) => { const p = pricedProfile(d.p); return profiles.some((x) => x.id === p.id) ? profiles.map((x) => (x.id === p.id ? p : x)) : [...profiles, p]; };

export type Wrong = { text: string; at: string };
/** What stops Save, in the page's order; `at` is the box to go to. */
export function wrongWith(d: Draft, profiles: any[]): Wrong[] {
  const { p } = d, out: Wrong[] = [], name = text(p.name);
  if (!name) out.push({ text: "Give it a name", at: "shn-name" });
  else if (profiles.some((x) => x.id !== p.id && x.id !== d.made && text(x.name).toLowerCase() === name.toLowerCase())) out.push({ text: `You already have one called ${name}`, at: "shn-name" });
  if (!(p.zones || []).length) out.push({ text: "Add a place it goes to", at: "shn-addplace" });
  for (const z of p.zones || []) {
    if (isEmpty(picksOf(z)) && !isRest(z) && !text(z.region)) out.push({ text: `Pick the places in ${zoneName(z)}`, at: `shn-${z.id}-row` });
    else if (!offeredIn(z).length) { const off = (z.rates || []).some((r: any) => r.enabled === false); out.push(off ? { text: `Switch a price on for ${zoneName(z)}`, at: `shn-${z.id}-row` } : { text: `Add a price for ${zoneName(z)}`, at: `shn-${z.id}-base` }); }
  }
  return out;
}
/** The first price the usual profile charges in the same place; null when it doesn't go there. */
export function usualPriceFor(z: any, zones: any[], profiles: any[], home: string): number | null {
  const at = somewhereIn(z, zones, home), a = addressOf(at), usual = usualOf(profiles);
  if (!at || !usual) return null;
  const own: any = matchShippingZone(a.country, usual.zones || [], a.state);
  const r = offeredIn(own).find((x: any) => (x.type || "flat") === "flat");
  return r ? num(r.base) : null;
}

/** The places a press picks most often, for where the shop is. One already holding a price is left out by the window. */
export function quickPlaces(home: string): { label: string; countries: string[]; regions: string[] }[] {
  const cc = home.split("-")[0], of = (label: string, countries: string[], regions: string[] = []) => ({ label, countries, regions });
  const north = cc === "US" || cc === "CA";
  return [
    of(countryName(cc), [cc]),
    ...(north ? [of(FAR_LABEL[cc], [], FAR[cc]), of(countryName(cc === "US" ? "CA" : "US"), [cc === "US" ? "CA" : "US"])] : []),
    of("Europe", countriesOf("Europe").map((c) => c.code).filter((c) => c !== cc)),
    ...["GB", "US", "CA"].filter((c) => c !== cc && !(north && c !== "GB")).map((c) => of(countryName(c), [c])),
    of("Australia & New Zealand", ["AU", "NZ"].filter((c) => c !== cc)),
  ];
}

/* ── Changes to the places of a draft ──────────────────────────────── */

/** Which of the profile's other zones hold each place. */
export const takenIn = (zones: any[], zoneId?: string): Taken => (zones.length ? takenBy(zones.filter((z) => z.id !== zoneId)) : EMPTY_TAKEN);

/** The picked places on a zone, taken out of whichever zone had them; a zone left with none goes. */
export function usePicks(zones: any[], zone: any, picks: Picks, name: string): any[] {
  const rest = zones.map((z) => {
    if (z.id === zone.id || isRest(z)) return z;
    const p = picksOf(z);
    const countries = p.countries.filter((c) => !picks.countries.includes(c)), regions = p.regions.filter((r) => !picks.regions.includes(r) && !picks.countries.includes(r.split("-")[0]));
    return countries.length === p.countries.length && regions.length === p.regions.length ? z : zoneFromPicks(z, { countries, regions, restOfWorld: false }, z.name);
  }).filter((z) => z.id === zone.id || isRest(z) || !isEmpty(picksOf(z)) || text(z.region));
  const next = zoneFromPicks(zone, picks, name);
  if (rest.some((z) => z.id === zone.id)) return rest.map((z) => (z.id === zone.id ? next : z));
  const at = rest.findIndex(isRest);
  return at < 0 ? [...rest, next] : [...rest.slice(0, at), next, ...rest.slice(at)];
}
/** A new place with a first price to start from: the usual one there, times what makes these products different. */
export function newZone(picks: Picks, name: string, d: Draft, profiles: any[], home: string) {
  const zone: any = { id: newId(), name, countries: [], continents: [], regions: [], restOfWorld: false, rates: [newRate()] };
  if (d.p.id === usualOf(profiles)?.id) return zone;
  const at = zoneFromPicks(zone, picks, name), usual = usualPriceFor(at, [at], profiles, home);
  if (usual) zone.rates[0].base = typed(half(usual * (reasonOf(d.reason)?.times ?? 1)));
  return zone;
}
export function restZone(d: Draft, profiles: any[]) {
  const usual = usualOf(profiles), own = (usual?.zones || []).find(isRest);
  if (!own || usual.id === d.p.id) return { id: newId(), name: "Everywhere else", countries: [], continents: [], regions: [], restOfWorld: true, rates: [newRate("Standard", { deliveryDays: USUAL_DAYS.world.days })] };
  const [z] = copyZones([own], newId);
  return { ...z, rates: z.rates.map((r: any) => timesRate(r, reasonOf(d.reason)?.times ?? 1)) };
}

/** Prices to start a way to deliver from, worked out from what the place already has. */
export type WayKind = "fast" | "free" | "weight" | "own";
export function startWay(z: any, kind: WayKind) {
  const one = z?.rates?.[0], first = num(one?.base), days = text(one?.deliveryDays), names = (z?.rates || []).map((r: any) => text(r.name).toLowerCase());
  const name = (n: string) => (names.includes(n.toLowerCase()) ? "" : n);
  if (kind === "fast") return newRate(name("Express"), { base: typed(first + 10), additional: typed(num(one?.additional) + 2), deliveryDays: "1–2" });
  if (kind === "free") return newRate(name("Free delivery"), { type: "free", base: 0, additional: 0, deliveryDays: days, minPrice: "100" });
  if (kind === "weight") return newRate(name("Heavy parcel"), { type: "weight", base: typed(first), perKg: "3.00", deliveryDays: days, minWeight: "2000" });
  return newRate("", { deliveryDays: days });
}
/** What is wrong with a way to deliver, in plain words; "" when nothing is. */
export function wayProblem(r: any, z: any): { text: string; at: "name" | "base" | "rules" } | null {
  const name = text(r.name);
  if (!name) return { text: "Give it a name people will know", at: "name" };
  if ((z?.rates || []).some((x: any) => x.id !== r.id && text(x.name).toLowerCase() === name.toLowerCase())) return { text: `${zoneName(z)} already has one called ${name}`, at: "name" };
  if (needsBase(r) && isBlank(r.base)) return { text: "Add the price", at: "base" };
  const [first] = rateIssues(normalizeRate(r));
  if (!first) return null;
  return /higher/.test(first) ? { text: "“At least” is more than “at most”, so it would never show", at: "rules" } : { text: "Add a price, or choose Free", at: "base" };
}
/** What people in a place pay for this one way to deliver, whatever else the profile says. */
export function tryWay(r: any, z: any, d: Draft, goods: Goods, qty: number, home: string): number | null {
  const at = somewhereIn(z, d.p.zones, home) || HOME, type = r.type || "flat";
  const only = pricedProfile({ ...d.p, id: "try", freeShippingOver: null, handlingFee: null, zones: [{ ...z, rates: [{ ...r, type: type === "pickup" ? "free" : type, enabled: true, name: "x" }] }] });
  return quoteBag([{ goods, qty, on: "try" }], at, [only])[0]?.price ?? null;
}
