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

import { regionsFor } from "./postalRegion";
import { suggestedTaxBookName } from "./taxBooks";

/** The day the rates below were last checked. The Sales tax page shows it, and an update brings a newer one. */
export const RATES_CHECKED = "2026-12-05";

export type FilingFrequency = "monthly" | "quarterly" | "yearly" | "other";
export type CanadaMethod = "regular" | "quick";
export type ProvincialCode = "BC" | "SK" | "MB" | "QC";

/** One state where a US shop holds a sales tax permit. */
export type StatePermit = { code: string; frequency?: FilingFrequency; number?: string };

export type SalesTaxSetup = {
  /** Which set of questions was answered. */
  country: "CA" | "US";
  /** Canada: registered for GST/HST. US: collects sales tax. */
  registered: boolean;
  /** Canada: the 9-digit business number with RT0001, optional. */
  businessNumber?: string;
  frequency?: FilingFrequency;
  /** Words the owner typed when the frequency is "other". */
  frequencyOther?: string;
  /** First day of the reporting period the shop is in now (YYYY-MM-DD). */
  periodStart?: string;
  method?: CanadaMethod;
  /** Canada: provinces where the shop is also registered for the provincial tax. */
  provinces?: ProvincialCode[];
  /** US: the state the shop ships from. */
  homeState?: string;
  /** US: states where the shop holds a permit (the home state first). */
  permits?: StatePermit[];
  /** The RATES_CHECKED the rates were made from. */
  ratesChecked?: string;
  /** When the owner finished the questions (ISO time). */
  doneAt?: string;
};

export type SetupRate = { country: string; region: string; rate: string; bookName?: string; kinds?: string[]; auto?: boolean; reason?: string };

export const CA_GST = 5;
/** HST in each HST province. */
export const CA_HST: Record<string, number> = { ON: 13, NS: 14, NB: 15, NL: 15, PE: 15 };
/** Each province's own sales tax, charged on top of GST only by a shop registered for it there. */
export const CA_PROVINCIAL: Record<ProvincialCode, { rate: number; name: string }> = {
  BC: { rate: 7, name: "PST" }, SK: { rate: 6, name: "PST" }, MB: { rate: 7, name: "RST" }, QC: { rate: 9.975, name: "QST" },
};
export const PROVINCIAL_CODES = Object.keys(CA_PROVINCIAL) as ProvincialCode[];
const KIDS_REBATE = new Set(["ON", "NS", "PE"]);

/** Each state's statewide rate (with the local part every place there pays). 0 = no statewide sales tax. */
export const US_STATE_RATES: Record<string, number> = {
  AL: 4, AK: 0, AZ: 5.6, AR: 6.5, CA: 7.25, CO: 2.9, CT: 6.35, DE: 0, DC: 6, FL: 6, GA: 4, HI: 4, ID: 6, IL: 6.25,
  IN: 7, IA: 6, KS: 6.5, KY: 6, LA: 5, ME: 5.5, MD: 6, MA: 6.25, MI: 6, MN: 6.875, MS: 7, MO: 4.225, MT: 0, NE: 5.5,
  NV: 6.85, NH: 0, NJ: 6.625, NM: 4.875, NY: 4, NC: 4.75, ND: 5, OH: 5.75, OK: 4.5, OR: 0, PA: 6, PR: 10.5, RI: 7,
  SC: 6, SD: 4.2, TN: 7, TX: 6.25, UT: 6.1, VT: 6, VA: 5.3, WA: 6.5, WV: 6, WI: 5, WY: 4,
};
/** States that tax the delivery charge on a taxable order (when the shop charges it with the sale). */
export const US_SHIPPING_TAXED = new Set(["AR", "CT", "DC", "GA", "HI", "IN", "KS", "KY", "MI", "MN", "MS", "NE", "NJ", "NM",
  "NY", "NC", "ND", "OH", "PA", "RI", "SC", "SD", "TN", "TX", "VT", "WA", "WV", "WI"]);
/** States that tax a sale at the seller's address when both are in the state (origin-based). */
export const US_ORIGIN_STATES = new Set(["AZ", "CA", "IL", "MS", "MO", "OH", "TN", "TX", "UT", "VA"]);

const ROUND = (n: number) => String(Math.round(n * 1000) / 1000);
const group = (id: string) => `group:${id}`;

/** The general rate in a province for this setup, and the tax names it is made of. */
export function canadaRate(code: string, provinces: readonly string[] = []): { rate: number; parts: string[] } {
  if (CA_HST[code] != null) return { rate: CA_HST[code], parts: ["HST"] };
  const provincial = CA_PROVINCIAL[code as ProvincialCode];
  if (provincial && provinces.includes(code)) return { rate: CA_GST + provincial.rate, parts: ["GST", provincial.name] };
  return { rate: CA_GST, parts: ["GST"] };
}

/** Group rates that differ from the province's general one: [group, rate]. */
function canadaGroupRates(code: string, provinces: readonly string[]): [string, number][] {
  const general = canadaRate(code, provinces).rate;
  const out: [string, number][] = [];
  // Printed books: 5% everywhere (HST give-back, no provincial tax).
  out.push(["books", CA_GST]);
  // Digital items: HST in full, QST in Quebec; BC, SK and MB charge no provincial tax on them.
  out.push(["digital", ["BC", "SK", "MB"].includes(code) ? CA_GST : general]);
  // Children's clothing: give-back in ON, NS, PE; no provincial tax in BC, SK, MB.
  out.push(["kids-clothing", KIDS_REBATE.has(code) || ["BC", "SK", "MB"].includes(code) ? CA_GST : general]);
  out.push(["grocery", 0]);
  return out.filter(([, rate]) => rate !== general);
}

/** Every rate the answers call for, marked `auto`. A shop that isn't registered gets none. */
export function ratesFromSetup(setup: SalesTaxSetup | null | undefined): SetupRate[] {
  if (!setup?.registered) return [];
  if (setup.country === "US") {
    const names = new Map(regionsFor("United States") || []);
    return (setup.permits || []).flatMap((p) => {
      const region = names.get(p.code);
      const rate = US_STATE_RATES[p.code];
      if (!region || rate == null) return [];
      const r = { country: "United States", region, rate: ROUND(rate) };
      return [{ ...r, bookName: suggestedTaxBookName(r), auto: true }];
    });
  }
  const provinces = (setup.provinces || []).filter((p) => PROVINCIAL_CODES.includes(p));
  return (regionsFor("Canada") || []).flatMap(([code, region]) => {
    const general = { country: "Canada", region, rate: ROUND(canadaRate(code, provinces).rate) };
    const groups = canadaGroupRates(code, provinces).map(([g, rate]) => {
      const r = { country: "Canada", region, rate: ROUND(rate) };
      return { ...r, bookName: suggestedTaxBookName(r), kinds: [group(g)], auto: true };
    });
    return [{ ...general, bookName: suggestedTaxBookName(general), auto: true }, ...groups];
  });
}

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
/** Rates for the same place and the same products share a key. */
export const rateKey = (r: { country?: string; region?: string; kinds?: string[] }) =>
  `${norm(r.country)}|${norm(r.region)}|${norm(r.kinds?.[0])}`;

/** Rates the owner set by hand that differ from the rate the answers call for in the same place, for the same products. */
export function differingOwnRates(taxes: any, setup: SalesTaxSetup): { own: SetupRate; correct: SetupRate }[] {
  const correct = new Map(ratesFromSetup(setup).map((r) => [rateKey(r), r]));
  const before: SetupRate[] = Array.isArray(taxes?.rates) ? taxes.rates : [];
  return before.filter((r) => !r.auto && correct.has(rateKey(r)) && Number(r.rate) !== Number(correct.get(rateKey(r))!.rate))
    .map((own) => ({ own, correct: correct.get(rateKey(own))! }));
}

/**
 * settings.taxes with the setup's answers in: its rates replace the old automatic ones and any hand-made rate that says
 * the same thing; a hand-made rate that differs stays and wins (unless `replace`, the owner's "Use the correct rates"),
 * and so does one for a place or products the answers don't cover. The older answers (`gstRegistered`, `collect`)
 * follow the new ones.
 */
export function applySalesTaxSetup(taxes: any, setup: SalesTaxSetup, opts: { replace?: boolean; now?: string } = {}): any {
  const before: SetupRate[] = Array.isArray(taxes?.rates) ? taxes.rates : [];
  const made = ratesFromSetup(setup);
  const madeKeys = new Map(made.map((r) => [rateKey(r), r]));
  const own = before.filter((r) => {
    if (r.auto) return false;
    const same = madeKeys.get(rateKey(r));
    if (!same) return true;
    return !opts.replace && Number(r.rate) !== Number(same.rate);
  });
  const ownKeys = new Set(own.map(rateKey));
  const auto = made.filter((r) => !ownKeys.has(rateKey(r)));
  return {
    ...(taxes || {}),
    setup: { ...setup, ratesChecked: RATES_CHECKED, doneAt: opts.now || setup.doneAt || new Date().toISOString() },
    gstRegistered: setup.registered,
    collect: setup.registered,
    rates: [...auto, ...own],
  };
}

/** The saved answers, or null when the owner hasn't been through the questions. */
export function salesTaxSetupOf(settings: any): SalesTaxSetup | null {
  const s = settings?.taxes?.setup;
  return s && (s.country === "CA" || s.country === "US") && typeof s.registered === "boolean" ? s : null;
}

/** True when the rates were made from an older RATES_CHECKED, so the page offers to bring them up to date. */
export function setupRatesOutOfDate(setup: SalesTaxSetup | null | undefined): boolean {
  return !!setup?.registered && (setup.ratesChecked || "") < RATES_CHECKED;
}

/** A first set of answers for a shop that hasn't been through the questions, from what it already told us. */
export function startingSetup(settings: any, country: "CA" | "US"): SalesTaxSetup {
  const saved = salesTaxSetupOf(settings);
  if (saved && saved.country === country) return saved;
  const taxes = settings?.taxes || {};
  const rates: SetupRate[] = Array.isArray(taxes.rates) ? taxes.rates : [];
  const registered = taxes.gstRegistered === true || (taxes.gstRegistered == null && rates.length > 0 && taxes.collect !== false);
  if (country === "US") {
    const codes = new Map((regionsFor("United States") || []).map(([code, name]) => [norm(name), code]));
    const permits = [...new Set(rates.map((r) => codes.get(norm(r.region))).filter(Boolean) as string[])].map((code) => ({ code, frequency: "quarterly" as const }));
    return { country, registered, permits, homeState: permits[0]?.code };
  }
  // Canada: a rate above GST in a PST province means the shop charged the provincial tax there.
  const names = new Map((regionsFor("Canada") || []).map(([code, name]) => [norm(name), code]));
  const provinces = PROVINCIAL_CODES.filter((code) => rates.some((r) => names.get(norm(r.region)) === code && !r.kinds?.length && Number(r.rate) > CA_GST));
  return { country, registered, provinces, method: "regular", frequency: "quarterly" };
}

/** Words for a filing frequency. */
export const FREQUENCY_WORDS: Record<FilingFrequency, string> = { monthly: "Monthly", quarterly: "Quarterly", yearly: "Yearly", other: "Something else" };

/** The tax offices a setup reports to, in words: "Canada Revenue Agency (GST/HST)", "Revenu Québec (QST)", "Texas". */
export function taxOffices(setup: SalesTaxSetup | null | undefined): { id: string; name: string; tax: string }[] {
  if (!setup?.registered) return [];
  if (setup.country === "US") {
    const names = new Map(regionsFor("United States") || []);
    return (setup.permits || []).filter((p) => names.has(p.code)).map((p) => ({ id: `us-${p.code}`, name: names.get(p.code)!, tax: "Sales tax" }));
  }
  const offices = [{ id: "ca-cra", name: "Canada Revenue Agency", tax: "GST/HST" }];
  const words: Record<ProvincialCode, string> = { BC: "British Columbia", SK: "Saskatchewan", MB: "Manitoba", QC: "Revenu Québec" };
  for (const p of setup.provinces || []) if (CA_PROVINCIAL[p]) offices.push({ id: `ca-${p}`, name: words[p], tax: CA_PROVINCIAL[p].name });
  return offices;
}
