// What a card can finish about getting things to people (functions/shopDo/delivery.js): what shipping costs and where to,
// products with prices of their own, the carrier's prices, pick-up, the shop's own deliveries and returns. Each reads the
// setting as it is, shows old and new, and saves with Settings › Shipping's own functions and checks.
import { daysOnly } from "../../../shared/shippingEngine";
import { findCountry, isCatchAllZone, matchShippingZone } from "../../../shared/shippingZones";
import { returnSettings, returnSettingsProblem, type ReturnSettings } from "../../../shared/returnRequests";
import { validateLocalFulfillment, type LocalFulfillmentConfig } from "../../../shared/localFulfillment";
import { adminApi } from "../api";
import { readLocalFulfillment } from "../localFulfillmentDraft";
import { HOME_SIGN, SHOP_COUNTRY } from "../moneySign";
import { PICKUP_WORDS } from "../pickupHome";
import { copyZones } from "../shippingProfileStarters";
import { isEmpty, picksOf, suggestName, zoneFromPicks, zoneSummary, countriesOf, type Picks } from "../shipping/zonePlaces";
import { cleanProfile, GENERAL, nameProblem, normalizeRate } from "../shipping/profilesWorkspace";
import type { Finisher } from "./finish";
import { change, clone } from "./settingChange";
import { matches, n, one, showing, stop, type Rec, type Row } from "./stockroomFind";

type Place = { country?: string; region?: string; continent?: string; rest?: boolean; name: string };
type At = { said: string; place?: Place };
const PAGE = "Settings, Shipping";
const newId = () => crypto.randomUUID();
const num = (v: unknown) => Number(v) || 0;
const cost = (v: unknown) => (num(v) ? `${HOME_SIGN}${num(v).toFixed(2)}` : "Free");
const cash = (v: unknown) => `${HOME_SIGN}${num(v).toFixed(2)}`;

// ── What one way of sending costs, in words ──
function costs(r: Rec): string {
  const type = r.type || "flat", base = num(r.base);
  let words = type === "free" || type === "pickup" ? "Free"
    : type === "order" ? (base ? `${cash(base)} an order` : "Free")
      : type === "weight" ? `${base ? `${cash(base)} and ` : ""}${cash(r.perKg)} a kilo`
        : type === "percent" ? `${base ? `${cash(base)} and ` : ""}${num(r.percent)}% of the order`
          : num(r.additional) ? `${cost(base)}, then ${cash(r.additional)} for each extra item` : cost(base);
  if (num(r.handlingFee)) words += `, plus ${cash(r.handlingFee)} for packing`;
  if (num(r.freeOver)) words += `, free from ${cash(r.freeOver)}`;
  const span = (lo: unknown, hi: unknown, show: (v: unknown) => string, what: string) => (num(lo) && num(hi) ? `${what} from ${show(lo)} to ${show(hi)}` : num(lo) ? `${what} from ${show(lo)}` : num(hi) ? `${what} up to ${show(hi)}` : "");
  const only = [span(r.minPrice, r.maxPrice, cash, "orders"), span(r.minWeight, r.maxWeight, (v) => `${num(v)} g`, "parcels"), span(r.minItems, r.maxItems, (v) => String(num(v)), "items")].filter(Boolean);
  if (only.length) words += `. Only ${only.join(", ")}`;
  if (daysOnly(r.deliveryDays)) words += `. ${daysOnly(r.deliveryDays)} days`;
  return r.enabled === false ? `Off (${words})` : words;
}
const named = (r: Rec) => String(r.name || "").trim() || "Shipping";
const ways = (zone: Rec) => (zone.rates || []).map((r: Rec) => ((zone.rates.length > 1 ? `${named(r)}: ${costs(r)}` : costs(r)))).join("; ") || "No price yet";
const on = (zone: Rec) => (zone.rates || []).some((r: Rec) => r.enabled !== false && r.type !== "pickup");

// ── Finding a set of prices, a place in it, and a way of sending there ──
const groupName = (p: Rec) => (p.id === GENERAL ? "Your usual prices" : String(p.name || "Unnamed"));
function groupIn(list: Rec[], said: string): Rec {
  if (!said || /^(general|usual|the usual ones?|my usual prices)$/i.test(said)) return list.find((p) => p.id === GENERAL) || (list.length === 1 ? list[0] : stop("Your shipping prices haven't been set up yet. Open Shipping to start."));
  return one(list, said, (p) => String(p.name || ""), `You have no shipping prices called ${said}.`);
}
const isRest = (z: Rec) => isCatchAllZone({ region: "", base: 0, additional: 0, ...z });
const zoneName = (z: Rec) => String(z.name || "").trim() || zoneSummary(z);
const zonesOf = (p: Rec): Rec[] => (Array.isArray(p.zones) && p.zones.length ? p.zones : stop("You charge one price everywhere just now. Open Shipping to set prices by place first."));
/** The part of the list a place pays by. A country that only comes under "everywhere else" is not the owner's to change by its own name. */
function zoneAt(p: Rec, { said, place }: At): Rec {
  const zones = zonesOf(p), exact = matches(zones, said, zoneName).filter((z) => zoneName(z).toLowerCase() === said.toLowerCase());
  if (exact.length === 1) return exact[0];
  if (!place) return one(zones, said, zoneName, `You have no prices for ${said}.`);
  if (place.rest) return zones.find(isRest) || stop("You don't ship to everywhere else. Ask me to start, with a price.");
  const at = (country: string, region?: string) => matchShippingZone(findCountry(country)?.name || country, zones as never, region) as Rec | null;
  if (place.continent) {
    const found = [...new Set(countriesOf(place.continent as never).map((c) => at(c.code)))];
    return found.length === 1 && found[0] && !isRest(found[0]) ? found[0] : stop(`${place.name} doesn't have one price of its own. Name a country, or ask me to give ${place.name} its own.`);
  }
  const zone = place.region ? at(place.region.split("-")[0], place.region.split("-")[1]) : at(place.country!);
  if (!zone) return stop(`You don't ship to ${place.name} yet. Ask me to start, with a price.`);
  if (isRest(zone)) return stop(`${place.name} pays the same as everywhere else. Ask me to change everywhere else, or to give ${place.name} prices of its own.`);
  if (place.region && !picksOf(zone).regions.includes(place.region)) return stop(`${place.name} pays the same as the rest of ${findCountry(place.region.split("-")[0])?.name}. Ask me to change that, or to give ${place.name} prices of its own.`);
  return zone;
}
function rateIn(zone: Rec, said: string): Rec {
  const rates: Rec[] = (zone.rates || []).filter((r: Rec) => r.type !== "pickup");
  if (said) return one(rates, said, named, `${zoneName(zone)} has no ${said}. It has ${rates.map(named).join(", ") || "no prices yet"}.`);
  return rates.length === 1 ? rates[0] : stop(rates.length ? `Which one do you mean: ${rates.map(named).join(", ")}?` : `${zoneName(zone)} has no prices yet.`);
}
function rateWith(was: Rec, set: Rec): Rec {
  const type = set.type || (set.perKg != null ? "weight" : set.percent != null ? "percent" : was.type === "free" && num(set.base) ? "flat" : was.type || "flat");
  return normalizeRate({ ...was, ...set, type, base: set.base === null ? 0 : set.base ?? was.base ?? 0, additional: set.additional === null ? 0 : set.additional ?? was.additional ?? 0 });
}

// ── One set of prices changed ──
type Shown = { yes: string; rows: Row[]; zones?: Rec[]; next?: Rec; said: string };
const prices = (busy: string, plan: (args: Rec, p: Rec) => Shown): Finisher => {
  let several = false;
  return change<Rec>({
    busy, page: PAGE,
    read: async ({ group }) => { const list = (await adminApi.getShippingProfiles()) as Rec[]; several = list.length > 1; return groupIn(list, group); },
    plan(args, p) {
      const { yes, rows, zones, next, said } = plan(args, p);
      return { yes, said, rows: [...(several ? [["Whose", p.id === GENERAL ? "Your usual prices. Products with prices of their own stay as they are" : `Only ${groupName(p)}`] as Row] : []), ...rows], next: next || { ...p, zones } };
    },
    save: (next) => adminApi.updateShippingProfile(next.id, cleanProfile(next)),
  });
};
const covers = (zone: Rec): Row => ["Where", zoneSummary(zone)];
const swap = (zones: Rec[], zone: Rec, now: Rec) => zones.map((z) => (z.id === zone.id ? now : z));

const newPrice = (p: Rec, zone: Rec, rate: string, set: Rec): Shown => {
  const was = rateIn(zone, rate), now = rateWith(was, set), after = { ...zone, rates: zone.rates.map((r: Rec) => (r.id === was.id ? now : r)) };
  if (set.name && zone.rates.some((r: Rec) => r.id !== was.id && named(r).toLowerCase() === now.name.toLowerCase())) stop(`${zoneName(zone)} already has ${now.name}.`);
  if (on(zone) && !on(after)) stop(`That's the only way to send to ${zoneName(zone)}. Nobody there could check out. Ask me to stop shipping there instead.`);
  return {
    yes: "Change it", zones: swap(p.zones, zone, after), said: "Saved. Your checkout uses it now.",
    rows: [covers(zone), ...(zone.rates.length > 1 || set.name ? [["Called", set.name && named(was) !== now.name ? `${named(was)} → ${now.name}` : named(was)] as Row] : []), ["Costs", `${costs(was)} → ${costs(now)}`]],
  };
};
const changeRate = prices("Saving…", ({ at, rate, set }, p) => newPrice(p, zoneAt(p, at), rate, set));
const addRate = prices("Adding…", ({ at, set }, p) => {
  const zone = zoneAt(p, at), rate = rateWith({ id: newId(), deliveryDays: "" }, set);
  if ((zone.rates || []).some((r: Rec) => named(r).toLowerCase() === rate.name.toLowerCase())) stop(`${zoneName(zone)} already has ${rate.name}. Ask me to change it instead.`);
  return { yes: `Add ${rate.name}`, zones: swap(p.zones, zone, { ...zone, rates: [...(zone.rates || []), rate] }), said: `Added. People there can pick ${rate.name} now.`, rows: [covers(zone), ["Costs", costs(rate)], ["Beside", ways(zone)]] };
});
const deleteRate = prices("Deleting…", ({ at, rate }, p) => {
  const zone = zoneAt(p, at), was = rateIn(zone, rate), after = { ...zone, rates: zone.rates.filter((r: Rec) => r.id !== was.id) };
  if (!on(after)) stop(`That's the only way to send to ${zoneName(zone)}. Ask me to stop shipping there instead.`);
  return { yes: `Delete ${named(was)}`, zones: swap(p.zones, zone, after), said: "Deleted.", rows: [covers(zone), ["It cost", costs(was)], ["Still offered", ways(after)]] };
});

// ── Places ──
const pick = (places: Place[]): Picks => ({
  countries: [...new Set(places.flatMap((p) => (p.country ? [p.country] : p.continent ? countriesOf(p.continent as never).map((c) => c.code) : [])))],
  regions: places.flatMap((p) => (p.region ? [p.region] : [])), restOfWorld: places.some((p) => p.rest),
});
const addPlaces = prices("Saving…", ({ places, set, like }, p) => {
  const zones = zonesOf(p), want = pick(places), names = suggestName(want), moved: string[] = [];
  const home = like ? zoneAt(p, like) : null, join = home && !["base", "perKg", "percent"].some((k) => set[k] != null) && set.type !== "free" ? home : null;
  if (join && (want.restOfWorld || isRest(join))) stop("Everywhere else stands on its own. Give a price for the new place instead.");
  if (want.restOfWorld && zones.some(isRest)) stop("You ship to everywhere else already. Ask me to change what it costs.");
  // "Ship to Canada for $15" where Canada has a price already is a new price for it.
  const whole = (z: Rec) => { const has = picksOf(z); return !has.restOfWorld && has.countries.length === want.countries.length && has.regions.length === want.regions.length && has.countries.every((c) => want.countries.includes(c)) && has.regions.every((r) => want.regions.includes(r)); };
  const there = !like && !want.restOfWorld && zones.find(whole);
  if (there) { const { name, ...price } = set; return newPrice(p, there, "", name === "Standard shipping" ? price : set); }
  // A place is in one part of the list only: it leaves the one it was in.
  const left = zones.map((z) => {
    const has = picksOf(z), now = { ...has, countries: has.countries.filter((c) => !want.countries.includes(c)), regions: has.regions.filter((r) => !want.regions.includes(r)) };
    if (z.id === join?.id || (now.countries.length === has.countries.length && now.regions.length === has.regions.length)) return z;
    if (isEmpty(now)) return stop(`${zoneName(z)} has prices of its own already. Ask me to change what it costs.`);
    moved.push(zoneName(z));
    return zoneFromPicks(z as never, now, z.name) as Rec;
  });
  if (join) {
    const has = picksOf(join), all = { countries: [...new Set([...has.countries, ...want.countries])], regions: [...new Set([...has.regions, ...want.regions])], restOfWorld: false };
    return { yes: `Ship to ${names}`, zones: swap(left, join, zoneFromPicks(join as never, all, join.name) as Rec), said: `Saved. People in ${names} can check out now.`, rows: [["Same prices as", zoneName(join)], ["Costs", ways(join)], ...(moved.length ? [["No longer under", moved.join(", ")] as Row] : [])] };
  }
  const rate = rateWith({ id: newId(), deliveryDays: "" }, set), zone = zoneFromPicks({ id: newId(), rates: [rate] } as never, want, names) as Rec;
  return { yes: `Ship to ${names}`, zones: [...left, zone], said: `Saved. People in ${names} pay this now.`, rows: [["Where", zoneSummary(zone)], ["Shoppers see", rate.name], ["Costs", costs(rate)], ...(moved.length ? [["No longer under", moved.join(", ")] as Row] : [])] };
});
const removePlaces = prices("Saving…", ({ places }, p) => {
  const zones = zonesOf(p), off = pick(places), names = suggestName(off), rest = zones.find(isRest);
  if (!off.restOfWorld && rest) stop(`You ship to everywhere else too, so people in ${names} could still order and pay that price. Ask me to stop shipping to everywhere else first, and name the places to keep.`);
  const has = new Set(zones.flatMap((z) => { const k = picksOf(z); return [...k.countries, ...k.regions]; }));
  for (const at of off.regions) if (!has.has(at)) stop(has.has(at.split("-")[0]) ? `${names} is part of a country you ship to. Open Shipping to leave out one province or state.` : `You don't ship to ${names}.`);
  if (!off.restOfWorld && !off.countries.some((c) => has.has(c)) && !off.regions.length) stop(`You don't ship to ${names}.`);
  const kept = zones.filter((z) => !(off.restOfWorld && z === rest)).map((z) => {
    const k = picksOf(z), gone = (r: string) => off.regions.includes(r) || off.countries.includes(r.split("-")[0]);
    const now = { ...k, countries: k.countries.filter((c) => !off.countries.includes(c)), regions: k.regions.filter((r) => !gone(r)) };
    return now.countries.length === k.countries.length && now.regions.length === k.regions.length ? z : isEmpty(now) ? null : (zoneFromPicks(z as never, now, z.name) as Rec);
  }).filter((z): z is Rec => !!z);
  if (!kept.length) stop("That's the only place you ship to. Pause your checkout instead, if you want to stop selling for a while.");
  return { yes: `Stop shipping to ${names}`, zones: kept, said: `Saved. People in ${names} can't have anything shipped now.`, rows: [["People there", "Can't check out with anything that has to be shipped"], ["You still ship to", kept.map(zoneSummary).join(", ")]] };
});

const RULES: [string, string, (v: unknown) => string][] = [
  ["name", "Called", (v) => String(v || "")], ["freeShippingOver", "Free shipping from", (v) => (num(v) ? cash(v) : "Never")], ["handlingFee", "Packing fee", (v) => (num(v) ? cash(v) : "None")], ["defaultItemWeightG", "Usual weight of an item", (v) => (num(v) ? `${num(v)} g` : "Not set")],
];
const shippingRules = prices("Saving…", ({ set }, p) => {
  if (set.name && p.id === GENERAL) stop("Your usual prices keep their name.");
  return { yes: "Save it", next: { ...p, ...set }, said: "Saved. Your checkout uses it now.", rows: RULES.filter(([key]) => set[key] !== undefined).map(([key, label, show]) => [label, `${show(p[key])} → ${show(set[key])}`]) };
});

// ── Products with shipping prices of their own ──
const all = async () => clone(await adminApi.getShippingProfiles()) as Rec[];
const addShippingGroup = change<Rec[]>({
  busy: "Adding…", page: PAGE, undo: false, last: [["Later", "Delete it and its products go back to your usual prices"]], read: all,
  plan({ name, from, products }, list) {
    const problem = nameProblem(name, list.map((p) => p.name));
    if (problem) stop(`${problem} Ask me to change it, or pick another name.`);
    const like = groupIn(list, from), { id: _id, createdAt: _made, updatedAt: _changed, ...rest } = like;
    return { yes: `Add ${name}`, next: [...list, { ...rest, name, zones: copyZones(zonesOf(like), newId) }], said: products.length ? `Added, with ${n(products.length, "product")}. Now tell me what they should cost.` : "Added. Now tell me which products, and what they should cost.", rows: [["Starts with", `The same places and prices as ${like.id === GENERAL ? "your usual ones" : groupName(like)}`]] };
  },
  async save(next, _was, { products }) {
    const { id } = await adminApi.createShippingProfile(next.at(-1));
    if (products.length) await adminApi.assignProductsToShippingProfile(id, products.map((p: Rec) => p.id));
  },
});
const moveToShippingGroup = change<Record<string, string>>({
  page: PAGE,
  read: async ({ products }) => { const books = new Map((await adminApi.getAllBooks()).map((b: Rec) => [b.id, b])); return Object.fromEntries(products.filter((p: Rec) => books.has(p.id)).map((p: Rec) => [p.id, (books.get(p.id) as Rec).shippingProfileId || GENERAL])); },
  async plan({ group, products }, now) {
    const list = await all(), to = groupIn(list, group), from = [...new Set(Object.values(now))].filter((id) => id !== to.id).map((id) => groupName(list.find((p) => p.id === id) || { id }));
    if (!Object.keys(now).length) stop("Those products aren't in your shop any more.");
    return { yes: "Move them", next: Object.fromEntries(Object.keys(now).map((id) => [id, to.id])), said: `Saved. ${n(products.length, "product")} now ship at ${to.id === GENERAL ? "your usual prices" : `the ${groupName(to)} prices`}.`, rows: [["Prices they use", from.length ? `${from.join(", ")} → ${groupName(to)}` : groupName(to)], ["That costs", (to.zones || []).slice(0, 4).map((z: Rec) => `${zoneName(z)}: ${ways(z)}`).join(". ")]] };
  },
  async save(next) { for (const to of new Set(Object.values(next))) await adminApi.assignProductsToShippingProfile(to, Object.keys(next).filter((id) => next[id] === to)); },
});
const deleteShippingGroup = change<Rec[]>({
  busy: "Deleting…", page: PAGE, undo: false, last: [["After", "It can't be brought back"]], read: all,
  async plan({ group }, list) {
    const p = groupIn(list, group), count = (await adminApi.getAllBooks()).filter((b: Rec) => b.shippingProfileId === p.id).length;
    if (p.id === GENERAL) stop("Your usual prices can't be deleted. Everything without prices of its own uses them.");
    return { yes: `Delete ${groupName(p)}`, next: list.filter((x) => x.id !== p.id), said: "Deleted. Its products use your usual prices now.", rows: [["Its products", count ? `${n(count, "product")} go back to your usual prices` : "None"]] };
  },
  save: (next, was) => adminApi.deleteShippingProfile(was.find((p) => !next.some((x) => x.id === p.id))!.id),
});

// ── The carrier's own prices ──
const countryNames = (codes: string[]) => codes.map((c) => findCountry(c)?.name || c).join(", ") || "None";
const liveRates = change<{ on: boolean; countries: string[]; extra: { enabled: boolean; amount: number } }>({
  page: PAGE,
  async read() {
    const c = (await adminApi.getShippoConfig()) as Rec;
    if (!c?.configured) stop("No carrier is connected yet. Open Shipping, then Carrier and labels, to connect yours. That part is yours to do.");
    return { on: c.dynamicRatesEnabled === true, countries: c.dynamicRateCountries || [], extra: { enabled: c.liveRateExtra?.enabled === true, amount: num(c.liveRateExtra?.amount) } };
  },
  plan({ on: turn, add, take, extra }, now) {
    const off = take.map((p: Place) => p.country), next = { on: turn ?? (add.length ? true : now.on), countries: [...new Set([...now.countries, ...add.map((p: Place) => p.country)])].filter((c) => !off.includes(c)), extra: extra === undefined ? now.extra : { enabled: !!extra, amount: extra || 0 } };
    if (next.on && !next.countries.length) stop("Say which countries should see the carrier's own prices.");
    if (next.extra.amount > 50) stop(`The most you can add is ${cash(50)}.`);
    const row = (label: string, a: string, b: string): Row => [label, a === b ? b : `${a} → ${b}`], extraWords = (e: Rec) => (e.enabled && e.amount ? cash(e.amount) : "Nothing");
    return { yes: next.on ? "Save it" : "Turn it off", next, said: next.on ? "Saved. Shoppers there see the carrier's own prices." : "Turned off. Everyone pays your own prices.", rows: [row("Carrier's prices", now.on ? "On" : "Off", next.on ? "On" : "Off"), ...(next.on ? [row("Countries", countryNames(now.countries), countryNames(next.countries)), row("Added on top", extraWords(now.extra), extraWords(next.extra))] : [])] };
  },
  save: (next) => adminApi.setShippoDynamicRates(next.on, next.countries, next.extra),
});

// ── Pick-up and the shop's own deliveries ──
const local = (busy: string, plan: (args: Rec, now: LocalFulfillmentConfig, home: Rec) => { yes: string; rows: Row[]; next: LocalFulfillmentConfig; said: string }): Finisher => {
  let home: Rec = {};
  return change<LocalFulfillmentConfig>({
    busy, page: PAGE,
    async read() { const s: Rec = await adminApi.getSettings(); home = s.location || {}; return readLocalFulfillment(s.localFulfillment ?? {}); },
    plan(args, now) {
      const made = plan(args, now, home), [problem] = validateLocalFulfillment(made.next);
      if (problem) stop(problem);
      // The whole part was off, so what was waiting in it comes on too.
      const woke = !now.enabled && made.next.enabled ? [...now.pickupLocations, ...now.deliveryZones].filter((x) => x.enabled).map((x) => x.name) : [];
      return { ...made, rows: [...made.rows, ...(woke.length ? [["Also comes on", woke.join(", ")] as Row] : [])] };
    },
    save: (next) => adminApi.updateLocalFulfillment(next),
  });
};
const inShort = (a: Rec) => [a.street, a.city, a.state, a.zip].filter(Boolean).join(", ");
const FIELDS: [string, string, (v: any) => string][] = [
  ["enabled", "On", (v) => (v ? "Yes" : "No")], ["name", "Called", (v) => v || "No name"], ["price", "Price", cost], ["minimumSubtotal", "Smallest order", (v) => (num(v) ? cash(v) : "Any")], ["postalPrefixes", "Who can choose it", (v) => (v.length ? `Postal codes starting ${v.join(", ")}` : "Everyone")],
  ["address", "Address", (v) => inShort(v) || "None"], ["hours", "Hours", (v) => v || "None"], ["estimate", "When it comes", (v) => v || "Not said"], ["instructions", "Note", (v) => v || "None"],
];
const differs = (was: Rec | null, now: Rec): Row[] => FIELDS.filter(([k]) => now[k] !== undefined && (!was || JSON.stringify(was[k]) !== JSON.stringify(now[k]))).map(([k, label, show]) => [label, was ? `${show(was[k])} → ${show(now[k])}` : show(now[k])] as Row).filter(([, words]) => !["None", "Not said"].includes(words));
const setPickup = local("Saving…", ({ spot, add, set, address }, now, home) => {
  const spots = now.pickupLocations, was = add || !spots.length ? null : spot ? one(spots, spot, (x) => x.name, `You have no pick-up spot called ${spot}.`) : spots.length === 1 ? spots[0] : stop(`Which one do you mean: ${spots.map((x) => x.name).join(", ")}?`);
  if (add && matches(spots, set.name, (x) => x.name).length) stop(`You have ${set.name} already. Ask me to change it instead.`);
  if (!was && !add && set.enabled === false) stop("Pick-up is off already.");
  const start = was || { id: newId(), enabled: true, name: "Local pickup", price: 0, postalPrefixes: [], address: { street: "", city: home.city || "", state: home.state || "", zip: "", country: SHOP_COUNTRY === "US" ? "United States" : "Canada" }, hours: "", estimate: "", instructions: PICKUP_WORDS };
  if ((address.street || start.address.street) && !(address.city || start.address.city) || !(address.state || start.address.state)) stop(`Say which city and ${SHOP_COUNTRY === "US" ? "state" : "province"} it's in too.`);
  const spotNow: Rec = { ...start, ...set, address: { ...start.address, ...address } }, next = was ? spots.map((x) => (x.id === was.id ? spotNow : x)) : [...spots, spotNow];
  return { yes: set.enabled === false ? "Turn it off" : was ? "Save it" : "Add it", next: { ...now, enabled: spotNow.enabled ? true : now.enabled, pickupLocations: next as never }, said: spotNow.enabled ? "Saved. Shoppers can choose it at the checkout." : "Saved. Shoppers can't choose it now.", rows: [...(was && spots.length > 1 ? [["Spot", was.name] as Row] : []), ...differs(was, spotNow), ...(!was && !inShort({ ...spotNow.address, city: "", state: "" }) ? [["Careful", "There's no street yet. Tell shoppers where to come, or add it"] as Row] : [])] };
});
const setDeliveryArea = local("Saving…", ({ area, set: { codes, ...set } }, now) => {
  const zones = now.deliveryZones, was = matches(zones, area, (x) => x.name)[0] || null;
  if (!was && !codes) stop(`You don't deliver to ${area} yourself yet. Say which postal codes start it, and what it costs.`);
  const whole = SHOP_COUNTRY === "US" ? /^\d{5}$/ : /^[A-Z]\d[A-Z]\d[A-Z]\d$/;
  const start = was || { id: newId(), enabled: true, name: area, price: 0, minimumSubtotal: 0, postalPrefixes: [], postalCodes: [], estimate: "", instructions: "" };
  const zoneNow: Rec = { ...start, ...set, ...(codes ? { postalPrefixes: codes.filter((c: string) => !whole.test(c)), postalCodes: codes.filter((c: string) => whole.test(c)) } : {}) };
  const codesOf = (z: Rec) => [...z.postalPrefixes, ...z.postalCodes].join(", ");
  return {
    yes: set.enabled === false ? "Turn it off" : was ? "Save it" : "Add it", next: { ...now, enabled: zoneNow.enabled ? true : now.enabled, deliveryZones: (was ? zones.map((x) => (x.id === was.id ? zoneNow : x)) : [...zones, zoneNow]) as never },
    said: zoneNow.enabled ? "Saved. People there can choose it at the checkout." : "Saved. Nobody can choose it now.",
    rows: [...differs(was && { ...was, postalPrefixes: undefined }, { ...zoneNow, postalPrefixes: undefined }), ...(codes ? [["Postal codes", was ? `${codesOf(was)} → ${codesOf(zoneNow)}` : codesOf(zoneNow)] as Row] : [])],
  };
});
const deleteLocal = local("Deleting…", ({ kind, name }, now) => {
  const key = kind === "area" ? "deliveryZones" : "pickupLocations", list = now[key] as Rec[], was = one(list, name, (x) => x.name, `You have no ${kind === "area" ? "delivery area" : "pick-up spot"} called ${name}.`);
  return { yes: `Delete ${was.name}`, next: { ...now, [key]: list.filter((x) => x.id !== was.id) }, said: "Deleted.", rows: [["Price", cost(was.price)], ["Orders already made", "Stay as they are"]] };
});

// ── Returns ──
const PAYS: Record<string, string> = { "": "It depends", shopper: "The shopper", shop: "Your shop" };
const setReturns = change<ReturnSettings>({
  page: `${PAGE}, Returns`, read: async () => returnSettings(((await adminApi.getSettings()) as Rec).returns),
  plan({ set }, now) {
    const next = { ...now, ...(set.enabled === undefined && !now.enabled ? { enabled: true } : {}), ...set }, problem = returnSettingsProblem(next), row = (label: string, a: string, b: string): Row => [label, a === b ? b : `${a} → ${b}`];
    if (problem) stop(problem);
    return { yes: next.enabled ? "Save it" : "Stop taking them", next, said: next.enabled ? "Saved. Shoppers can ask for a return from their order page." : "Saved. Shoppers can't ask for a return on their order page.", rows: [row("Shoppers can ask", now.enabled ? "Yes" : "No", next.enabled ? "Yes" : "No"), ...(next.enabled ? [row("Days to ask", String(now.windowDays), String(next.windowDays)), row("Sending it back is paid by", PAYS[now.postage], PAYS[next.postage])] : []), ["Your returns policy", "Its words stay as they are"]] };
  },
  save: (next) => adminApi.updateReturnSettings(next),
});

const showShipping = showing(async ({ at }) => {
  const [list, settings] = await Promise.all([all(), adminApi.getSettings() as Promise<Rec>]), here = readLocalFulfillment(settings.localFulfillment ?? {}), usual = groupIn(list, ""), others = list.filter((p) => p.id !== usual.id);
  if (at) {
    // What people there pay, also when they only come under a wider part of the list.
    const pays = (p: Rec) => { const pl: Place | undefined = at.place; if (pl?.country || pl?.region) { const z = matchShippingZone(findCountry(pl.country || pl.region!.split("-")[0])!.name, p.zones || [], pl.region?.split("-")[1]) as Rec | null; return z ? `${ways(z)}${isRest(z) ? " (as everywhere else)" : ""}` : "You don't ship there"; } return ways(zoneAt(p, at)); };
    return [[others.length ? "Your usual prices" : "Costs", pays(usual)], ...others.map((p): Row => [groupName(p), pays(p)])];
  }
  const live = here.enabled ? here : { pickupLocations: [], deliveryZones: [] }, back = returnSettings(settings.returns);
  return [
    ...(usual.zones || []).map((z: Rec): Row => [zoneName(z), ways(z)]), ...(num(usual.freeShippingOver) ? [["Free shipping from", cash(usual.freeShippingOver)] as Row] : []),
    ...(others.length ? [["Prices of their own", others.map(groupName).join(", ")] as Row] : []),
    ["Pick-up", live.pickupLocations.filter((x) => x.enabled).map((x) => `${x.name}, ${cost(x.price)}`).join("; ") || "Off"], ["Your own deliveries", live.deliveryZones.filter((x) => x.enabled).map((x) => `${x.name}, ${cost(x.price)}`).join("; ") || "None"],
    ["Returns", back.enabled ? `For ${n(back.windowDays, "day")}` : "Not taken on the order page"],
  ];
});

export const DELIVERY = { changeRate, addRate, deleteRate, addPlaces, removePlaces, shippingRules, addShippingGroup, moveToShippingGroup, deleteShippingGroup, liveRates, setPickup, setDeliveryArea, deleteLocal, setReturns, showShipping };
