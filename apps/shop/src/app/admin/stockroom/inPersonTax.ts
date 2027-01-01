// "Tax on in-person sales": a rate, its name in the books and whether prices include it, kept in the Tax centre's settings
// (`settings.inPersonTax`) the way the first stockroom saved it. The tax pack's year file uses it. Pure.
import { inPersonTaxOf } from "@stockroom/bookkeeping-days.js";
import { productKind } from "../../../shared/productOptions";
import type { InventoryLinks } from "../inventoryLink";
import { chargesTax, productTaxGroup, ratesForKind, ratesUseKinds, TAX_GROUPS } from "../../../shared/taxByKind";
import { suggestedTaxBookName } from "../../../shared/taxBooks";
import { matchTaxRate, taxCollectionOn } from "../../features/site/taxRate";
import { US_SHOP } from "../moneySign";
import { inPersonTaxFrom } from "./invoiceTax";
import { officeName } from "./taxOffices";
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
  if (form.rate.trim() === "") return "Left blank, your Sales tax answers decide. Type 0 if you charge no tax in person.";
  return tax ? `In-person sales show ${tax.name} at ${tax.rate}%, ${tax.included ? "taken out of" : "added to"} the prices.` : "Enter the rate as a number from 0 to 100, e.g. 13.";
}

/** The rate in use: the shop's own, else the one its Sales tax answers give. */
export function inPersonTaxNow(settings: Row | null, taxCenter: Row | null) {
  const from = inPersonTaxFrom(settings, (taxCenter?.settings?.inPersonTax || {}) as Row);
  return { from, tax: from ? inPersonTaxOf(from) : null };
}

type HomeRate = { country: string; region: string; rate: string; bookName: string; kinds?: string[] };
/**
 * How tax is counted on till and fair sales: plain data, because a return keeps the one it was sent with. A change of
 * rate later must never change a return that already went in.
 */
export type InPersonRule = { included: boolean; currency: string; country: string; state: string; /** The owner typed one rate for everything. */ flat: boolean; rates: HomeRate[] };
/** What an item is, for its tax, by the stockroom's id for it: books are 5% in Ontario where a mug is 13%. null: matched to no product. */
export type ItemTax = Record<string, { kind: string; group: string; taxed: boolean } | null>;
export type InPersonTax = { rule: InPersonRule; items?: ItemTax };
/** What a return keeps when it is sent: the rule, and what each item in it was then (an item matched later must not change it). */
export type SentInPerson = InPersonRule & { items?: ItemTax };

/** What each stockroom item is, from the website products matched to them (systemStatus/inventoryLink). */
export function itemTaxOf(links: InventoryLinks, products: readonly Row[]): ItemTax {
  const out: ItemTax = {};
  for (const p of products) for (const id of Object.values(links?.[String(p.id)] || {})) {
    if (typeof id === "string" && id) out[id] = { kind: productKind(p), group: productTaxGroup(p), taxed: chargesTax(p) };
  }
  return out;
}

const same = (a: unknown, b: unknown) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

/** The rule in use now, or null when in-person sales carry no tax. */
export function inPersonRule(settings: Row | null, taxCenter: Row | null, currency: string): InPersonRule | null {
  const { from, tax } = inPersonTaxNow(settings, taxCenter), own = !!from && !from.fromAnswers;
  if (own && !tax) return null;
  const country = String(settings?.location?.country || "").trim() || (US_SHOP ? "United States" : "Canada"), state = String(settings?.location?.state || "").trim();
  const base = { included: tax?.included ?? true, currency, country, state };
  if (own && tax) return { ...base, flat: true, rates: [{ country, region: state, rate: String(tax.rate), bookName: tax.name }] };
  // A shop can have rates for some kinds of product and none for the rest (13% on clothing alone), so no general rate is needed.
  const all = (settings?.taxes?.setup?.registered !== false && taxCollectionOn(settings) ? settings?.taxes?.rates || [] : []) as Row[];
  const rates = all.filter((r) => matchTaxRate([r], country, state)).map((r) => ({ country: String(r.country || ""), region: String(r.region || ""), rate: String(r.rate ?? ""), bookName: String(r.bookName || ""), ...(r.kinds?.length ? { kinds: [...r.kinds] } : {}) }));
  return rates.some((r) => Number(r.rate) > 0) ? { ...base, flat: false, rates } : null;
}

export function inPersonTaxInUse(settings: Row | null, taxCenter: Row | null, currency: string, items?: ItemTax): InPersonTax | null {
  const rule = inPersonRule(settings, taxCenter, currency);
  return rule ? { rule, items } : null;
}

/** True when the rate depends on what was sold, so an item nobody matched to a product may be counted too high. */
export const needsItems = (rule: InPersonRule) => !rule.flat && ratesUseKinds(rule.rates);

/** The part a return keeps; `sold` are the items its till and fair sales were of. */
export function inPersonToKeep(tax: InPersonTax | null, sold: readonly string[]): SentInPerson | null {
  if (!tax) return null;
  return !tax.rule.flat ? { ...tax.rule, items: Object.fromEntries(sold.map((id) => [id, tax.items?.[id] || null])) } : tax.rule;
}

/** A sent return's tax read back. An item it never had (a sale written down late) goes by what it is now. */
export function inPersonKept(sent: SentInPerson | null | undefined, now?: ItemTax): InPersonTax | null {
  if (!sent) return null;
  const { items, ...rule } = sent;
  return { rule, items: { ...now, ...items } };
}

/** The tax on one item sold in person, by the rule checkout uses for the same item at the shop's own address. */
export function inPersonRateFor(rule: InPersonRule, item?: ItemTax[string]): { rate: number; name: string; included: boolean } | null {
  if (!rule.flat && item && !item.taxed) return null;
  const rates = rule.flat ? rule.rates : ratesForKind(rule.rates, item?.kind || "", item?.group || "");
  const r = rule.flat ? rates[0] : matchTaxRate(rates, rule.country, rule.state);
  const rate = Number(r?.rate);
  if (!r || !(rate > 0)) return null;
  return { rate, name: officeName({ name: r.bookName || suggestedTaxBookName({ country: rule.country, region: rule.state, rate }), rate, place: rule.state }), included: rule.included };
}

/** A sale's own tax, from its ledger row; "elsewhere" for one in another currency (a fair abroad), which isn't this tax. */
export function saleTaxOf({ rule, items }: InPersonTax, row: Row): { rate: number; name: string; included: boolean } | null | "elsewhere" {
  if (!same(row.origCurrency || rule.currency, rule.currency)) return "elsewhere";
  return inPersonRateFor(rule, items?.[String(row.sourceId)]);
}

/** "HST ON at 13%, GST at 5% on Books": the general rate, then each kind of product with its own. */
export function inPersonWords(rule: InPersonRule): string {
  const general = inPersonRateFor(rule), words = general ? [`${general.name} at ${general.rate}%`] : [];
  if (needsItems(rule)) for (const key of new Set(rule.rates.flatMap((r) => r.kinds || []))) {
    const group = key.startsWith("group:") ? key : "", r = inPersonRateFor(rule, { kind: group ? "" : key, group, taxed: true });
    if (r?.rate !== general?.rate) words.push(`${r ? `${r.name} at ${r.rate}%` : "none"} on ${(TAX_GROUPS[key.slice(6) as keyof typeof TAX_GROUPS] || key).toLowerCase()}`);
  }
  return words.join(", ");
}

/** The records the year file is made from, with that rate in them. */
export function withTaxInUse(input: TaxSeasonInput, settings: Row | null, currency: string, items?: ItemTax): TaxSeasonInput {
  const inUse = inPersonTaxInUse(settings, input.taxCenter as Row | null, currency, items);
  const { from } = inPersonTaxNow(settings, input.taxCenter as Row | null);
  // Each sale at its own rate, so this file and the return agree.
  const own = inUse ? { saleTax: (row: Row) => { const t = saleTaxOf(inUse, row); return t === "elsewhere" ? null : t; }, saleTaxWords: inPersonWords(inUse.rule), saleTaxIncluded: inUse.rule.included } : {};
  if (from && !from.fromAnswers) return { ...input, ...own };
  return { ...input, ...own, taxCenter: withInPersonTax(input.taxCenter as Row | null, from || { rate: "", bookName: "", included: true }) };
}
