// Settings › Taxes (pure, tested). settings.taxes.rates is a list of { country, region, rate } with rate as the
// text the owner typed ("13") — the server's matchTaxRate (functions/index.js) and the checkout mirror
// (features/site/taxRate.ts) read it — plus an optional bookName, the tax's name in the press's books (plan 7.11,
// src/shared/taxBooks.ts; blank = the suggested name).
import type { TaxGroup } from "../../shared/productTypes";
import { TAX_BOOK_NAME_MAX } from "../../shared/taxBooks";
import { TAX_GROUPS, taxGroupKey } from "../../shared/taxByKind";

/** What a rate can be limited to, in words. */
export const KIND_LABELS: Record<string, string> = { book: "Printed books", ebook: "E-books", clothing: "Clothing", shoes: "Shoes", jewelry: "Jewelry", art: "Art and prints", music: "Music", other: "Other items" };
// Tax groups come from each product's type (product types round 2): a group's rate wins over its kind's.
export const GROUP_LABELS: Record<string, string> = Object.fromEntries((Object.keys(TAX_GROUPS) as TaxGroup[]).map((g) => [taxGroupKey(g), TAX_GROUPS[g]]));
export const appliesLabel = (kind: string) => GROUP_LABELS[kind] || KIND_LABELS[kind] || kind;

// A rate may be limited to one kind of product (plan 12.2, src/shared/taxByKind.ts): `kinds: ["clothing"]`. No list = every
// product the place's other rates don't cover by kind.
export type TaxRate = { country: string; region: string; rate: string; bookName?: string; kinds?: string[]; auto?: boolean; reason?: string };

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** Problem with a new/edited rate, or "" when it can be added. `others` excludes the row being edited. */
export function taxRateProblem(draft: { country?: string; region?: string; rate?: string; kind?: string }, others: TaxRate[]): string {
  const country = String(draft.country ?? "").trim();
  const rateText = String(draft.rate ?? "").trim();
  if (!country) return "Choose a country.";
  if (!rateText) return "Enter a rate (use 0 for places you don't charge tax).";
  if (!/^\d+(\.\d+)?$/.test(rateText)) return "Enter the rate as a number, e.g. 13 or 4.712.";
  const rate = Number(rateText);
  if (!(rate >= 0 && rate <= 100)) return "A tax rate must be between 0 and 100%.";
  const region = norm(draft.region);
  const kind = norm(draft.kind);
  if (others.some((r) => norm(r.country) === norm(country) && norm(r.region) === region && (norm(r.kinds?.[0]) === kind))) {
    if (kind) return "There is already a rate for this kind of product in this place.";
    return region ? "There is already a rate for this province/state." : "There is already a country-wide rate for this country.";
  }
  return "";
}

/** The row to store: trimmed, rate kept as text with no trailing junk. */
export function cleanTaxRate(draft: { country?: string; region?: string; rate?: string; bookName?: string; kind?: string }): TaxRate {
  const bookName = cleanBookName(draft.bookName);
  const kind = norm(draft.kind);
  return { country: String(draft.country ?? "").trim(), region: String(draft.region ?? "").trim(), rate: String(Number(String(draft.rate ?? "").trim())), ...(bookName ? { bookName } : {}), ...(kind ? { kinds: [kind] } : {}) };
}

/** A typed name in the books: trimmed, single spaces, at most 40 characters ("" = use the suggestion). */
export function cleanBookName(name: unknown): string {
  return String(name ?? "").replace(/\s+/g, " ").trim().slice(0, TAX_BOOK_NAME_MAX);
}
