// The helper and sales tax (step 9 of "the Helper does everything", 23 December 2026): which tax the checkout charges.
// The rates themselves come from the page's own answers (src/shared/salesTaxSetup.ts), never from the AI: this only
// reads what the owner said, and the owner's browser shows old and new and saves (admin/helper/finishSettings.ts).
"use strict";
const { findCountry, regionCode } = require("../shared/shippingZones");
const { regionsFor } = require("../shared/postalRegion");
const { refuse, text, given, yes, several } = require("./common");
const { lower } = require("./people");

const card = (title, run, args, also) => ({ tab: "settings/taxes", title, button: "Open Sales tax", prefill: {}, rows: [], finish: { run, args, ...(also ? { also } : {}) } });
const none = (value) => /^(none|no|off|never|remove|nothing)$/.test(lower(value));
const regionName = (country, code) => (regionsFor(country) || []).find(([c]) => c === code)?.[1];

const PROVINCIAL = ["BC", "SK", "MB", "QC"];
const FILES = { monthly: "monthly", "every month": "monthly", quarterly: "quarterly", "every quarter": "quarterly", yearly: "yearly", annually: "yearly", "once a year": "yearly", "every year": "yearly" };
/** Codes of the provinces or states said, for one country. */
const codes = (country, value) => several(value, 60).map((said) => regionCode(country, said)?.split("-").at(-1) || refuse(`I don't know ${said} in ${country === "CA" ? "Canada" : "the United States"}.`));

function setup(_ctx, request) {
  const set = {};
  if (given(request.registered)) set.registered = yes(request.registered);
  if (given(request.number)) set.businessNumber = none(request.number) ? "" : text(request.number, 40);
  if (given(request.files)) { const said = lower(request.files); if (FILES[said]) set.frequency = FILES[said]; else Object.assign(set, { frequency: "other", frequencyOther: text(request.files, 80) }); }
  if (given(request.quick_method)) set.method = yes(request.quick_method) ? "quick" : "regular";
  const own = (value) => codes("CA", value).map((c) => (PROVINCIAL.includes(c) ? c : refuse("Only British Columbia, Saskatchewan, Manitoba and Quebec have a sales tax of their own to register for.")));
  if (given(request.add_provinces)) set.addProvinces = own(request.add_provinces);
  if (given(request.drop_provinces)) set.dropProvinces = own(request.drop_provinces);
  if (given(request.home_state)) set.homeState = codes("US", request.home_state)[0];
  if (given(request.add_states)) set.addStates = codes("US", request.add_states);
  if (given(request.drop_states)) set.dropStates = codes("US", request.drop_states);
  if (!Object.keys(set).length) refuse("Say whether you're registered to collect sales tax, how often you file, or where else you collect it.");
  return card(set.registered === false ? "Stop charging sales tax" : "Change how you charge sales tax", "taxSetup", { set });
}

const KINDS = {
  "kids clothing": "group:kids-clothing", "kids-clothing": "group:kids-clothing", "children's clothing": "group:kids-clothing", groceries: "group:grocery", grocery: "group:grocery", food: "group:grocery",
  books: "group:books", digital: "group:digital", downloads: "group:digital", clothing: "clothing", shoes: "shoes", jewelry: "jewelry", jewellery: "jewelry", art: "art", music: "music", other: "other",
};
function where(request) {
  const said = text(request.place, 60) || refuse("Say which province, state or country."), country = findCountry(said);
  if (country) return { country: country.name, region: "" };
  for (const code of ["CA", "US"]) { const region = regionCode(code, said)?.split("-").at(-1); if (region) return { country: findCountry(code).name, region: regionName(findCountry(code).name, region) || region }; }
  return refuse(`I don't know the place ${said}.`);
}
const kindOf = (request) => (!given(request.products) || /^(all|everything|any)$/.test(lower(request.products)) ? "" : KINDS[lower(request.products)] || refuse("Say which products: children's clothing, groceries, books, digital, clothing, shoes, jewelry, art, music or other."));
const at = (place) => place.region || place.country;

function rate(_ctx, request) {
  const place = where(request), percent = lower(request.percent).replace(/%$/, "").trim();
  if (!/^\d+(\.\d+)?$/.test(percent) || Number(percent) > 100) refuse("Give the rate as a percent from 0 to 100.");
  return card(`Charge ${Number(percent)}% tax in ${at(place)}`, "taxRate", { ...place, kind: kindOf(request), rate: String(Number(percent)), reason: text(request.reason, 140) });
}
const rateRemove = (_ctx, request) => { const place = where(request); return card(`Delete your tax rate for ${at(place)}`, "deleteTaxRate", { ...place, kind: kindOf(request) }, ["remove"]); };

function duties(_ctx, request) {
  const set = {}, percent = (value) => { const n = lower(value).replace(/%$/, "").trim(); return /^\d+(\.\d+)?$/.test(n) && Number(n) <= 100 ? String(Number(n)) : refuse("Give the estimate as a percent."); };
  if (given(request.on)) set.on = yes(request.on);
  if (given(request.estimate)) set.estimateRate = none(request.estimate) ? "" : percent(request.estimate);
  const country = given(request.country) ? findCountry(text(request.country, 60)) || refuse(`I don't know the country ${text(request.country, 60)}.`) : null;
  if (country) set.one = { country: country.name, rate: none(request.country_estimate) ? "" : percent(request.country_estimate) };
  if (!Object.keys(set).length) refuse("Say whether to show the note about import tax, and an estimate if you want one.");
  return card(set.on === false ? "Stop the note about import tax" : "Tell buyers abroad about import tax", "duties", { set });
}
const show = () => card("The sales tax you charge", "showTax", {});

const open = (ai, plan) => ({ kind: "delivery", ai, plan });
module.exports = {
  opens: {
    "tax.show": open("no fields: show which sales tax the shop charges and where. Not returns or when one is due: that is money.show about tax", show),
    "tax.setup": open("any of registered? (yes only when the owner says they are registered or asks to start charging tax, never for a new percent; no stops charging it), number? (their tax number), files? (monthly, quarterly, yearly or their words), quick_method? (Canada, yes or no), add_provinces?, drop_provinces? (Canada: BC, SK, MB or QC, where they're registered for the province's own tax), home_state?, add_states?, drop_states? (US: where they hold a permit): turn sales tax on or off. The right rates follow by themselves, never give one here", setup),
    "tax.rate": open("place (province, state or country), percent, products? (children's clothing, groceries, books, digital, clothing, shoes, jewelry, art, music, other; leave out for everything), reason? (why, in the owner's words): one tax rate, only when the owner names the percent and the place. A percent with no place (\"change my sales tax to 5%\"): answer by asking which province, state or country", rate),
    "tax.rate_remove": open("place, products?: delete one tax rate", rateRemove),
    "tax.duties": open("any of on?, estimate? (percent or none), country? with country_estimate? (percent or none): the note that tells buyers abroad they may owe import tax", duties),
  },
};
