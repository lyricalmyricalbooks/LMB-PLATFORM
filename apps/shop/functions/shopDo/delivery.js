// The helper and getting things to people (step 9 of "the Helper does everything", 23 December 2026): what shipping
// costs and where to, pick-up, the shop's own deliveries, and how long people have to send something back. This only
// checks what was asked: the owner's browser reads the prices as they are, shows old and new and saves them with the
// page's own rules (admin/helper/finishDelivery.ts). Connecting a carrier and its keys stay the owner's.
"use strict";
const { CONTINENTS, findCountry, regionCode } = require("../shared/shippingZones");
const { RETURN_WINDOW_MAX, returnsPromise } = require("../shared/returnRequests");
const { refuse, text, given, money, count, yes, several, listed } = require("./common");
const { lower } = require("./people");

const card = (sub, title, run, args, rows = [], also) => ({ tab: `settings/shipping${sub ? `/${sub}` : ""}`, title, button: "Open Shipping", prefill: {}, rows, finish: { run, args, ...(also ? { also } : {}) } });
const need = (value, max, message) => text(value, max) || refuse(message);
const none = (value) => /^(none|no|off|never|remove|nothing)$/.test(lower(value));
/** An amount, null to take it away, undefined when it wasn't said. */
const amount = (value, message) => (!given(value) ? undefined : none(value) ? null : money(value, message));
const whole = (value, message) => (!given(value) ? undefined : none(value) ? null : count(value, message));
const put = (set, key, value) => { if (value !== undefined) set[key] = value; };
const onOff = (value) => (given(value) ? yes(value) : undefined);

const REST = /^(everywhere( else)?|rest of (the )?world|the rest|worldwide|the world|international|anywhere( else)?|abroad|overseas)$/;
/** "Germany", "Alaska", "Europe" or "everywhere else" as the page keeps it; null when it is none of them. */
function placeOf(said) {
  const words = lower(said).replace(/^all of /, "").replace(/^the (?!rest)/, "");
  if (REST.test(words)) return { rest: true, name: "Everywhere else" };
  const continent = CONTINENTS.find((c) => c.toLowerCase() === words);
  if (continent) return { continent, name: continent };
  const country = findCountry(words);
  if (country) return { country: country.code, name: country.name };
  const region = ["CA", "US"].map((c) => regionCode(c, words)).find(Boolean);
  return region ? { region, name: text(said, 60) } : null;
}
const places = (value) => {
  const said = several(value, 60);
  if (!said.length || said.length > 60) refuse("Say which countries, provinces or states.");
  return said.map((s) => placeOf(s) || refuse(`I don't know the place ${s}.`));
};
/** Whose prices: "" is the usual ones, General. */
const profile = (request) => text(request.group, 80);
/** Where a price is for: a place, or what the owner calls that part of the list. */
const where = (request) => { const said = need(request.place, 80, "Say where it's for, like Canada or everywhere else."); return { said, ...(placeOf(said) ? { place: placeOf(said) } : {}) }; };

const HOW = { "first and extra": "flat", first: "flat", item: "flat", "per item": "flat", order: "order", "per order": "order", weight: "weight", "by weight": "weight", percent: "percent", percentage: "percent", free: "free" };
function rateFields(request) {
  const set = {};
  if (given(request.how)) set.type = HOW[lower(request.how)] || refuse("Say how it's priced: first and extra, per order, by weight, percent or free.");
  put(set, "base", amount(request.price, "Give the price as an amount. 0 is free."));
  put(set, "additional", amount(request.each_extra, "Give the price of each extra item as an amount."));
  put(set, "perKg", amount(request.per_kg, "Give the price per kilo as an amount."));
  put(set, "percent", amount(request.percent, "Give the percent as a number."));
  put(set, "freeOver", amount(request.free_over, "Say from what total it's free."));
  put(set, "minPrice", amount(request.order_from, "Give the smallest order as an amount."));
  put(set, "maxPrice", amount(request.order_to, "Give the largest order as an amount."));
  put(set, "minWeight", whole(request.grams_from, "Give the weight in grams."));
  put(set, "maxWeight", whole(request.grams_to, "Give the weight in grams."));
  if (given(request.days)) set.deliveryDays = none(request.days) ? "" : text(request.days, 20).replace(/\s*(business )?days?$/i, "");
  put(set, "enabled", onOff(request.on));
  if (set.minPrice > set.maxPrice || set.minWeight > set.maxWeight) refuse("The smallest is more than the largest.");
  if (set.percent > 100) refuse("That's more than the order costs.");
  return set;
}
const priced = (set) => ["base", "perKg", "percent"].some((k) => set[k] !== undefined) || set.type === "free";

function rateChange(_ctx, request) {
  const at = where(request), rate = text(request.name, 80), set = rateFields(request);
  if (given(request.to_name)) set.name = text(request.to_name, 80);
  if (!Object.keys(set).length) refuse("Say what to change: the price, each extra item, the days, or when it's offered.");
  return card("profiles", `Change shipping to ${at.place?.name || at.said}`, "changeRate", { group: profile(request), at, rate, set });
}
function rateAdd(_ctx, request) {
  const at = where(request), set = rateFields(request);
  set.name = need(request.name, 80, "Say what shoppers should see it called, like Express.");
  if (!priced(set)) refuse("Say what it costs. 0 is free.");
  return card("profiles", `Add ${set.name} for ${at.place?.name || at.said}`, "addRate", { group: profile(request), at, set });
}
const rateRemove = (_ctx, request) => { const at = where(request), rate = need(request.name, 80, "Say which way of sending."); return card("profiles", `Stop offering ${rate} to ${at.place?.name || at.said}`, "deleteRate", { group: profile(request), at, rate }, [], ["remove"]); };
function placeAdd(_ctx, request) {
  const list = places(request.places), set = rateFields(request), like = text(request.same_as, 80), names = listed(list.map((p) => p.name));
  if (list.some((p) => p.rest) && list.length > 1) refuse("Add everywhere else on its own.");
  if (!like && !priced(set)) refuse("Say what shipping there costs, or which place it should be the same as.");
  set.name = text(request.name, 80) || "Standard shipping";
  return card("profiles", `Ship to ${names}`, "addPlaces", { group: profile(request), places: list, set, like: like ? { said: like, ...(placeOf(like) ? { place: placeOf(like) } : {}) } : null });
}
const placeRemove = (_ctx, request) => { const list = places(request.places); return card("profiles", `Stop shipping to ${listed(list.map((p) => p.name))}`, "removePlaces", { group: profile(request), places: list }, [], ["remove"]); };
function rules(_ctx, request) {
  const set = {};
  put(set, "freeShippingOver", amount(request.free_over, "Say from what total it's free."));
  put(set, "handlingFee", amount(request.packing_fee, "Give the packing fee as an amount."));
  put(set, "defaultItemWeightG", whole(request.usual_grams, "Give the usual weight in grams."));
  if (given(request.to_name)) set.name = text(request.to_name, 80);
  if (!Object.keys(set).length) refuse("Say what to change: free from what total, a packing fee, or the usual weight.");
  return card("profiles", "Change your shipping rules", "shippingRules", { group: profile(request), set });
}

// ── Prices of their own for some products ──
async function groupAdd(ctx, request) {
  const picked = given(request.products) ? await ctx.products(request.products, { max: 100 }) : [];
  const args = { name: need(request.group, 80, "Say what to call it, like Posters."), from: text(request.copy_of, 80), products: picked.map((p) => ({ id: p.id, title: text(p.book.title, 200) })) };
  return card("profiles", `Give ${args.name} their own shipping prices`, "addShippingGroup", args, picked.length ? [["Products", listed(args.products.map((p) => p.title))]] : []);
}
async function groupMove(ctx, request) {
  const picked = await ctx.products(request.products, { max: 100 }), args = { group: profile(request), products: picked.map((p) => ({ id: p.id, title: text(p.book.title, 200) })) };
  return card("profiles", `Ship ${picked.length === 1 ? args.products[0].title : `${picked.length} products`} at ${args.group ? `the ${args.group} prices` : "your usual prices"}`, "moveToShippingGroup", args, picked.length > 1 ? [["Products", listed(args.products.map((p) => p.title))]] : []);
}
const groupDelete = (_ctx, request) => { const group = need(request.group, 80, "Say which one."); return card("profiles", `Delete the ${group} shipping prices`, "deleteShippingGroup", { group }, [], ["remove"]); };
function live(_ctx, request) {
  const args = { on: onOff(request.on), add: given(request.add) ? places(request.add) : [], take: given(request.take) ? places(request.take) : [], extra: amount(request.extra, "Give the extra as an amount.") };
  if ([...args.add, ...args.take].some((p) => !p.country)) refuse("Give countries.");
  if (args.on === undefined && args.extra === undefined && !args.add.length && !args.take.length) refuse("Say whether to turn it on or off, which countries, or how much to add.");
  return card("carrier", args.on === false ? "Stop showing the carrier's own prices" : "Change the carrier's own prices at the checkout", "liveRates", args);
}

// ── Pick-up, deliveries by the shop, returns ──
const starts = (value) => (!given(value) ? undefined : /^(everyone|everybody|anyone|all)$/.test(lower(value)) ? [] : several(value, 8).map((v) => v.toUpperCase()));
function pickup(_ctx, request) {
  const set = {}, address = {};
  put(set, "enabled", onOff(request.on)); put(set, "price", amount(request.price, "Give the price as an amount. 0 is free.") ?? (given(request.price) ? 0 : undefined));
  put(set, "postalPrefixes", starts(request.who));
  if (given(request.to_name)) set.name = text(request.to_name, 200);
  if (given(request.hours)) set.hours = none(request.hours) ? "" : text(request.hours, 1000);
  if (given(request.note)) set.instructions = none(request.note) ? "" : text(request.note, 2000);
  for (const [key, field, max] of [["street", "street", 200], ["city", "city", 100], ["region", "state", 100], ["postcode", "zip", 12]]) if (given(request[key])) address[field] = none(request[key]) ? "" : text(request[key], max);
  const add = given(request.new) && yes(request.new), spot = text(request.spot, 200);
  if (add && !set.name) set.name = spot || refuse("Say what to call the new spot.");
  if (!Object.keys(set).length && !Object.keys(address).length) refuse("Say what to change: turn it on or off, the address, hours, price or note.");
  const only = Object.keys(set).length === 1 && !Object.keys(address).length && set.enabled !== undefined;
  return card("local", add ? `Add ${set.name} for pick-up` : only ? `Turn pick-up ${set.enabled ? "on" : "off"}${spot ? ` at ${spot}` : ""}` : `Change pick-up${spot ? ` at ${spot}` : ""}`, "setPickup", { spot, add, set, address });
}
function area(_ctx, request) {
  const set = {}, name = need(request.area, 200, "Say what to call the area.");
  put(set, "enabled", onOff(request.on)); put(set, "price", given(request.price) ? amount(request.price, "Give the price as an amount.") ?? 0 : undefined);
  put(set, "minimumSubtotal", given(request.order_from) ? amount(request.order_from, "Give the smallest order as an amount.") ?? 0 : undefined);
  if (given(request.postcodes)) set.codes = several(request.postcodes, 8).map((v) => v.toUpperCase().replace(/\s/g, ""));
  if (given(request.to_name)) set.name = text(request.to_name, 200);
  if (given(request.when)) set.estimate = none(request.when) ? "" : text(request.when, 200);
  if (given(request.note)) set.instructions = none(request.note) ? "" : text(request.note, 2000);
  if (!Object.keys(set).length) refuse("Say what to change: the price, the postal codes, the smallest order, or turn it on or off.");
  return card("local", `Your own delivery to ${name}`, "setDeliveryArea", { area: name, set });
}
function localRemove(_ctx, request) {
  const kind = /deliver|area/.test(lower(request.kind)) ? "area" : "spot", name = need(request.name, 200, "Say which one.");
  return card("local", kind === "area" ? `Delete your own delivery to ${name}` : `Delete ${name} for pick-up`, "deleteLocal", { kind, name }, [], ["remove"]);
}
function returns(_ctx, request) {
  const set = {}, days = whole(request.days, "Say how many days.");
  put(set, "enabled", onOff(request.on));
  if (days !== undefined) set.windowDays = days >= 1 && days <= RETURN_WINDOW_MAX ? days : refuse(`Give the days from 1 to ${RETURN_WINDOW_MAX}.`);
  if (given(request.who_pays)) set.postage = { shopper: "shopper", customer: "shopper", buyer: "shopper", shop: "shop", me: "shop", us: "shop", "it depends": "", depends: "" }[lower(request.who_pays)] ?? refuse("Say who pays to send it back: the shopper, the shop, or it depends.");
  if (!Object.keys(set).length) refuse("Say whether you take returns, for how many days, or who pays to send them back.");
  return card("returns", set.enabled === false ? "Stop taking return requests" : "Change how returns work", "setReturns", { set });
}
const show = (_ctx, request) => { const said = text(request.place, 80); return card("profiles", said ? `Shipping to ${said}` : "How you ship", "showShipping", { at: said ? { said, ...(placeOf(said) ? { place: placeOf(said) } : {}) } : null }); };

const GROUP = "group? (a set of products with prices of their own; leave it out for the usual ones)";
const RATE = "price?, each_extra?, per_kg?, percent?, how? (first and extra, per order, by weight, percent, free), days?, free_over?, order_from?, order_to?, grams_from?, grams_to? (when it's offered), on?";
const open = (ai, plan) => ({ kind: "delivery", ai, plan });
const FACTS = "shipping and returns";
/** One way of sending, short: "Standard 8, then 2 each, 3-7 days". */
function wayWords(r) {
  const base = Number(r.base) || 0, more = Number(r.additional) || 0, off = r.enabled === false;
  const price = r.type === "free" || r.type === "pickup" ? "free" : r.type === "weight" ? `${base} and ${Number(r.perKg) || 0} a kilo` : r.type === "percent" ? `${Number(r.percent) || 0}% of the order` : `${base || "free"}${more ? `, then ${more} for each extra item` : ""}`;
  return off ? "" : [text(r.name, 60) || "Shipping", price, Number(r.freeOver) > 0 ? `free from ${r.freeOver}` : "", given(r.deliveryDays) ? `${text(r.deliveryDays, 20)} days` : ""].filter(Boolean).join(", ");
}
/** What the shop really promises, so a page about shipping never makes one up (Test Press, 23 December 2026). */
async function facts(ctx) {
  const [{ data }, sets] = await Promise.all([ctx.read("settings/website"), ctx.get(ctx.db.collection("shipping-profiles").limit(20))]);
  const all = sets.docs.map((d) => ({ ...d.data(), id: d.id })), usual = all.find((p) => p.id === "general-profile") || all[0] || {}, back = returnsPromise(data);
  const zones = (Array.isArray(usual.zones) ? usual.zones : []).slice(0, 20).map((z) => ({ where: text(z.name, 80) || (z.restOfWorld ? "Everywhere else" : text(z.region, 80)), costs: (z.rates || []).map(wayWords).filter(Boolean) }));
  const policy = (key) => text(data.policies?.[key], 700).replace(/<[^>]+>/g, " ");
  return { [FACTS]: {
    shipsTo: zones.length ? zones : "not set up yet", ...(Number(usual.freeShippingOver) > 0 ? { freeFrom: usual.freeShippingOver } : {}),
    returns: back.days === null ? "the shop hasn't said" : back.days ? `within ${back.days} days${back.postage ? `, the ${back.postage} pays the postage` : ""}` : "not taken",
    ...(policy("shipping") ? { shippingPolicy: policy("shipping") } : {}), ...(policy("returns") ? { returnsPolicy: policy("returns") } : {}),
  } };
}

module.exports = {
  facts,
  opens: {
    "shipping.show": open("place?: show what shipping costs and where the shop ships, pick-up, own deliveries and returns", show),
    "shipping.price": open(`place (country, province, state or everywhere else), name? (which way of sending, like Express), then any of to_name?, ${RATE}, ${GROUP}: change what shipping costs, or switch one way of sending on or off`, rateChange),
    "shipping.option_add": open(`place, name, ${RATE}, ${GROUP}: another way of sending to a place already shipped to, like Express`, rateAdd),
    "shipping.option_remove": open(`place, name, ${GROUP}: delete one way of sending`, rateRemove),
    "shipping.place_add": open(`places, then price?, each_extra? or same_as? (a place whose prices it takes), name?, days?, ${GROUP}: start shipping somewhere new, or give one country or province prices of its own`, placeAdd),
    "shipping.place_remove": open(`places, ${GROUP}: stop shipping somewhere`, placeRemove),
    "shipping.rules": open(`any of free_over? (free shipping from this total, or none), packing_fee? (or none), usual_grams?, to_name?, ${GROUP}: rules for all of the shop's shipping prices`, rules),
    "shipping.group_add": open("group (its name), products? (ids), copy_of?: give some products shipping prices of their own", groupAdd),
    "shipping.group_move": open("products (ids), group? (leave out for the usual prices): which shipping prices products use", groupMove),
    "shipping.group_delete": open("group: delete a set of shipping prices; its products go back to the usual ones", groupDelete),
    "shipping.live": open("on?, add? (countries), take? (countries), extra? (amount on top, or none): the carrier's own prices at the checkout", live),
    "pickup.set": open('any of on?, spot? (which one, when there are several), new? (yes for another spot), to_name?, price?, street?, city?, region?, postcode?, hours?, note?, who? ("everyone" or starts of postal codes): picking orders up', pickup),
    "delivery.area": open("area (its name), then any of price?, postcodes? (starts of postal codes), order_from? (smallest order), when?, note?, to_name?, on?: deliveries the shop makes itself; a new name makes a new area", area),
    "delivery.remove": open("kind (pick-up or delivery), name: delete a pick-up spot or a delivery area", localRemove),
    "returns.set": open("any of on?, days?, who_pays? (shopper, shop, it depends): whether shoppers may ask to return something and for how long. Not the words of the policy", returns),
  },
};
