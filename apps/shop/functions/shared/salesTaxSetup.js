// GENERATED from src/shared/salesTaxSetup.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Sales tax setup in one place (Sales tax + Tax centre plan, step 1, 5 December 2026). Settings › Sales tax asks a few
// questions (registered? how often you file? which provinces or states?) and keeps the answers in
// `settings.taxes.setup`. From them this file works out every rate the checkout charges, so the owner never types a
// percentage: `ratesFromSetup` makes the rates (marked `auto: true`) in the same shape the checkout and the server
// already match on (taxRate.ts, taxByKind.ts), and `applySalesTaxSetup` puts them in, keeping every rate the owner
// added or changed by hand. Pure, shared by the admin and the server.
//
// Canada (checked 5 December 2026 against the CRA's GST/HST calculator and provincial pages; not tax advice):
// GST 5% everywhere; HST 13% Ontario, 14% Nova Scotia (since 1 April 2025), 15% New Brunswick, Newfoundland and
// Labrador and Prince Edward Island. Provincial tax only where the shop is registered for it: PST 7% British Columbia,
// PST 6% Saskatchewan, RST 7% Manitoba, QST 9.975% Quebec. Tax follows where the order goes.
// - Printed books (and audio readings of them): the HST provinces give back their part at the till (CRA GI-065), and no
//   province charges its own tax on them (QST only zero-rates books with an ISBN), so books pay 5%.
// - Digital items: full HST, QST in Quebec; BC, SK and MB charge no provincial tax on e-books.
//   Sources: CRA GI-065 (canada.ca, Point-of-Sale Rebate on Books); BC Bulletin PST 205; Saskatchewan Bulletin PST-9;
//   Manitoba Bulletin RST 030; Revenu Québec, Printed Books (zero-rated with an ISBN). These replaced the old presets.
// - Children's clothing and shoes: Ontario, Nova Scotia and Prince Edward Island give back their part of HST; BC, SK and
//   MB charge no provincial tax on them. Basic groceries pay nothing.
// United States (Tax Foundation, rates as of 1 July 2026; no state changed its rate since): the statewide rate,
// including the local part every place in the state pays (California 1.25, Utah 1.25, Virginia 1). Local rates on top
// come from the state rate files (plan step 7).
Object.defineProperty(exports, "__esModule", { value: true });
exports.FREQUENCY_WORDS = exports.rateKey = exports.US_ORIGIN_STATES = exports.US_SHIPPING_TAXED = exports.US_STATE_RATES = exports.PROVINCIAL_CODES = exports.CA_PROVINCIAL = exports.CA_HST = exports.CA_GST = exports.RATES_CHECKED = void 0;
exports.canadaRate = canadaRate;
exports.ratesFromSetup = ratesFromSetup;
exports.differingOwnRates = differingOwnRates;
exports.applySalesTaxSetup = applySalesTaxSetup;
exports.salesTaxSetupOf = salesTaxSetupOf;
exports.setupRatesOutOfDate = setupRatesOutOfDate;
exports.startingSetup = startingSetup;
exports.taxOffices = taxOffices;
const postalRegion_1 = require("./postalRegion");
const taxBooks_1 = require("./taxBooks");
/** The day the rates below were last checked. The Sales tax page shows it, and an update brings a newer one. */
exports.RATES_CHECKED = "2026-12-05";
exports.CA_GST = 5;
/** HST in each HST province. */
exports.CA_HST = { ON: 13, NS: 14, NB: 15, NL: 15, PE: 15 };
/** Each province's own sales tax, charged on top of GST only by a shop registered for it there. */
exports.CA_PROVINCIAL = {
    BC: { rate: 7, name: "PST" }, SK: { rate: 6, name: "PST" }, MB: { rate: 7, name: "RST" }, QC: { rate: 9.975, name: "QST" },
};
exports.PROVINCIAL_CODES = Object.keys(exports.CA_PROVINCIAL);
const KIDS_REBATE = new Set(["ON", "NS", "PE"]);
/** Each state's statewide rate (with the local part every place there pays). 0 = no statewide sales tax. */
exports.US_STATE_RATES = {
    AL: 4, AK: 0, AZ: 5.6, AR: 6.5, CA: 7.25, CO: 2.9, CT: 6.35, DE: 0, DC: 6, FL: 6, GA: 4, HI: 4, ID: 6, IL: 6.25,
    IN: 7, IA: 6, KS: 6.5, KY: 6, LA: 5, ME: 5.5, MD: 6, MA: 6.25, MI: 6, MN: 6.875, MS: 7, MO: 4.225, MT: 0, NE: 5.5,
    NV: 6.85, NH: 0, NJ: 6.625, NM: 4.875, NY: 4, NC: 4.75, ND: 5, OH: 5.75, OK: 4.5, OR: 0, PA: 6, PR: 10.5, RI: 7,
    SC: 6, SD: 4.2, TN: 7, TX: 6.25, UT: 6.1, VT: 6, VA: 5.3, WA: 6.5, WV: 6, WI: 5, WY: 4,
};
/** States that tax the delivery charge on a taxable order (when the shop charges it with the sale). */
exports.US_SHIPPING_TAXED = new Set(["AR", "CT", "DC", "GA", "HI", "IN", "KS", "KY", "MI", "MN", "MS", "NE", "NJ", "NM",
    "NY", "NC", "ND", "OH", "PA", "RI", "SC", "SD", "TN", "TX", "VT", "WA", "WV", "WI"]);
/** States that tax a sale at the seller's address when both are in the state (origin-based). */
exports.US_ORIGIN_STATES = new Set(["AZ", "CA", "IL", "MS", "MO", "OH", "TN", "TX", "UT", "VA"]);
const ROUND = (n) => String(Math.round(n * 1000) / 1000);
const group = (id) => `group:${id}`;
/** The general rate in a province for this setup, and the tax names it is made of. */
function canadaRate(code, provinces = []) {
    if (exports.CA_HST[code] != null)
        return { rate: exports.CA_HST[code], parts: ["HST"] };
    const provincial = exports.CA_PROVINCIAL[code];
    if (provincial && provinces.includes(code))
        return { rate: exports.CA_GST + provincial.rate, parts: ["GST", provincial.name] };
    return { rate: exports.CA_GST, parts: ["GST"] };
}
/** Group rates that differ from the province's general one: [group, rate]. */
function canadaGroupRates(code, provinces) {
    const general = canadaRate(code, provinces).rate;
    const out = [];
    // Printed books: 5% everywhere (HST give-back, no provincial tax).
    out.push(["books", exports.CA_GST]);
    // Digital items: HST in full, QST in Quebec; BC, SK and MB charge no provincial tax on them.
    out.push(["digital", ["BC", "SK", "MB"].includes(code) ? exports.CA_GST : general]);
    // Children's clothing: give-back in ON, NS, PE; no provincial tax in BC, SK, MB.
    out.push(["kids-clothing", KIDS_REBATE.has(code) || ["BC", "SK", "MB"].includes(code) ? exports.CA_GST : general]);
    out.push(["grocery", 0]);
    return out.filter(([, rate]) => rate !== general);
}
/** Every rate the answers call for, marked `auto`. A shop that isn't registered gets none. */
function ratesFromSetup(setup) {
    if (!setup?.registered)
        return [];
    if (setup.country === "US") {
        const names = new Map((0, postalRegion_1.regionsFor)("United States") || []);
        return (setup.permits || []).flatMap((p) => {
            const region = names.get(p.code);
            const rate = exports.US_STATE_RATES[p.code];
            if (!region || rate == null)
                return [];
            const r = { country: "United States", region, rate: ROUND(rate) };
            return [{ ...r, bookName: (0, taxBooks_1.suggestedTaxBookName)(r), auto: true }];
        });
    }
    const provinces = (setup.provinces || []).filter((p) => exports.PROVINCIAL_CODES.includes(p));
    return ((0, postalRegion_1.regionsFor)("Canada") || []).flatMap(([code, region]) => {
        const general = { country: "Canada", region, rate: ROUND(canadaRate(code, provinces).rate) };
        const groups = canadaGroupRates(code, provinces).map(([g, rate]) => {
            const r = { country: "Canada", region, rate: ROUND(rate) };
            return { ...r, bookName: (0, taxBooks_1.suggestedTaxBookName)(r), kinds: [group(g)], auto: true };
        });
        return [{ ...general, bookName: (0, taxBooks_1.suggestedTaxBookName)(general), auto: true }, ...groups];
    });
}
const norm = (v) => String(v ?? "").trim().toLowerCase();
/** Rates for the same place and the same products share a key. */
const rateKey = (r) => `${norm(r.country)}|${norm(r.region)}|${norm(r.kinds?.[0])}`;
exports.rateKey = rateKey;
/** Rates the owner set by hand that differ from the rate the answers call for in the same place, for the same products. */
function differingOwnRates(taxes, setup) {
    const correct = new Map(ratesFromSetup(setup).map((r) => [(0, exports.rateKey)(r), r]));
    const before = Array.isArray(taxes?.rates) ? taxes.rates : [];
    return before.filter((r) => !r.auto && correct.has((0, exports.rateKey)(r)) && Number(r.rate) !== Number(correct.get((0, exports.rateKey)(r)).rate))
        .map((own) => ({ own, correct: correct.get((0, exports.rateKey)(own)) }));
}
/**
 * settings.taxes with the setup's answers in: its rates replace the old automatic ones and any hand-made rate that says
 * the same thing; a hand-made rate that differs stays and wins (unless `replace`, the owner's "Use the correct rates"),
 * and so does one for a place or products the answers don't cover. The older answers (`gstRegistered`, `collect`)
 * follow the new ones.
 */
function applySalesTaxSetup(taxes, setup, opts = {}) {
    const before = Array.isArray(taxes?.rates) ? taxes.rates : [];
    const made = ratesFromSetup(setup);
    const madeKeys = new Map(made.map((r) => [(0, exports.rateKey)(r), r]));
    const own = before.filter((r) => {
        if (r.auto)
            return false;
        const same = madeKeys.get((0, exports.rateKey)(r));
        if (!same)
            return true;
        return !opts.replace && Number(r.rate) !== Number(same.rate);
    });
    const ownKeys = new Set(own.map(exports.rateKey));
    const auto = made.filter((r) => !ownKeys.has((0, exports.rateKey)(r)));
    return {
        ...(taxes || {}),
        setup: { ...setup, ratesChecked: exports.RATES_CHECKED, doneAt: opts.now || setup.doneAt || new Date().toISOString() },
        gstRegistered: setup.registered,
        collect: setup.registered,
        rates: [...auto, ...own],
    };
}
/** The saved answers, or null when the owner hasn't been through the questions. */
function salesTaxSetupOf(settings) {
    const s = settings?.taxes?.setup;
    return s && (s.country === "CA" || s.country === "US") && typeof s.registered === "boolean" ? s : null;
}
/** True when the rates were made from an older RATES_CHECKED, so the page offers to bring them up to date. */
function setupRatesOutOfDate(setup) {
    return !!setup?.registered && (setup.ratesChecked || "") < exports.RATES_CHECKED;
}
/** A first set of answers for a shop that hasn't been through the questions, from what it already told us. */
function startingSetup(settings, country) {
    const saved = salesTaxSetupOf(settings);
    if (saved && saved.country === country)
        return saved;
    const taxes = settings?.taxes || {};
    const rates = Array.isArray(taxes.rates) ? taxes.rates : [];
    const registered = taxes.gstRegistered === true || (taxes.gstRegistered == null && rates.length > 0 && taxes.collect !== false);
    if (country === "US") {
        const codes = new Map(((0, postalRegion_1.regionsFor)("United States") || []).map(([code, name]) => [norm(name), code]));
        const permits = [...new Set(rates.map((r) => codes.get(norm(r.region))).filter(Boolean))].map((code) => ({ code, frequency: "quarterly" }));
        return { country, registered, permits, homeState: permits[0]?.code };
    }
    // Canada: a rate above GST in a PST province means the shop charged the provincial tax there.
    const names = new Map(((0, postalRegion_1.regionsFor)("Canada") || []).map(([code, name]) => [norm(name), code]));
    const provinces = exports.PROVINCIAL_CODES.filter((code) => rates.some((r) => names.get(norm(r.region)) === code && !r.kinds?.length && Number(r.rate) > exports.CA_GST));
    return { country, registered, provinces, method: "regular", frequency: "quarterly" };
}
/** Words for a filing frequency. */
exports.FREQUENCY_WORDS = { monthly: "Monthly", quarterly: "Quarterly", yearly: "Yearly", other: "Something else" };
/** The tax offices a setup reports to, in words: "Canada Revenue Agency (GST/HST)", "Revenu Québec (QST)", "Texas". */
function taxOffices(setup) {
    if (!setup?.registered)
        return [];
    if (setup.country === "US") {
        const names = new Map((0, postalRegion_1.regionsFor)("United States") || []);
        return (setup.permits || []).filter((p) => names.has(p.code)).map((p) => ({ id: `us-${p.code}`, name: names.get(p.code), tax: "Sales tax" }));
    }
    const offices = [{ id: "ca-cra", name: "Canada Revenue Agency", tax: "GST/HST" }];
    const words = { BC: "British Columbia", SK: "Saskatchewan", MB: "Manitoba", QC: "Revenu Québec" };
    for (const p of setup.provinces || [])
        if (exports.CA_PROVINCIAL[p])
            offices.push({ id: `ca-${p}`, name: words[p], tax: exports.CA_PROVINCIAL[p].name });
    return offices;
}
