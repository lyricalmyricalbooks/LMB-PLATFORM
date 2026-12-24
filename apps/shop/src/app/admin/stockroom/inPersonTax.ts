// "Tax on in-person sales": a rate, its name in the books and whether prices include it, kept in the Tax centre's settings
// (`settings.inPersonTax`) the way the first stockroom saved it. The tax pack's year file uses it. Pure.
import { inPersonTaxOf } from "@stockroom/bookkeeping-days.js";
import { inPersonTaxFrom } from "./invoiceTax";
import type { TaxSeasonInput } from "./taxSeason";

type Row = Record<string, any>;
export type InPersonForm = { rate: string; bookName: string; included: boolean };

/** The Tax centre with the in-person tax setting saved (or taken off when the rate is blank). */
export function withInPersonTax(tc: Row | null, form: InPersonForm): Row {
  const cur: Row = tc && typeof tc === "object" ? tc : {};
  const { inPersonTax: _old, ...settings } = (cur.settings || {}) as Row;
  const rate = form.rate.trim();
  if (rate === "") return { ...cur, settings };
  return { ...cur, settings: { ...settings, inPersonTax: { rate, bookName: form.bookName.replace(/\s+/g, " ").trim().slice(0, 40), included: form.included } } };
}

export function inPersonTaxHint(form: InPersonForm): string {
  const tax = inPersonTaxOf(form);
  if (form.rate.trim() === "") return "No rate: in-person sales are shown as sales before tax.";
  return tax ? `In-person sales show ${tax.name} at ${tax.rate}%, ${tax.included ? "taken out of" : "added to"} the prices.` : "Enter the rate as a number from 0 to 100, e.g. 13.";
}

/** The rate in use: the shop's own, else the one its Sales tax answers give. */
export function inPersonTaxNow(settings: Row | null, taxCenter: Row | null) {
  const from = inPersonTaxFrom(settings, (taxCenter?.settings?.inPersonTax || {}) as Row);
  return { from, tax: from ? inPersonTaxOf(from) : null };
}

/** The records the year file is made from, with that rate in them. */
export function withTaxInUse(input: TaxSeasonInput, settings: Row | null): TaxSeasonInput {
  const { from } = inPersonTaxNow(settings, input.taxCenter as Row | null);
  if (from && !from.fromAnswers) return input;
  return { ...input, taxCenter: withInPersonTax(input.taxCenter as Row | null, from || { rate: "", bookName: "", included: true }) };
}
